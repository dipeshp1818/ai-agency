/**
 * DATA LAYER
 * One API for the whole app. In demo mode it uses this browser's localStorage;
 * with Supabase keys it reads and writes your Supabase database (see supabase/migrations).
 */
import { isDemoMode, supabase } from './supabase'
import { getAgent } from '../config/agents'
import type {
  ActivityItem,
  AgentTask,
  Client,
  Location,
  NewClient,
  NewLocation,
  NewProject,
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
}

// ---------- Demo store (localStorage) ----------

const DEMO_PREFIX = 'ai-agency-demo:'
const now = () => new Date().toISOString()
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2))

function seed(): { [K in keyof Tables]: Tables[K][] } {
  const c1 = uid()
  const c2 = uid()
  const daysAgo = (d: number) => new Date(Date.now() - d * 86400000).toISOString()
  return {
    clients: [
      { id: c1, name: 'SmileCare Dental', industry: 'Healthcare', website: 'https://example-dental.in', status: 'active', created_at: daysAgo(40) },
      { id: c2, name: 'UrbanNest Realty', industry: 'Real estate', website: 'https://example-realty.in', status: 'onboarding', created_at: daysAgo(5) },
    ],
    projects: [
      { id: uid(), client_id: c1, name: 'Patient growth 2027', services: ['google_ads', 'seo', 'content'], goal: 'Increase appointment bookings 30% in Pune', monthly_budget: 150000, status: 'active', created_at: daysAgo(40) },
      { id: uid(), client_id: c2, name: 'Launch campaign', services: ['google_ads', 'content'], goal: 'Generate site-visit leads for new project', monthly_budget: 250000, status: 'active', created_at: daysAgo(5) },
    ],
    locations: [
      { id: uid(), client_id: c1, city: 'Pune', region: 'Maharashtra', gbp_profile: 'SmileCare Dental – Baner', created_at: daysAgo(40) },
      { id: uid(), client_id: c1, city: 'Mumbai', region: 'Maharashtra', gbp_profile: 'SmileCare Dental – Andheri', created_at: daysAgo(30) },
      { id: uid(), client_id: c2, city: 'Ahmedabad', region: 'Gujarat', gbp_profile: '', created_at: daysAgo(5) },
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
  }
}

function demoRead<K extends keyof Tables>(table: K): Tables[K][] {
  const key = DEMO_PREFIX + table
  let raw = localStorage.getItem(key)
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
  for (const t of ['clients', 'projects', 'locations', 'agent_tasks', 'activity_log']) {
    localStorage.removeItem(DEMO_PREFIX + t)
  }
}

// ---------- Generic helpers ----------

const byNewest = <T extends { created_at: string }>(rows: T[]) =>
  [...rows].sort((a, b) => b.created_at.localeCompare(a.created_at))

async function list<K extends keyof Tables>(table: K, filter?: { column: string; value: string }): Promise<Tables[K][]> {
  if (isDemoMode || !supabase) {
    const rows = demoRead(table)
    const filtered = filter ? rows.filter((r) => (r as unknown as Record<string, unknown>)[filter.column] === filter.value) : rows
    return byNewest(filtered)
  }
  let q = supabase.from(table).select('*').order('created_at', { ascending: false })
  if (filter) q = q.eq(filter.column, filter.value)
  const { data, error } = await q
  if (error) throw new Error(error.message)
  return (data ?? []) as Tables[K][]
}

async function insert<K extends keyof Tables>(table: K, values: Partial<Tables[K]>): Promise<Tables[K]> {
  if (isDemoMode || !supabase) {
    const row = { id: uid(), created_at: now(), ...values } as Tables[K]
    demoWrite(table, [row, ...demoRead(table)])
    return row
  }
  const { data, error } = await supabase.from(table).insert(values as never).select().single()
  if (error) throw new Error(error.message)
  return data as Tables[K]
}

async function update<K extends keyof Tables>(table: K, id: string, values: Partial<Tables[K]>) {
  if (isDemoMode || !supabase) {
    demoWrite(table, demoRead(table).map((r) => (r.id === id ? { ...r, ...values } : r)))
    return
  }
  const { error } = await supabase.from(table).update(values as never).eq('id', id)
  if (error) throw new Error(error.message)
}

async function remove<K extends keyof Tables>(table: K, id: string) {
  if (isDemoMode || !supabase) {
    demoWrite(table, demoRead(table).filter((r) => r.id !== id))
    return
  }
  const { error } = await supabase.from(table).delete().eq('id', id)
  if (error) throw new Error(error.message)
}

// ---------- Public API ----------

export const api = {
  clients: {
    list: () => list('clients'),
    create: (c: NewClient) => insert('clients', c),
    update: (id: string, c: Partial<Client>) => update('clients', id, c),
    remove: async (id: string) => {
      if (isDemoMode) {
        // cascade like the database does
        demoWrite('projects', demoRead('projects').filter((p) => p.client_id !== id))
        demoWrite('locations', demoRead('locations').filter((l) => l.client_id !== id))
        demoWrite('agent_tasks', demoRead('agent_tasks').filter((t) => t.client_id !== id))
      }
      return remove('clients', id)
    },
  },
  projects: {
    list: (clientId?: string) => list('projects', clientId ? { column: 'client_id', value: clientId } : undefined),
    create: (p: NewProject) => insert('projects', { ...p, status: 'active' }),
    remove: (id: string) => remove('projects', id),
  },
  locations: {
    list: (clientId?: string) => list('locations', clientId ? { column: 'client_id', value: clientId } : undefined),
    create: (l: NewLocation) => insert('locations', l),
    remove: (id: string) => remove('locations', id),
  },
  tasks: {
    list: () => list('agent_tasks'),
    create: (t: NewTask) => insert('agent_tasks', { ...t, status: 'pending', decided_at: null, decided_by: null }),
    decide: (id: string, status: TaskStatus, by: string) =>
      update('agent_tasks', id, { status, decided_by: by, decided_at: now() }),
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
export async function runAgent(agentId: string, clientId: string | null, instruction: string): Promise<AgentTask> {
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
  const agent = getAgent(agentId)
  const { data, error } = await supabase.functions.invoke('run-agent', {
    body: {
      agent_id: agentId,
      client_id: clientId,
      instruction,
      agent: agent ? { roleTitle: agent.roleTitle, description: agent.description } : undefined,
    },
  })
  if (error) throw new Error(error.message)
  return data as AgentTask
}
