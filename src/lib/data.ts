/**
 * DATA LAYER
 * One API for the whole app. In demo mode it uses this browser's localStorage;
 * with Supabase keys it reads and writes your Supabase database (see supabase/migrations).
 */
import { isDemoMode, supabase } from './supabase'
import { friendlyError } from './errors'
import type {
  ActivityItem,
  PsychologyPoint,
  AgentTask,
  Client,
  Location,
  NewClient,
  NewLocation,
  CustomAgent,
  NewCustomAgent,
  ProjectInput,
  ProjectConnection,
  NewProjectConnection,
  NewTask,
  Project,
  TaskStatus,
} from './types'

type Tables = {
  clients: Client
  projects: Project
  locations: Location
  agent_tasks: AgentTask
  activity_log: ActivityItem
  custom_agents: CustomAgent
  client_connections: ProjectConnection
}

// ---------- Demo store (localStorage) ----------

const DEMO_PREFIX = 'ai-agency-demo:'
const now = () => new Date().toISOString()
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2))

function seed(): { [K in keyof Tables]: Tables[K][] } {
  const c1 = uid()
  const c2 = uid()
  const pune = uid()
  const mumbai = uid()
  const ahmedabad = uid()
  const daysAgo = (d: number) => new Date(Date.now() - d * 86400000).toISOString()
  const point = (category: PsychologyPoint['category'], text: string, source: string): PsychologyPoint => ({ id: uid(), category, text, source })
  return {
    clients: [
      { id: c1, name: 'SmileCare Dental', industry: 'Healthcare', website: 'https://example-dental.in', status: 'active', created_at: daysAgo(40) },
      { id: c2, name: 'UrbanNest Realty', industry: 'Real estate', website: 'https://example-realty.in', status: 'onboarding', created_at: daysAgo(5) },
    ],
    projects: [
      {
        id: uid(), client_id: c1, name: 'Patient growth 2027', services: ['google_ads', 'seo', 'content'],
        goal: 'Increase appointment bookings 30% in Pune', monthly_budget: 150000, status: 'active',
        start_date: daysAgo(40).slice(0, 10), kpi: 'Cost per booking under ₹600',
        target_audience: 'Working professionals 25–45 and parents booking for children',
        target_location_ids: [pune, mumbai],
        agent_ids: ['project-manager', 'google-ads-manager', 'search-terms', 'seo-manager', 'technical-seo', 'content-manager', 'content-briefs'],
        agent_mode: 'manual',
        psychology: [
          point('fear', 'Afraid treatment will be painful', 'Google reviews'),
          point('objection', 'Worried about hidden costs after the first visit', 'Call notes'),
          point('trust', 'Doctor qualifications and before/after photos', 'Competitor reviews'),
          point('trigger', 'Sudden tooth pain: searches "dentist near me open now"', 'Search queries'),
        ],
        created_at: daysAgo(40),
      },
      {
        id: uid(), client_id: c2, name: 'Launch campaign', services: ['google_ads', 'content'],
        goal: 'Generate site-visit leads for new project', monthly_budget: 250000, status: 'active',
        start_date: daysAgo(5).slice(0, 10), kpi: '120 qualified site visits per month',
        target_audience: 'First-time home buyers, families moving from rented flats',
        target_location_ids: [ahmedabad],
        agent_ids: ['project-manager', 'google-ads-manager', 'ad-copy', 'content-manager'],
        agent_mode: 'manual',
        psychology: [
          point('desire', 'Own a home before children start school', 'Assumption'),
          point('objection', 'Not sure the builder will deliver on time', 'Sales team'),
        ],
        created_at: daysAgo(5),
      },
    ],
    locations: [
      { id: pune, client_id: c1, city: 'Pune', region: 'Maharashtra', gbp_profile: 'SmileCare Dental – Baner', created_at: daysAgo(40) },
      { id: mumbai, client_id: c1, city: 'Mumbai', region: 'Maharashtra', gbp_profile: 'SmileCare Dental – Andheri', created_at: daysAgo(30) },
      { id: ahmedabad, client_id: c2, city: 'Ahmedabad', region: 'Gujarat', gbp_profile: '', created_at: daysAgo(5) },
    ],
    agent_tasks: [
      { id: uid(), client_id: c1, agent_id: 'search-terms', title: 'Add 14 negative keywords', detail: 'Search terms like "dental college admission" and "free dental camp" spent ₹6,420 last week with 0 conversions. Proposed as phrase-match negatives.', risk: 'low', status: 'pending', created_at: daysAgo(0), decided_at: null, decided_by: null },
      { id: uid(), client_id: c1, agent_id: 'bids-budget', title: 'Raise Pune search budget by 15%', detail: 'Pune campaign is limited by budget 6 of 7 days with cost per booking 22% below target.', risk: 'high', status: 'pending', created_at: daysAgo(1), decided_at: null, decided_by: null },
      { id: uid(), client_id: c1, agent_id: 'technical-seo', title: 'Fix 9 pages blocked by noindex', detail: 'Service pages under /treatments/ carry a noindex tag after the last site update.', risk: 'medium', status: 'pending', created_at: daysAgo(1), decided_at: null, decided_by: null },
      { id: uid(), client_id: c2, agent_id: 'content-briefs', title: 'Brief: "2 BHK flats in Ahmedabad under 60 lakh"', detail: 'High-intent query cluster with weak competing pages. Brief ready for the writer.', risk: 'low', status: 'approved', created_at: daysAgo(3), decided_at: daysAgo(2), decided_by: 'Demo user' },
    ],
    activity_log: [
      { id: uid(), actor: 'Vision', action: 'Flagged a 38% drop in conversions for SmileCare Dental (Mumbai)', created_at: daysAgo(0) },
      { id: uid(), actor: 'Bruce Banner', action: 'Drafted the November report for SmileCare Dental', created_at: daysAgo(1) },
      { id: uid(), actor: 'Captain America', action: 'Created onboarding plan for UrbanNest Realty', created_at: daysAgo(4) },
    ],
    custom_agents: [],
    client_connections: [],
  }
}

function demoRead<K extends keyof Tables>(table: K): Tables[K][] {
  const key = DEMO_PREFIX + table
  let raw = localStorage.getItem(key)
  if (raw === null && localStorage.getItem(DEMO_PREFIX + 'clients') !== null) return []
  if (raw === null) {
    const data = seed()
    for (const t of Object.keys(data) as (keyof Tables)[]) {
      localStorage.setItem(DEMO_PREFIX + t, JSON.stringify(data[t]))
    }
    raw = localStorage.getItem(key)
  }
  return JSON.parse(raw ?? '[]') as Tables[K][]
}

function demoWrite<K extends keyof Tables>(table: K, rows: Tables[K][]) {
  localStorage.setItem(DEMO_PREFIX + table, JSON.stringify(rows))
}

export function resetDemoData() {
  for (const t of ['clients', 'projects', 'locations', 'agent_tasks', 'activity_log', 'custom_agents', 'client_connections']) {
    localStorage.removeItem(DEMO_PREFIX + t)
  }
}

// ---------- Generic helpers ----------

const byNewest = <T extends { created_at: string }>(rows: T[]) =>
  [...rows].sort((a, b) => b.created_at.localeCompare(a.created_at))

/** Tables where "delete" moves the item to Trash (restorable) instead of removing it. */
const SOFT_DELETE_TABLES = ['clients', 'projects', 'locations', 'custom_agents', 'client_connections'] as const
export type TrashTable = (typeof SOFT_DELETE_TABLES)[number]
const isSoft = (t: string): t is TrashTable => (SOFT_DELETE_TABLES as readonly string[]).includes(t)

/** Email of the signed-in person, recorded on deletes. */
async function currentActor(): Promise<string> {
  if (isDemoMode || !supabase) return 'Demo user'
  const { data } = await supabase.auth.getSession()
  return data.session?.user.email ?? 'unknown'
}

async function list<K extends keyof Tables>(
  table: K,
  filter?: { column: string; value: string },
  opts: { deleted?: boolean } = {},
): Promise<Tables[K][]> {
  const wantDeleted = !!opts.deleted
  if (isDemoMode || !supabase) {
    let rows = demoRead(table)
    if (isSoft(table)) rows = rows.filter((r) => !!(r as { deleted_at?: string | null }).deleted_at === wantDeleted)
    const filtered = filter ? rows.filter((r) => (r as unknown as Record<string, unknown>)[filter.column] === filter.value) : rows
    return byNewest(filtered)
  }
  let q = supabase.from(table).select('*').order('created_at', { ascending: false })
  if (isSoft(table)) q = wantDeleted ? q.not('deleted_at', 'is', null) : q.is('deleted_at', null)
  if (filter) q = q.eq(filter.column, filter.value)
  const { data, error } = await q
  if (error) throw new Error(friendlyError(error.message))
  return (data ?? []) as Tables[K][]
}

async function insert<K extends keyof Tables>(table: K, values: Partial<Tables[K]>): Promise<Tables[K]> {
  if (isDemoMode || !supabase) {
    const row = { id: uid(), created_at: now(), ...values } as Tables[K]
    demoWrite(table, [row, ...demoRead(table)])
    return row
  }
  const { data, error } = await supabase.from(table).insert(values as never).select().single()
  if (error) throw new Error(friendlyError(error.message))
  return data as Tables[K]
}

async function update<K extends keyof Tables>(table: K, id: string, values: Partial<Tables[K]>) {
  if (isDemoMode || !supabase) {
    demoWrite(table, demoRead(table).map((r) => (r.id === id ? { ...r, ...values } : r)))
    return
  }
  const { error } = await supabase.from(table).update(values as never).eq('id', id)
  if (error) throw new Error(friendlyError(error.message))
}

/** Move to Trash (soft delete). Nothing is lost; restore any time from the Trash page. */
async function moveToTrash(table: TrashTable, id: string) {
  const by = await currentActor()
  await update(table, id, { deleted_at: now(), deleted_by: by } as never)
}

async function restoreFromTrash(table: TrashTable, id: string) {
  await update(table, id, { deleted_at: null, deleted_by: null } as never)
}

/** Older rows (created before these fields existed) get safe defaults. */
function normalizeProject(p: Project): Project {
  return {
    ...p,
    services: p.services ?? [],
    start_date: p.start_date ?? null,
    kpi: p.kpi ?? '',
    target_audience: p.target_audience ?? '',
    target_location_ids: p.target_location_ids ?? [],
    agent_ids: p.agent_ids ?? [],
    agent_mode: p.agent_mode === 'manual' ? 'manual' : 'auto',
    psychology: Array.isArray(p.psychology) ? p.psychology : [],
  }
}

// ---------- Public API ----------

export const api = {
  clients: {
    list: () => list('clients'),
    create: (c: NewClient) => insert('clients', c),
    update: (id: string, c: Partial<Client>) => update('clients', id, c),
    /** Moves the client to Trash. Its projects, locations and tasks are kept untouched. */
    remove: (id: string) => moveToTrash('clients', id),
  },
  projects: {
    list: async (clientId?: string) =>
      (await list('projects', clientId ? { column: 'client_id', value: clientId } : undefined)).map(normalizeProject),
    create: (p: ProjectInput) => insert('projects', p),
    update: (id: string, p: Partial<ProjectInput>) => update('projects', id, p),
    remove: (id: string) => moveToTrash('projects', id),
  },
  locations: {
    list: (clientId?: string) => list('locations', clientId ? { column: 'client_id', value: clientId } : undefined),
    create: (l: NewLocation) => insert('locations', l),
    remove: (id: string) => moveToTrash('locations', id),
  },
  tasks: {
    list: () => list('agent_tasks'),
    create: (t: NewTask) => insert('agent_tasks', { ...t, status: 'pending', decided_at: null, decided_by: null }),
    decide: (id: string, status: TaskStatus, by: string) =>
      update('agent_tasks', id, { status, decided_by: by, decided_at: now() }),
  },
  customAgents: {
    list: () => list('custom_agents'),
    create: (a: NewCustomAgent) => insert('custom_agents', a),
    remove: (id: string) => moveToTrash('custom_agents', id),
  },
  connections: {
    /** Data sources linked to one project (GA4, Search Console, GMB, Ads, Meta, CRM, website). */
    list: (projectId: string) => list('client_connections', { column: 'project_id', value: projectId }),
    listByClient: (clientId: string) => list('client_connections', { column: 'client_id', value: clientId }),
    create: (c: NewProjectConnection) => insert('client_connections', { ...c, status: 'pending' }),
    setStatus: (id: string, status: ProjectConnection['status']) => update('client_connections', id, { status }),
    remove: (id: string) => moveToTrash('client_connections', id),
  },
  trash: {
    list: async () => {
      const [clients, projects, locations, agents, connections] = await Promise.all([
        list('clients', undefined, { deleted: true }),
        list('projects', undefined, { deleted: true }),
        list('locations', undefined, { deleted: true }),
        list('custom_agents', undefined, { deleted: true }),
        list('client_connections', undefined, { deleted: true }),
      ])
      return { clients, projects, locations, agents, connections }
    },
    restore: (table: TrashTable, id: string) => restoreFromTrash(table, id),
  },
  activity: {
    list: () => list('activity_log'),
    log: (actor: string, action: string) => insert('activity_log', { actor, action }),
  },
}

/**
 * Ask an agent to work on something.
 * Supabase mode: calls the `run-agent` Edge Function (holds your AI key securely).
 * Demo mode: creates a sample suggestion so you can see the approval flow.
 */
export async function runAgent(
  agentId: string,
  clientId: string | null,
  instruction: string,
  agent?: { roleTitle: string; description: string },
  projectId?: string | null,
): Promise<AgentTask> {
  if (isDemoMode || !supabase) {
    await new Promise((r) => setTimeout(r, 700))
    return insert('agent_tasks', {
      client_id: clientId,
      agent_id: agentId,
      title: `Suggestion: ${instruction.slice(0, 70)}`,
      detail:
        'Demo mode: this is a placeholder result. Connect Supabase and deploy the run-agent function with your AI API key to get real agent output.',
      risk: 'low',
      status: 'pending',
      decided_at: null,
      decided_by: null,
    })
  }
  const { data, error } = await supabase.functions.invoke('run-agent', {
    body: { agent_id: agentId, client_id: clientId, project_id: projectId ?? null, instruction, agent },
  })
  if (error) {
    // Show the real reason from the server (e.g. "Your email is not on the team list") instead of a generic message.
    let message = error.message
    const ctx = (error as { context?: Response }).context
    if (ctx && typeof ctx.json === 'function') {
      try {
        const body = await ctx.json()
        if (body?.error) message = body.error
      } catch {
        /* not JSON */
      }
    }
    if (/Failed to send a request/i.test(message)) {
      message = 'Could not reach the agent runner. Check that the run-agent Edge Function is deployed in Supabase.'
    }
    throw new Error(friendlyError(message))
  }
  return data as AgentTask
}
