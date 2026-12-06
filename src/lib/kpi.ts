/**
 * Agent KPIs: who owns a KPI, and how each agent is scored.
 *
 * Score (0–100) blends whatever the agent has data for:
 *   KPI progress 60% · on-time tasks 20% · approval rate 20%
 * Missing parts are skipped and the rest re-weighted, so a new agent isn't punished for having no history.
 */
import type { AgentDefinition } from '../config/agents'
import type { AgentTask } from './types'
import type { Goal, TeamMember, WorkTask } from './collections'
import { goalProgress, isOverdue } from './insights'

export const ON_TIME_TARGET = 90
export const APPROVAL_TARGET = 80

export function ownerOptions(agents: AgentDefinition[], members: TeamMember[], nameOf: (id: string) => string) {
  return [
    { value: '', label: '— Not assigned —' },
    ...agents.map((a) => ({ value: `agent:${a.id}`, label: `🤖 ${nameOf(a.id)}` })),
    ...members.filter((m) => m.is_active !== false).map((m) => ({ value: `member:${m.email}`, label: `👤 ${m.full_name || m.email}` })),
  ]
}

export function parseOwner(key: string): { owner_type: 'agent' | 'member' | null; owner: string | null } {
  const i = key.indexOf(':')
  if (!key || i < 0) return { owner_type: null, owner: null }
  return { owner_type: key.slice(0, i) as 'agent' | 'member', owner: key.slice(i + 1) }
}

export function ownerLabel(g: Pick<Goal, 'owner_type' | 'owner'>, nameOf: (id: string) => string, members: TeamMember[]) {
  if (!g.owner) return 'Not assigned'
  if (g.owner_type === 'agent') return nameOf(g.owner)
  const m = members.find((x) => x.email.toLowerCase() === g.owner!.toLowerCase())
  return m?.full_name || g.owner
}

export interface AgentScorecard {
  agentId: string
  open: number
  overdue: number
  doneInMonth: number
  onTimePct: number | null
  approved: number
  rejected: number
  pending: number
  approvalPct: number | null
  kpis: Goal[]
  kpisOnTrack: number
  kpiPct: number | null
  score: number | null
}

export function agentScorecard(agentId: string, month: string, tasks: WorkTask[], approvals: AgentTask[], goals: Goal[]): AgentScorecard {
  const inMonth = (d?: string | null) => !!d && d.slice(0, 7) === month
  const mine = tasks.filter((t) => t.assignee_type === 'agent' && t.assignee === agentId)
  const open = mine.filter((t) => t.status !== 'done')
  const done = mine.filter((t) => t.status === 'done' && inMonth(t.completed_at))
  const onTime = done.filter((t) => !t.due_date || (t.completed_at ?? '').slice(0, 10) <= t.due_date)
  const sugg = approvals.filter((a) => a.agent_id === agentId)
  const approved = sugg.filter((a) => a.status === 'approved' && inMonth(a.decided_at)).length
  const rejected = sugg.filter((a) => a.status === 'rejected' && inMonth(a.decided_at)).length
  const kpis = goals.filter((g) => g.owner_type === 'agent' && g.owner === agentId)
  const kpiScores = kpis.map((g) => Math.min(100, goalProgress(g)))

  const onTimePct = done.length ? Math.round((onTime.length / done.length) * 100) : null
  const approvalPct = approved + rejected ? Math.round((approved / (approved + rejected)) * 100) : null
  const kpiPct = kpiScores.length ? Math.round(kpiScores.reduce((s, x) => s + x, 0) / kpiScores.length) : null

  const parts: [number | null, number][] = [[kpiPct, 0.6], [onTimePct, 0.2], [approvalPct, 0.2]]
  const used = parts.filter(([v]) => v !== null) as [number, number][]
  const weight = used.reduce((s, [, w]) => s + w, 0)
  const score = weight ? Math.round(used.reduce((s, [v, w]) => s + v * w, 0) / weight) : null

  return {
    agentId,
    open: open.length,
    overdue: open.filter(isOverdue).length,
    doneInMonth: done.length,
    onTimePct,
    approved,
    rejected,
    pending: sugg.filter((a) => a.status === 'pending').length,
    approvalPct,
    kpis,
    kpisOnTrack: kpis.filter((g) => goalProgress(g) >= 100).length,
    kpiPct,
    score,
  }
}

export const scoreStyle = (s: number | null) =>
  s === null ? 'bg-slate-100 text-slate-500' : s >= 80 ? 'bg-emerald-100 text-emerald-700' : s >= 50 ? 'bg-amber-100 text-amber-800' : 'bg-red-100 text-red-700'
