import { useState } from 'react'
import { Bot, Trophy } from 'lucide-react'
import { attendanceDb, tasksDb, team, timeDb } from '../../lib/collections'
import { api } from '../../lib/data'
import { useAsync } from '../../lib/useAsync'
import { useAgents } from '../../lib/agents'
import { formatMinutes } from '../../components/TimeEntryForm'
import { ErrorNote, PageHeader, Spinner } from '../../components/ui'
import { initials } from '../../lib/format'
import { today } from '../../lib/insights'

/** Points: task done = 10, done on time = +5, each logged hour = 1, each day present/WFH = 2. */
export default function LeaderboardPage() {
  const { agents, nameOf } = useAgents()
  const [month, setMonth] = useState(today().slice(0, 7))
  const { data, loading, error } = useAsync(async () => {
    const [members, tasks, time, att, approvals] = await Promise.all([team.list(), tasksDb.list(), timeDb.list().catch(() => []), attendanceDb.list().catch(() => []), api.tasks.list()])
    return { members, tasks, time, att, approvals }
  })

  const inMonth = (d: string | null | undefined) => !!d && d.slice(0, 7) === month
  const people = (data?.members ?? []).filter((m) => m.is_active !== false).map((m) => {
    const e = m.email.toLowerCase()
    const done = data!.tasks.filter((t) => t.assignee_type === 'member' && t.assignee?.toLowerCase() === e && t.status === 'done' && inMonth(t.completed_at))
    const onTime = done.filter((t) => !t.due_date || (t.completed_at ?? '').slice(0, 10) <= t.due_date)
    const minutes = data!.time.filter((x) => x.member_email.toLowerCase() === e && inMonth(x.date)).reduce((s, x) => s + x.minutes, 0)
    const days = data!.att.filter((a) => a.member_email.toLowerCase() === e && inMonth(a.date) && ['present', 'wfh'].includes(a.status)).length
    const points = done.length * 10 + onTime.length * 5 + Math.floor(minutes / 60) + days * 2
    return { m, done: done.length, onTime: onTime.length, minutes, days, points }
  }).sort((a, b) => b.points - a.points)

  const agentRows = agents.map((a) => {
    const done = data?.tasks.filter((t) => t.assignee_type === 'agent' && t.assignee === a.id && t.status === 'done' && inMonth(t.completed_at)).length ?? 0
    const approved = data?.approvals.filter((x) => x.agent_id === a.id && x.status === 'approved' && inMonth(x.decided_at)).length ?? 0
    const rejected = data?.approvals.filter((x) => x.agent_id === a.id && x.status === 'rejected' && inMonth(x.decided_at)).length ?? 0
    return { a, done, approved, rejected, points: done * 10 + approved * 5 - rejected * 2 }
  }).filter((r) => r.done + r.approved + r.rejected > 0).sort((x, y) => y.points - x.points)

  const medal = (i: number) => ['🥇', '🥈', '🥉'][i] ?? `${i + 1}`

  return (
    <>
      <PageHeader
        title="Leaderboard"
        subtitle="Points: task done 10 · on time +5 · each logged hour 1 · each day present 2."
        actions={<input type="month" className="input w-auto" aria-label="Month" value={month} onChange={(e) => setMonth(e.target.value)} />}
      />
      {loading && <Spinner />}
      <ErrorNote message={error} />

      <section className="card mb-6">
        <h2 className="flex items-center gap-2 border-b border-slate-100 px-5 py-4 font-semibold"><Trophy className="h-5 w-5 text-amber-500" /> Team</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="text-xs uppercase tracking-wide text-slate-500"><tr><th className="px-5 py-2.5 font-medium">#</th><th className="px-5 py-2.5 font-medium">Person</th><th className="px-5 py-2.5 font-medium">Tasks done</th><th className="px-5 py-2.5 font-medium">On time</th><th className="px-5 py-2.5 font-medium">Hours</th><th className="px-5 py-2.5 font-medium">Days</th><th className="px-5 py-2.5 font-medium">Points</th></tr></thead>
            <tbody className="divide-y divide-slate-100">
              {people.map((r, i) => (
                <tr key={r.m.email} className={i === 0 && r.points > 0 ? 'bg-amber-50/40' : ''}>
                  <td className="px-5 py-3 text-lg">{medal(i)}</td>
                  <td className="px-5 py-3"><span className="flex items-center gap-2"><span className="flex h-7 w-7 items-center justify-center rounded-full bg-indigo-50 text-[10px] font-semibold text-indigo-700">{initials(r.m.full_name || r.m.email)}</span><span className="font-medium">{r.m.full_name || r.m.email}</span></span></td>
                  <td className="px-5 py-3">{r.done}</td><td className="px-5 py-3">{r.onTime}</td><td className="px-5 py-3">{formatMinutes(r.minutes)}</td><td className="px-5 py-3">{r.days}</td>
                  <td className="px-5 py-3 text-base font-semibold">{r.points}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="card">
        <h2 className="flex items-center gap-2 border-b border-slate-100 px-5 py-4 font-semibold"><Bot className="h-5 w-5 text-indigo-600" /> AI agents</h2>
        <p className="px-5 pt-3 text-xs text-slate-500">Points: task done 10 · suggestion approved 5 · suggestion rejected −2.</p>
        {agentRows.length === 0 ? <p className="px-5 py-6 text-sm text-slate-500">No agent activity this month yet.</p> : (
          <ul className="divide-y divide-slate-100">
            {agentRows.map((r, i) => (
              <li key={r.a.id} className="flex items-center justify-between px-5 py-3 text-sm">
                <span className="flex items-center gap-3"><span className="w-6 text-lg">{medal(i)}</span><span className="font-medium">{nameOf(r.a.id)}</span></span>
                <span className="text-slate-500">{r.done} done · {r.approved} approved · {r.rejected} rejected · <span className="font-semibold text-slate-900">{r.points} pts</span></span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  )
}
