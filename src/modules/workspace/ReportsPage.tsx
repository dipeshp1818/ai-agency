import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Brain, Printer, Save } from 'lucide-react'
import { api, runAgent } from '../../lib/data'
import { backlinksDb, collection, contentDb, goalsDb, socialDb, tasksDb, timeDb, type Row } from '../../lib/collections'
import { useAsync } from '../../lib/useAsync'
import { useAuth } from '../../lib/auth'
import { useAgents } from '../../lib/agents'
import { clientHealth, goalProgress, loadWorkspace, today } from '../../lib/insights'
import { SERVICE_LABELS } from '../../lib/types'
import { formatMinutes } from '../../components/TimeEntryForm'
import { ErrorNote, PageHeader, Spinner } from '../../components/ui'

const reportsDb = collection<Row>('reports', false)

export default function ReportsPage() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const { getAgent, nameOf } = useAgents()
  const [clientId, setClientId] = useState('')
  const [month, setMonth] = useState(today().slice(0, 7))
  const [msg, setMsg] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)

  const { data: ws } = useAsync(() => loadWorkspace())
  const client = ws?.clients.find((c) => c.id === clientId)

  const { data, loading, error } = useAsync(async () => {
    if (!clientId) return null
    const [tasks, time, goals, content, backlinks, social] = await Promise.all([
      tasksDb.list({ client_id: clientId }),
      timeDb.list({ client_id: clientId }).catch(() => []),
      goalsDb.list({ client_id: clientId }).catch(() => []),
      contentDb.list({ client_id: clientId }).catch(() => []),
      backlinksDb.list({ client_id: clientId }).catch(() => []),
      socialDb.list({ client_id: clientId }).catch(() => []),
    ])
    return { tasks, time, goals, content, backlinks, social }
  }, [clientId])

  const inMonth = (d: unknown) => typeof d === 'string' && d.slice(0, 7) === month
  const r = data && ws && client ? (() => {
    const done = data.tasks.filter((t) => t.status === 'done' && inMonth(t.completed_at))
    const minutes = data.time.filter((e) => inMonth(e.date)).reduce((s, e) => s + e.minutes, 0)
    const approvals = ws.approvals.filter((a) => a.client_id === clientId && inMonth(a.decided_at) && a.status === 'approved')
    const published = data.content.filter((c) => c.status === 'published' && inMonth(c.updated_at ?? c.created_at))
    const links = data.backlinks.filter((b) => b.status === 'live' && inMonth(b.acquired_on ?? b.created_at))
    const posts = data.social.filter((p) => p.status === 'published' && inMonth(p.scheduled_for ?? p.created_at))
    const services = [...new Set(ws.projects.filter((p) => p.client_id === clientId).flatMap((p) => p.services))]
    return { done, minutes, approvals, published, links, posts, services, health: clientHealth(clientId, ws, client) }
  })() : null

  const monthLabel = new Date(`${month}-01T00:00:00`).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })

  const summaryText = () =>
    r && client
      ? `${client.name} – ${monthLabel}: ${r.done.length} tasks completed, ${formatMinutes(r.minutes)} worked, ${r.approvals.length} AI suggestions approved, ${r.published.length} content pieces published, ${r.links.length} backlinks live, ${r.posts.length} social posts published. Goals: ${data!.goals.map((g) => `${g.metric} ${goalProgress(g)}%`).join(', ') || 'none set'}. Health ${r.health.score}/100.`
      : ''

  const askAgent = async () => {
    if (!client) return
    setActionError(null)
    try {
      const a = getAgent('reporting')
      await runAgent('reporting', clientId, `Write the client-friendly monthly report summary for ${monthLabel}. Facts: ${summaryText()} Explain results in plain language, highlight wins, be honest about misses, and list next month's priorities.`, a ? { roleTitle: a.roleTitle, description: a.description } : undefined)
      await api.activity.log(user?.fullName ?? 'Team', `Asked ${nameOf('reporting')} to write the ${monthLabel} report for ${client.name}`)
      navigate('/approvals')
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'The agent could not run.')
    }
  }

  const save = async () => {
    if (!client || !r) return
    setActionError(null)
    try {
      const [y, m] = month.split('-').map(Number)
      const end = new Date(y, m, 0).getDate()
      await reportsDb.create({
        client_id: clientId,
        type: 'monthly',
        period_start: `${month}-01`,
        period_end: `${month}-${String(end).padStart(2, '0')}`,
        summary: summaryText(),
        data: { tasks_done: r.done.length, minutes: r.minutes, approvals: r.approvals.length, content: r.published.length, backlinks: r.links.length, posts: r.posts.length, health: r.health.score },
        status: 'draft',
      } as Partial<Row>)
      setMsg('Report saved as a draft.')
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not save the report.')
    }
  }

  return (
    <>
      <PageHeader title="Reports" subtitle="Monthly client reports built from tasks, time, goals, content, backlinks and social posts." />
      <div className="no-print mb-6 flex flex-wrap items-end gap-2">
        <div>
          <label className="label" htmlFor="r-client">Client</label>
          <select id="r-client" className="input w-64" value={clientId} onChange={(e) => { setClientId(e.target.value); setMsg(null) }}>
            <option value="">Choose a client…</option>
            {ws?.clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="r-month">Month</label>
          <input id="r-month" type="month" className="input" value={month} onChange={(e) => setMonth(e.target.value)} />
        </div>
        {r && (
          <>
            <button className="btn-secondary" onClick={() => window.print()}><Printer className="h-4 w-4" /> Print / PDF</button>
            <button className="btn-secondary" onClick={save}><Save className="h-4 w-4" /> Save report</button>
            <button className="btn-primary" onClick={askAgent}><Brain className="h-4 w-4" /> Ask {nameOf('reporting')} to write it</button>
          </>
        )}
      </div>
      <ErrorNote message={error ?? actionError} />
      {msg && <p className="no-print mb-4 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{msg}</p>}
      {!clientId && <p className="text-sm text-slate-500">Choose a client to build its report.</p>}
      {loading && clientId && <Spinner />}

      {r && client && data && (
        <article className="card space-y-6 p-6">
          <header className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 pb-4">
            <div>
              <p className="text-xs uppercase tracking-wider text-slate-500">Monthly report</p>
              <h2 className="text-2xl font-semibold">{client.name}</h2>
              <p className="text-sm text-slate-500">{monthLabel} · {r.services.map((s) => SERVICE_LABELS[s] ?? s).join(', ') || 'No services'}</p>
            </div>
            <div className="text-right"><p className="text-xs text-slate-500">Health</p><p className="text-2xl font-semibold">{r.health.score}/100</p></div>
          </header>
          <div className="grid gap-3 sm:grid-cols-3">
            {[
              ['Tasks completed', r.done.length],
              ['Time invested', formatMinutes(r.minutes)],
              ['AI suggestions approved', r.approvals.length],
              ['Content published', r.published.length],
              ['Backlinks live', r.links.length],
              ['Social posts published', r.posts.length],
            ].map(([k, v]) => <div key={k} className="rounded-lg bg-slate-50 p-4"><p className="text-xs text-slate-500">{k}</p><p className="mt-1 text-2xl font-semibold">{v}</p></div>)}
          </div>
          <section>
            <h3 className="mb-2 font-semibold">Goals</h3>
            {data.goals.length === 0 ? <p className="text-sm text-slate-500">No goals set.</p> : (
              <ul className="space-y-2">{data.goals.map((g) => {
                const pct = goalProgress(g)
                return (
                  <li key={g.id}>
                    <div className="flex justify-between text-sm"><span>{g.metric}: {g.current_value} / {g.target}{g.unit ? ` ${g.unit}` : ''}</span><span className="font-medium">{pct}%</span></div>
                    <div className="mt-1 h-2 rounded-full bg-slate-100"><div className={`h-2 rounded-full ${pct >= 100 ? 'bg-emerald-500' : pct >= 70 ? 'bg-amber-500' : 'bg-red-500'}`} style={{ width: `${Math.min(100, pct)}%` }} /></div>
                  </li>
                )
              })}</ul>
            )}
          </section>
          <section>
            <h3 className="mb-2 font-semibold">Work completed</h3>
            {r.done.length === 0 ? <p className="text-sm text-slate-500">No tasks completed this month.</p> : <ul className="list-disc space-y-1 pl-5 text-sm">{r.done.map((t) => <li key={t.id}>{t.title}</li>)}</ul>}
          </section>
          {r.published.length > 0 && (
            <section><h3 className="mb-2 font-semibold">Content published</h3><ul className="list-disc space-y-1 pl-5 text-sm">{r.published.map((c) => <li key={c.id}>{String(c.title)}</li>)}</ul></section>
          )}
        </article>
      )}
    </>
  )
}
