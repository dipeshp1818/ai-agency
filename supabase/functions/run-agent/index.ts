// Supabase Edge Function: run-agent
// Runs one agent on one instruction and saves the result as a pending task for human approval.
//
// Deploy:   supabase functions deploy run-agent
// Secrets:  supabase secrets set ANTHROPIC_API_KEY=sk-...   (optional AI_MODEL, CRON_SECRET)
//
// Called two ways:
//  1. From the dashboard (signed-in team member, uses their login + row level security)
//  2. From the scheduled GitHub Action with header `x-cron-secret` (uses the service role)

import { createClient } from 'npm:@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-cron-secret',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

interface RunRequest {
  agent_id: string
  client_id: string | null
  project_id?: string | null
  instruction: string
  agent?: { roleTitle?: string; description?: string }
}

interface AgentResult {
  title: string
  detail: string
  risk: 'low' | 'medium' | 'high'
  model: string
  inputTokens: number
  outputTokens: number
  error?: string
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } })

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  if (req.method !== 'POST') return json({ error: 'Use POST' }, 405)

  const url = Deno.env.get('SUPABASE_URL')!
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? Deno.env.get('SUPABASE_PUBLISHABLE_KEY') ?? ''
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
  const cronSecret = Deno.env.get('CRON_SECRET')

  // Choose who we act as.
  const isCron = !!cronSecret && req.headers.get('x-cron-secret') === cronSecret
  const db = isCron
    ? createClient(url, serviceKey)
    : createClient(url, anonKey, { global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } } })

  let triggeredBy = 'schedule'
  if (!isCron) {
    const { data: auth } = await db.auth.getUser()
    if (!auth.user) return json({ error: 'Not signed in' }, 401)
    triggeredBy = auth.user.email ?? auth.user.id
    const { data: member } = await db.rpc('is_team_member')
    if (!member) return json({ error: 'Your email is not on the team list' }, 403)
  }

  let body: RunRequest
  try {
    body = await req.json()
  } catch {
    return json({ error: 'Invalid JSON body' }, 400)
  }
  if (!body.agent_id || !body.instruction?.trim()) return json({ error: 'agent_id and instruction are required' }, 400)

  // Gather client context (goals, services, locations) for the agent.
  let context = 'Agency-wide task (no specific client).'
  if (body.client_id) {
    const [{ data: client }, { data: projects }, { data: locations }, { data: connections }] = await Promise.all([
      db.from('clients').select('*').eq('id', body.client_id).single(),
      db.from('projects').select('*').eq('client_id', body.client_id).is('deleted_at', null),
      db.from('locations').select('*').eq('client_id', body.client_id).is('deleted_at', null),
      db
        .from('client_connections')
        .select('connector_id, account_ref, label, location_id, status, project_id')
        .eq('client_id', body.client_id)
        .is('deleted_at', null),
    ])
    if (!client) return json({ error: 'Client not found' }, 404)
    // If a project was chosen, focus on it: its services, target locations, KPI and audience psychology.
    const focus = body.project_id ? projects?.find((p) => p.id === body.project_id) : null
    const focusLocations = focus ? locations?.filter((l) => (focus.target_location_ids ?? []).includes(l.id)) : locations
    // Each project has its own data sources (GA4, Search Console, GMB, Ads...). Only pass the relevant ones.
    const focusConnections = focus ? connections?.filter((c) => c.project_id === focus.id) : connections
    context = JSON.stringify(
      focus
        ? { client, project: focus, target_locations: focusLocations, data_connections: focusConnections }
        : { client, projects, locations, data_connections: focusConnections },
      null,
      2,
    )
  }

  const started = Date.now()
  const result = await callModel(body, context)

  const { data: task, error } = await db
    .from('agent_tasks')
    .insert({
      client_id: body.client_id,
      project_id: body.project_id ?? null,
      agent_id: body.agent_id,
      title: result.title.slice(0, 200),
      detail: result.detail,
      risk: result.risk,
      status: 'pending',
    })
    .select()
    .single()

  // Log the run (cost tracking + audit). Failure to log never blocks the result.
  await db.from('agent_runs').insert({
    task_id: task?.id ?? null,
    agent_id: body.agent_id,
    client_id: body.client_id,
    project_id: body.project_id ?? null,
    instruction: body.instruction.slice(0, 2000),
    model: result.model,
    input_tokens: result.inputTokens,
    output_tokens: result.outputTokens,
    duration_ms: Date.now() - started,
    status: result.error || error ? 'error' : 'success',
    error: result.error ?? error?.message ?? null,
    triggered_by: triggeredBy,
  })

  if (error) return json({ error: error.message }, 500)
  return json(task)
})

async function callModel(body: RunRequest, context: string): Promise<AgentResult> {
  const apiKey = Deno.env.get('ANTHROPIC_API_KEY')
  const model = Deno.env.get('AI_MODEL') ?? 'claude-sonnet-5-5'
  if (!apiKey) {
    return {
      title: `Draft: ${body.instruction.slice(0, 80)}`,
      detail:
        'The agent runner is working, but no AI key is set yet, so this is a placeholder. ' +
        'Add an ANTHROPIC_API_KEY secret in Supabase (Edge Functions → Secrets) to get real agent output.',
      risk: 'low',
      model: 'none',
      inputTokens: 0,
      outputTokens: 0,
    }
  }

  const role = body.agent?.roleTitle ?? body.agent_id
  const system = [
    `You are the "${role}" agent in a digital marketing agency's AI team.`,
    body.agent?.description ? `Your job: ${body.agent.description}` : '',
    'You only SUGGEST. A human approves before anything changes.',
    'Use the project\'s audience psychology points (pains, fears, objections, trust signals, triggers) and target locations when relevant. Treat psychology points as hypotheses to test, not facts.',
    'Never propose deceptive tactics (fake urgency, false scarcity, hidden costs) or anything that breaks Google/Meta ad policies.',
    'Rate risk: low = no spend or live-site change; medium = small live change; high = budget, bidding, pausing or publishing.',
    'Reply ONLY with JSON: {"title": string (max 12 words), "detail": string (clear steps and reasons), "risk": "low"|"medium"|"high"}',
  ].join('\n')

  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01',
      'content-type': 'application/json',
    },
    body: JSON.stringify({
      model,
      max_tokens: 1500,
      system,
      messages: [{ role: 'user', content: `Client context:\n${context}\n\nTask:\n${body.instruction}` }],
    }),
  })

  if (!res.ok) {
    const msg = `The AI API returned ${res.status}: ${(await res.text()).slice(0, 500)}`
    return { title: 'Agent error', detail: msg, risk: 'low', model, inputTokens: 0, outputTokens: 0, error: msg }
  }

  const data = await res.json()
  const text: string = data?.content?.[0]?.text ?? ''
  const usage = { model, inputTokens: data?.usage?.input_tokens ?? 0, outputTokens: data?.usage?.output_tokens ?? 0 }
  try {
    const match = text.match(/\{[\s\S]*\}/)
    const parsed = JSON.parse(match ? match[0] : text) as { title?: string; detail?: string; risk?: string }
    const risk = (['low', 'medium', 'high'].includes(parsed.risk ?? '') ? parsed.risk : 'medium') as AgentResult['risk']
    return { title: parsed.title || 'Agent suggestion', detail: parsed.detail || text, risk, ...usage }
  } catch {
    return { title: 'Agent suggestion', detail: text, risk: 'medium', ...usage }
  }
}
