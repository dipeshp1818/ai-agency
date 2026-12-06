/**
 * Generic data access for the workspace tables (tasks, time, attendance, goals, backlinks,
 * social posts, documents, team, client team, content, keywords…).
 * Same rules as data.ts: Supabase when connected, browser storage in demo mode,
 * and "delete" moves items to Trash (deleted_at) for soft-delete tables.
 */
import { isDemoMode, supabase } from './supabase'
import { friendlyError } from './errors'

const DEMO_PREFIX = 'ai-agency-demo:'
const now = () => new Date().toISOString()
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2))

export type Row = { id: string; created_at?: string; deleted_at?: string | null; [key: string]: unknown }
export type Filters = Record<string, string | number | boolean | null | undefined>

function demoRead(table: string): Row[] {
  try {
    const raw = localStorage.getItem(DEMO_PREFIX + table)
    if (raw) return JSON.parse(raw) as Row[]
  } catch {
    /* ignore */
  }
  const seeded = DEMO_SEED[table]?.() ?? []
  demoWrite(table, seeded)
  return seeded
}
function demoWrite(table: string, rows: Row[]) {
  try {
    localStorage.setItem(DEMO_PREFIX + table, JSON.stringify(rows))
  } catch {
    /* ignore */
  }
}

async function actor(): Promise<string> {
  if (isDemoMode || !supabase) {
    try {
      return (JSON.parse(localStorage.getItem('ai-agency-demo-user') ?? '{}') as { email?: string }).email ?? 'demo@agency.local'
    } catch {
      return 'demo@agency.local'
    }
  }
  const { data } = await supabase.auth.getSession()
  return data.session?.user.email ?? 'unknown'
}

export interface Collection<T extends Row> {
  list: (filters?: Filters, opts?: { deleted?: boolean; orderBy?: string; ascending?: boolean }) => Promise<T[]>
  create: (values: Partial<T>) => Promise<T>
  update: (id: string, values: Partial<T>) => Promise<void>
  remove: (id: string) => Promise<void>
  restore: (id: string) => Promise<void>
}

export function collection<T extends Row>(table: string, soft = true): Collection<T> {
  const matches = (r: Row, filters?: Filters) =>
    !filters || Object.entries(filters).every(([k, v]) => v === undefined || (v === null ? r[k] == null : r[k] === v))

  return {
    async list(filters, opts = {}) {
      const orderBy = opts.orderBy ?? 'created_at'
      const asc = opts.ascending ?? false
      if (isDemoMode || !supabase) {
        let rows = demoRead(table).filter((r) => matches(r, filters))
        if (soft) rows = rows.filter((r) => !!r.deleted_at === !!opts.deleted)
        return rows.sort((a, b) => {
          const x = String(a[orderBy] ?? ''), y = String(b[orderBy] ?? '')
          return asc ? x.localeCompare(y) : y.localeCompare(x)
        }) as T[]
      }
      let q = supabase.from(table).select('*').order(orderBy, { ascending: asc })
      if (soft) q = opts.deleted ? q.not('deleted_at', 'is', null) : q.is('deleted_at', null)
      for (const [k, v] of Object.entries(filters ?? {})) {
        if (v === undefined) continue
        q = v === null ? q.is(k, null) : q.eq(k, v)
      }
      const { data, error } = await q
      if (error) throw new Error(friendlyError(error.message))
      return (data ?? []) as T[]
    },

    async create(values) {
      if (isDemoMode || !supabase) {
        const row = { id: uid(), created_at: now(), ...values } as T
        demoWrite(table, [row, ...demoRead(table)])
        return row
      }
      const { data, error } = await supabase.from(table).insert(values as never).select().single()
      if (error) throw new Error(friendlyError(error.message))
      return data as T
    },

    async update(id, values) {
      if (isDemoMode || !supabase) {
        demoWrite(table, demoRead(table).map((r) => (r.id === id ? { ...r, ...values } : r)))
        return
      }
      const { error } = await supabase.from(table).update(values as never).eq('id', id)
      if (error) throw new Error(friendlyError(error.message))
    },

    async remove(id) {
      if (!soft) throw new Error('This item cannot be deleted from the app.')
      await this.update(id, { deleted_at: now(), deleted_by: await actor() } as unknown as Partial<T>)
    },

    async restore(id) {
      await this.update(id, { deleted_at: null, deleted_by: null } as unknown as Partial<T>)
    },
  }
}

export { actor as currentUserEmail }

// ---------- Types ----------
export type TaskStatus = 'todo' | 'in_progress' | 'review' | 'done' | 'blocked'
export type TaskPriority = 'low' | 'medium' | 'high' | 'urgent'

export interface WorkTask extends Row {
  client_id: string | null
  project_id: string | null
  title: string
  description: string
  service: string | null
  status: TaskStatus
  priority: TaskPriority
  due_date: string | null
  assignee_type: 'member' | 'agent'
  assignee: string | null
  estimate_hours: number | null
  agent_task_id: string | null
  created_by: string | null
  completed_at: string | null
  created_at: string
}

export interface TeamMember extends Row {
  email: string
  full_name: string
  role: 'admin' | 'manager' | 'member'
  job_title: string
  department: string
  phone: string
  is_active: boolean
  joined_on: string | null
}

export interface ClientMember extends Row {
  client_id: string
  member_email: string
  role: string
}

export interface TimeEntry extends Row {
  member_email: string
  client_id: string | null
  project_id: string | null
  task_id: string | null
  date: string
  minutes: number
  note: string
  billable: boolean
}

export interface Attendance extends Row {
  member_email: string
  date: string
  status: 'present' | 'wfh' | 'half_day' | 'leave' | 'holiday'
  check_in: string | null
  check_out: string | null
  note: string
}

export interface Goal extends Row {
  client_id: string
  project_id: string | null
  metric: string
  target: number
  current_value: number
  unit: string
  direction: 'up' | 'down'
  period: string
  /** Who is responsible for this KPI: an AI agent (agent id) or a team member (email). */
  owner_type?: 'member' | 'agent' | null
  owner?: string | null
  notes?: string
}

export const tasksDb = collection<WorkTask>('tasks')
export const clientMembersDb = collection<ClientMember>('client_members')
export const timeDb = collection<TimeEntry>('time_entries')
export const attendanceDb = collection<Attendance>('attendance', false)
export const goalsDb = collection<Goal>('goals')
export const backlinksDb = collection<Row>('backlinks')
export const socialDb = collection<Row>('social_posts')
export const documentsDb = collection<Row>('documents')
export const contentDb = collection<Row>('content_items')
export const keywordsDb = collection<Row>('keywords')

/** Team list. Team members are identified by email (team_members has no id column). */
export const team = {
  async list(): Promise<TeamMember[]> {
    if (isDemoMode || !supabase) {
      return demoRead('team_members') as TeamMember[]
    }
    const { data, error } = await supabase.from('team_members').select('*').order('full_name')
    if (error) throw new Error(friendlyError(error.message))
    return (data ?? []).map((m) => ({ ...m, id: m.email })) as TeamMember[]
  },
  async add(m: Pick<TeamMember, 'email' | 'full_name' | 'role' | 'job_title' | 'department'>) {
    const row = { ...m, email: m.email.trim().toLowerCase(), is_active: true, joined_on: now().slice(0, 10) }
    if (isDemoMode || !supabase) {
      demoWrite('team_members', [...demoRead('team_members'), { id: row.email, phone: '', ...row }])
      return
    }
    const { error } = await supabase.from('team_members').insert(row)
    if (error) throw new Error(friendlyError(error.message))
  },
  async update(email: string, values: Partial<TeamMember>) {
    const { id: _id, ...rest } = values as Row
    void _id
    if (isDemoMode || !supabase) {
      demoWrite('team_members', demoRead('team_members').map((r) => (r.email === email ? { ...r, ...rest } : r)))
      return
    }
    const { error } = await supabase.from('team_members').update(rest as never).eq('email', email)
    if (error) throw new Error(friendlyError(error.message))
  },
}

// ---------- Demo seed data ----------
const day = (offset: number) => new Date(Date.now() + offset * 86400000).toISOString().slice(0, 10)

const DEMO_SEED: Record<string, () => Row[]> = {
  team_members: () => {
    let me = 'demo@agency.local'
    let name = 'Demo user'
    try {
      const u = JSON.parse(localStorage.getItem('ai-agency-demo-user') ?? '{}') as { email?: string; fullName?: string }
      if (u.email) me = u.email
      if (u.fullName) name = u.fullName
    } catch {
      /* ignore */
    }
    return [
      { id: me, email: me, full_name: name, role: 'admin', job_title: 'Founder', department: 'Management', phone: '', is_active: true, joined_on: day(-400) },
      { id: 'pankti@agency.local', email: 'pankti@agency.local', full_name: 'Pankti Acharya', role: 'manager', job_title: 'Account manager', department: 'Client success', phone: '', is_active: true, joined_on: day(-200) },
      { id: 'harnam@agency.local', email: 'harnam@agency.local', full_name: 'Harnam Khemani', role: 'member', job_title: 'SEO executive', department: 'SEO', phone: '', is_active: true, joined_on: day(-120) },
      { id: 'arjun@agency.local', email: 'arjun@agency.local', full_name: 'Arjun Kanara', role: 'member', job_title: 'PPC specialist', department: 'Google Ads', phone: '', is_active: true, joined_on: day(-90) },
    ]
  },
  tasks: () => [
    { id: uid(), client_id: null, project_id: null, title: 'Backlinks creation', description: '10 local citations for Pune', service: 'seo', status: 'in_progress', priority: 'high', due_date: day(-2), assignee_type: 'member', assignee: 'harnam@agency.local', estimate_hours: 6, agent_task_id: null, created_by: null, completed_at: null, created_at: new Date().toISOString() },
    { id: uid(), client_id: null, project_id: null, title: 'Weekly search terms review', description: '', service: 'google_ads', status: 'todo', priority: 'medium', due_date: day(1), assignee_type: 'agent', assignee: 'search-terms', estimate_hours: null, agent_task_id: null, created_by: null, completed_at: null, created_at: new Date().toISOString() },
    { id: uid(), client_id: null, project_id: null, title: 'Monthly report', description: '', service: null, status: 'done', priority: 'medium', due_date: day(-5), assignee_type: 'agent', assignee: 'reporting', estimate_hours: null, agent_task_id: null, created_by: null, completed_at: new Date(Date.now() - 4 * 86400000).toISOString(), created_at: new Date().toISOString() },
  ],
}
