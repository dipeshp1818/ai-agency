/**
 * Client health score, insights and agency-wide flags.
 * Everything is calculated live from tasks, goals, approvals, connections and team assignments.
 */
import { api } from './data'
import { clientMembersDb, collection, goalsDb, tasksDb, type ClientMember, type Goal, type Row, type WorkTask } from './collections'
import type { AgentTask, Client, Project, ProjectConnection } from './types'

export type Severity = 'critical' | 'warning' | 'info' | 'good'

export interface Insight {
  severity: Severity
  title: string
  detail: string
  link?: string
  linkLabel?: string
  clientId?: string | null
}

export interface Workspace {
  clients: Client[]
  projects: Project[]
  tasks: WorkTask[]
  approvals: AgentTask[]
  goals: Goal[]
  connections: ProjectConnection[]
  clientMembers: ClientMember[]
}

const connectionsDb = collection<ProjectConnection & Row>('client_connections')

export async function loadWorkspace(): Promise<Workspace> {
  const [clients, projects, tasks, approvals, goals, connections, clientMembers] = await Promise.all([
    api.clients.list(),
    api.projects.list(),
    tasksDb.list(),
    api.tasks.list(),
    goalsDb.list().catch(() => [] as Goal[]),
    connectionsDb.list().catch(() => [] as ProjectConnection[]),
    clientMembersDb.list().catch(() => [] as ClientMember[]),
  ])
  return { clients, projects, tasks, approvals, goals, connections, clientMembers }
}

/** Local date (India time for your team), not UTC, so early-morning work counts on the right day. */
export const localDate = (d = new Date()) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10)
export const today = () => localDate()
export const isOverdue = (t: WorkTask) => !!t.due_date && t.status !== 'done' && t.due_date < today()
export const isDueToday = (t: WorkTask) => t.due_date === today() && t.status !== 'done'

/** Progress towards a goal, 0–100+. "down" goals (e.g. cost per lead) are better when lower. */
export function goalProgress(g: Goal): number {
  if (!g.target) return 0
  if (g.direction === 'down') return g.current_value <= 0 ? 0 : Math.round((g.target / g.current_value) * 100)
  return Math.round((g.current_value / g.target) * 100)
}

export interface Health {
  score: number
  label: 'Healthy' | 'Watch' | 'Needs attention'
  insights: Insight[]
}

export function clientHealth(clientId: string, ws: Workspace, client?: Client & { account_manager_email?: string | null }): Health {
  const tasks = ws.tasks.filter((t) => t.client_id === clientId)
  const overdue = tasks.filter(isOverdue)
  const blocked = tasks.filter((t) => t.status === 'blocked')
  const monthStart = today().slice(0, 8) + '01'
  const doneThisMonth = tasks.filter((t) => t.status === 'done' && (t.completed_at ?? '').slice(0, 10) >= monthStart)
  const active = tasks.filter((t) => t.status !== 'done')
  const pendingApprovals = ws.approvals.filter((a) => a.client_id === clientId && a.status === 'pending')
  const highRisk = pendingApprovals.filter((a) => a.risk === 'high')
  const goals = ws.goals.filter((g) => g.client_id === clientId)
  const behind = goals.filter((g) => goalProgress(g) < 70)
  const conns = ws.connections.filter((c) => c.client_id === clientId)
  const broken = conns.filter((c) => c.status === 'error')
  const people = ws.clientMembers.filter((m) => m.client_id === clientId)
  const projects = ws.projects.filter((p) => p.client_id === clientId)

  let score = 100
  const insights: Insight[] = []
  const tab = (t: string) => `/clients/${clientId}?tab=${t}`

  if (overdue.length) {
    score -= Math.min(40, overdue.length * 10)
    insights.push({
      severity: 'critical',
      title: `${overdue.length} task${overdue.length > 1 ? 's' : ''} overdue`,
      detail: overdue.slice(0, 3).map((t) => `"${t.title}"`).join(', '),
      link: tab('tasks'),
      linkLabel: 'Review tasks',
    })
  }
  if (blocked.length) {
    score -= Math.min(15, blocked.length * 5)
    insights.push({ severity: 'warning', title: `${blocked.length} blocked task${blocked.length > 1 ? 's' : ''}`, detail: blocked.slice(0, 3).map((t) => `"${t.title}"`).join(', '), link: tab('tasks'), linkLabel: 'Unblock' })
  }
  if (behind.length) {
    score -= Math.min(24, behind.length * 8)
    insights.push({ severity: 'warning', title: `${behind.length} goal${behind.length > 1 ? 's' : ''} behind target`, detail: behind.map((g) => `${g.metric} at ${goalProgress(g)}%`).join(', '), link: tab('goals'), linkLabel: 'See goals' })
  }
  if (highRisk.length) {
    score -= highRisk.length * 5
    insights.push({ severity: 'warning', title: `${highRisk.length} high-risk agent suggestion${highRisk.length > 1 ? 's' : ''} waiting`, detail: highRisk.map((a) => a.title).slice(0, 2).join(', '), link: '/approvals', linkLabel: 'Decide now' })
  } else if (pendingApprovals.length) {
    insights.push({ severity: 'info', title: `${pendingApprovals.length} agent suggestion${pendingApprovals.length > 1 ? 's' : ''} waiting`, detail: 'Review in Approvals', link: '/approvals', linkLabel: 'Open approvals' })
  }
  if (broken.length) {
    score -= broken.length * 5
    insights.push({ severity: 'warning', title: `${broken.length} data connection error${broken.length > 1 ? 's' : ''}`, detail: broken.map((c) => `${c.connector_id}: ${c.account_ref}`).join(', '), link: tab('integrations'), linkLabel: 'Check connections' })
  }
  if (client && !client.account_manager_email) {
    score -= 5
    insights.push({ severity: 'info', title: 'No account manager', detail: 'Assign one in the client profile.', clientId })
  }
  if (!people.length) {
    score -= 5
    insights.push({ severity: 'info', title: 'No team members assigned', detail: 'Add people on the Overview tab.', link: tab('overview') })
  }
  if (!projects.length) {
    score -= 10
    insights.push({ severity: 'warning', title: 'No projects yet', detail: 'Create a project to assign services and agents.', link: tab('projects'), linkLabel: 'Add project' })
  }
  if (tasks.length && !doneThisMonth.length) {
    score -= 10
    insights.push({ severity: 'warning', title: 'Nothing completed this month', detail: `${active.length} active task${active.length === 1 ? '' : 's'}.`, link: tab('tasks') })
  }
  if (doneThisMonth.length) {
    insights.push({ severity: 'good', title: `${doneThisMonth.length} task${doneThisMonth.length > 1 ? 's' : ''} completed this month`, detail: `${active.length} active task${active.length === 1 ? '' : 's'} remaining.` })
  }

  score = Math.max(0, Math.min(100, score))
  return { score, label: score >= 80 ? 'Healthy' : score >= 50 ? 'Watch' : 'Needs attention', insights }
}

/** Agency-wide flags for the Flags page and the sidebar count. */
export function agencyFlags(ws: Workspace): Insight[] {
  const flags: Insight[] = []
  const clientName = (id: string | null) => ws.clients.find((c) => c.id === id)?.name ?? 'No client'
  const activeClientIds = new Set(ws.clients.map((c) => c.id))

  for (const t of ws.tasks.filter(isOverdue)) {
    flags.push({ severity: 'critical', title: `Overdue: ${t.title}`, detail: `${clientName(t.client_id)} · due ${t.due_date}`, link: '/tasks', linkLabel: 'Open tasks', clientId: t.client_id })
  }
  for (const t of ws.tasks.filter((t) => t.status === 'blocked')) {
    flags.push({ severity: 'warning', title: `Blocked: ${t.title}`, detail: clientName(t.client_id), link: '/tasks', linkLabel: 'Open tasks', clientId: t.client_id })
  }
  for (const t of ws.tasks.filter(isDueToday)) {
    flags.push({ severity: 'info', title: `Due today: ${t.title}`, detail: clientName(t.client_id), link: '/tasks', linkLabel: 'Open tasks', clientId: t.client_id })
  }
  const twoDaysAgo = new Date(Date.now() - 2 * 86400000).toISOString()
  for (const a of ws.approvals.filter((a) => a.status === 'pending' && (a.risk === 'high' || a.created_at < twoDaysAgo))) {
    flags.push({ severity: a.risk === 'high' ? 'critical' : 'warning', title: `Waiting for approval: ${a.title}`, detail: `${a.risk} risk · ${clientName(a.client_id)}`, link: '/approvals', linkLabel: 'Decide', clientId: a.client_id })
  }
  const weekAgo = new Date(Date.now() - 7 * 86400000).toISOString()
  for (const c of ws.connections.filter((c) => c.status === 'error' || (c.status === 'pending' && c.created_at < weekAgo))) {
    flags.push({ severity: c.status === 'error' ? 'critical' : 'warning', title: `${c.status === 'error' ? 'Connection error' : 'Connection pending 7+ days'}: ${c.connector_id}`, detail: `${clientName(c.client_id)} · ${c.account_ref}`, link: `/clients/${c.client_id}?tab=integrations`, linkLabel: 'Fix', clientId: c.client_id })
  }
  for (const g of ws.goals.filter((g) => goalProgress(g) < 50)) {
    flags.push({ severity: 'warning', title: `Goal far behind: ${g.metric}`, detail: `${clientName(g.client_id)} · ${goalProgress(g)}% of target`, link: `/clients/${g.client_id}?tab=goals`, linkLabel: 'See goal', clientId: g.client_id })
  }
  for (const p of ws.projects.filter((p) => p.status === 'active' && activeClientIds.has(p.client_id) && p.agent_ids.length === 0)) {
    flags.push({ severity: 'info', title: `No agents on project: ${p.name}`, detail: clientName(p.client_id), link: `/clients/${p.client_id}?tab=projects`, linkLabel: 'Assign agents', clientId: p.client_id })
  }
  for (const c of ws.clients.filter((c) => c.status === 'active')) {
    const h = clientHealth(c.id, ws, c)
    if (h.score < 50) flags.push({ severity: 'critical', title: `Client needs attention: ${c.name}`, detail: `Health ${h.score}/100`, link: `/clients/${c.id}`, linkLabel: 'Open client', clientId: c.id })
  }
  const order: Record<Severity, number> = { critical: 0, warning: 1, info: 2, good: 3 }
  return flags.sort((a, b) => order[a.severity] - order[b.severity])
}

export const SEVERITY_STYLE: Record<Severity, { box: string; text: string; badge: string }> = {
  critical: { box: 'border-l-4 border-l-red-500 bg-red-50', text: 'text-red-700', badge: 'bg-red-50 text-red-700' },
  warning: { box: 'border-l-4 border-l-amber-500 bg-amber-50', text: 'text-amber-700', badge: 'bg-amber-50 text-amber-700' },
  info: { box: 'border-l-4 border-l-sky-500 bg-sky-50', text: 'text-sky-700', badge: 'bg-sky-50 text-sky-700' },
  good: { box: 'border-l-4 border-l-emerald-500 bg-emerald-50', text: 'text-emerald-700', badge: 'bg-emerald-50 text-emerald-700' },
}
