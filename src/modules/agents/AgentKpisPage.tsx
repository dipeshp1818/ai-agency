import { useMemo, useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ChevronDown, ChevronRight, ClipboardPlus, Plus, Target, Trash2 } from 'lucide-react'
import { goalsDb, tasksDb, type Goal, type WorkTask } from '../../lib/collections'
import { api } from '../../lib/data'
import { useAsync } from '../../lib/useAsync'
import { useAgents } from '../../lib/agents'
import { useAuth } from '../../lib/auth'
import { friendlyError } from '../../lib/errors'
import { goalProgress, isOverdue, today } from '../../lib/insights'
import { agentScorecard, APPROVAL_TARGET, ON_TIME_TARGET, scoreStyle, type AgentScorecard } from '../../lib/kpi'
import type { Client, Project } from '../../lib/types'
import { EmptyState, ErrorNote, PageHeader, Spinner } from '../../components/ui'

interface Data {
  tasks: WorkTask[]
  approvals: Awaited<ReturnType<typeof api.tasks.list>>
  goals: Goal[]
  clients: Client[]
  projects: Project[]
}

const pct = (v: number | null) => (v === null ? '—' : `${v}%`)

export default function AgentKpisPage() {
  const { agents, nameOf } = useAgents()
  const [params, setParams] = useSearchParams()
  const [month, setMonth] = useState(today().slice(0, 7))
  const [clientId, setClientId] = useState('')
  const [showAll, setShowAll] = useState(false)
  const [adding, setAdding] = useState<'kpi' | 'task' | null>(null)
  const open = params.get('agent')
  const setOpen = (id: string | null) => setParams(id ? { agent: id } : {}, { replace: true })

  const { data, loading, error, reload } = useAsync<Data>(async () => {
    const [tasks, approvals, goals, clients, projects] = await Promise.all([
      tasksDb.list(), api.tasks.list(), goalsDb.list(), api.clients.list(), api.projects.list(),
    ])
    return { tasks, approvals, goals, clients, projects }
  })

  const cards = useMemo(() => {
    if (!data) return []
    const byClient = <T extends { client_id: string | null }>(xs: T[]) => (clientId ? xs.filter((x) => x.client_id === clientId) : xs)
    return agents
      .map((a) => ({ a, c: agentScorecard(a.id, month, byClient(data.tasks), byClient(data.approvals), byClient(data.goals)) }))
      .filter(({ a, c }) => showAll || a.id === open || c.kpis.length + c.open + c.doneInMonth + c.approved + c.rejected + c.pending > 0)
      .sort((x, y) => (y.c.score ?? -1) - (x.c.score ?? -1) || y.c.kpis.length - x.c.kpis.length)
  }, [data, agents, month, clientId, showAll, open])

  const all = cards.map((x) => x.c)
  const totalKpis = all.reduce((s, c) => s + c.kpis.length, 0)
  const onTrack = all.reduce((s, c) => s + c.kpisOnTrack, 0)
  const overdue = all.reduce((s, c) => s + c.overdue, 0)
  const scored = all.filter((c) => c.score !== null)
  const avg = scored.length ? Math.round(scored.reduce((s, c) => s + (c.score ?? 0), 0) / scored.length) : null

  const clientName = (id: string | null) => data?.clients.find((c) => c.id === id)?.name ?? '—'

  return (
    <>
      <PageHeader
        title="Agent KPIs"
        subtitle="Give each agent tasks and targets, then see who is on track. Score = KPI progress 60% · on-time tasks 20% · approval rate 20%."
        actions={
          <>
            <select className="input w-auto" aria-label="Client" value={clientId} onChange={(e) => setClientId(e.target.value)}>
              <option value="">All clients</option>
              {data?.clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
            <input type="month" className="input w-auto" aria-label="Month" value={month} onChange={(e) => setMonth(e.target.value)} />
            <button className="btn-secondary" onClick={() => setAdding(adding === 'task' ? null : 'task')}><ClipboardPlus className="h-4 w-4" /> Assign task</button>
            <button className="btn-primary" onClick={() => setAdding(adding === 'kpi' ? null : 'kpi')}><Plus className="h-4 w-4" /> Add KPI</button>
          </>
        }
      />
      {loading && <Spinner />}
      <ErrorNote message={error} />

      {data && adding === 'kpi' && <KpiForm agentId={open ?? ''} clientId={clientId} data={data} onDone={async (saved) => { setAdding(null); if (saved) { setOpen(saved); await reload() } }} />}
      {data && adding === 'task' && <AssignForm agentId={open ?? ''} clientId={clientId} data={data} onDone={async (saved) => { setAdding(null); if (saved) { setOpen(saved); await reload() } }} />}

      {data && (
        <div className="mb-6 grid gap-4 sm:grid-cols-4">
          <Stat label="Average agent score" value={avg === null ? '—' : String(avg)} />
          <Stat label="KPIs on target" value={`${onTrack} / ${totalKpis}`} />
          <Stat label="Agent tasks overdue" value={String(overdue)} warn={overdue > 0} />
          <Stat label="Agents with work" value={String(all.filter((c) => c.kpis.length + c.open > 0).length)} />
        </div>
      )}

      {data && (
        <section className="card">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
            <h2 className="flex items-center gap-2 font-semibold"><Target className="h-5 w-5 text-indigo-600" /> Scorecards</h2>
            <label className="flex items-center gap-2 text-sm text-slate-600">
              <input type="checkbox" className="h-4 w-4 accent-indigo-600" checked={showAll} onChange={(e) => setShowAll(e.target.checked)} /> Show all agents
            </label>
          </div>
          {cards.length === 0 ? (
            <div className="p-5"><EmptyState title="No agent KPIs yet" text="Click “Add KPI” to give an agent a target (e.g. Cost per lead under ₹300 for a client), or “Assign task” to give it work." /></div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="text-xs uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-5 py-2.5 font-medium">Agent</th>
                    <th className="px-3 py-2.5 font-medium">Score</th>
                    <th className="px-3 py-2.5 font-medium">KPIs on target</th>
                    <th className="px-3 py-2.5 font-medium">Open tasks</th>
                    <th className="px-3 py-2.5 font-medium">Done this month</th>
                    <th className="px-3 py-2.5 font-medium">On time <span className="normal-case text-slate-400">(≥{ON_TIME_TARGET}%)</span></th>
                    <th className="px-3 py-2.5 font-medium">Approved <span className="normal-case text-slate-400">(≥{APPROVAL_TARGET}%)</span></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {cards.map(({ a, c }) => {
                    const isOpen = open === a.id
                    return (
                      <AgentRows key={a.id} name={nameOf(a.id)} role={a.roleTitle} c={c} isOpen={isOpen} toggle={() => setOpen(isOpen ? null : a.id)}
                        clientName={clientName} tasks={data.tasks.filter((t) => t.assignee_type === 'agent' && t.assignee === a.id && t.status !== 'done' && (!clientId || t.client_id === clientId))}
                        reload={reload} onAdd={(kind) => { setOpen(a.id); setAdding(kind) }} />
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}
    </>
  )
}

function Stat({ label, value, warn }: { label: string; value: string; warn?: boolean }) {
  return (
    <div className="card p-4">
      <p className="text-xs text-slate-500">{label}</p>
      <p className={`mt-1 text-2xl font-semibold ${warn ? 'text-red-600' : ''}`}>{value}</p>
    </div>
  )
}

function AgentRows({ name, role, c, isOpen, toggle, clientName, tasks, reload, onAdd }: {
  name: string; role: string; c: AgentScorecard; isOpen: boolean; toggle: () => void
  clientName: (id: string | null) => string; tasks: WorkTask[]; reload: () => Promise<void>; onAdd: (kind: 'kpi' | 'task') => void
}) {
  const warn = (v: number | null, target: number) => (v !== null && v < target ? 'text-red-600 font-medium' : '')
  const updateValue = async (g: Goal, value: string) => {
    const n = Number(value)
    if (value === '' || Number.isNaN(n) || n === g.current_value) return
    await goalsDb.update(g.id, { current_value: n })
    await reload()
  }
  return (
    <>
      <tr className="cursor-pointer hover:bg-slate-50" onClick={toggle}>
        <td className="px-5 py-3">
          <span className="flex items-center gap-2">
            {isOpen ? <ChevronDown className="h-4 w-4 text-slate-400" /> : <ChevronRight className="h-4 w-4 text-slate-400" />}
            <span><span className="block font-medium">{name}</span><span className="block text-xs text-slate-500">{role}</span></span>
          </span>
        </td>
        <td className="px-3 py-3"><span className={`badge ${scoreStyle(c.score)}`}>{c.score ?? 'No data'}</span></td>
        <td className="px-3 py-3">{c.kpis.length ? `${c.kpisOnTrack} / ${c.kpis.length}` : '—'}</td>
        <td className="px-3 py-3">{c.open}{c.overdue > 0 && <span className="ml-1 text-xs font-medium text-red-600">({c.overdue} overdue)</span>}</td>
        <td className="px-3 py-3">{c.doneInMonth}</td>
        <td className={`px-3 py-3 ${warn(c.onTimePct, ON_TIME_TARGET)}`}>{pct(c.onTimePct)}</td>
        <td className={`px-3 py-3 ${warn(c.approvalPct, APPROVAL_TARGET)}`}>{pct(c.approvalPct)}{c.pending > 0 && <span className="ml-1 text-xs text-slate-500">· {c.pending} waiting</span>}</td>
      </tr>
      {isOpen && (
        <tr>
          <td colSpan={7} className="bg-slate-50/60 px-5 py-4">
            <div className="grid gap-4 lg:grid-cols-2">
              <div>
                <div className="mb-2 flex items-center justify-between">
                  <h3 className="text-sm font-semibold">KPIs</h3>
                  <button className="btn-secondary py-1 text-xs" onClick={() => onAdd('kpi')}><Plus className="h-3.5 w-3.5" /> Add KPI</button>
                </div>
                {c.kpis.length === 0 ? <p className="text-sm text-slate-500">No KPIs yet.</p> : (
                  <ul className="space-y-2">
                    {c.kpis.map((g) => {
                      const p = goalProgress(g)
                      const bar = p >= 100 ? 'bg-emerald-500' : p >= 70 ? 'bg-amber-500' : 'bg-red-500'
                      return (
                        <li key={g.id} className="card p-3">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div>
                              <p className="text-sm font-medium">{g.metric}</p>
                              <p className="text-xs text-slate-500">
                                <Link className="hover:underline" to={`/clients/${g.client_id}`}>{clientName(g.client_id)}</Link> · target {g.direction === 'down' ? '≤' : '≥'} {g.target}{g.unit ? ` ${g.unit}` : ''} · {g.period}
                              </p>
                            </div>
                            <div className="flex items-center gap-2">
                              <input className="input w-20 py-1" inputMode="decimal" aria-label={`Current value for ${g.metric}`} defaultValue={g.current_value} onBlur={(e) => updateValue(g, e.target.value)} />
                              <span className="w-12 text-right text-sm font-semibold">{p}%</span>
                              <button className="p-1 text-slate-400 hover:text-red-600" aria-label={`Move KPI ${g.metric} to Trash`} onClick={async () => { if (window.confirm('Move this KPI to Trash?')) { await goalsDb.remove(g.id); await reload() } }}>
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </div>
                          </div>
                          <div className="mt-2 h-1.5 rounded-full bg-slate-100"><div className={`h-1.5 rounded-full ${bar}`} style={{ width: `${Math.min(100, p)}%` }} /></div>
                        </li>
                      )
                    })}
                  </ul>
                )}
              </div>
              <div>
                <div className="mb-2 flex items-center justify-between">
                  <h3 className="text-sm font-semibold">Open tasks</h3>
                  <button className="btn-secondary py-1 text-xs" onClick={() => onAdd('task')}><ClipboardPlus className="h-3.5 w-3.5" /> Assign task</button>
                </div>
                {tasks.length === 0 ? <p className="text-sm text-slate-500">No open tasks.</p> : (
                  <ul className="card divide-y divide-slate-100">
                    {tasks.map((t) => (
                      <li key={t.id} className="flex items-center justify-between gap-2 px-3 py-2 text-sm">
                        <span><span className="block">{t.title}</span><span className="block text-xs text-slate-500">{clientName(t.client_id)} · {t.status.replace('_', ' ')} · {t.priority}</span></span>
                        <span className={`text-xs ${isOverdue(t) ? 'font-medium text-red-600' : 'text-slate-500'}`}>{t.due_date ? `Due ${t.due_date}` : 'No due date'}</span>
                      </li>
                    ))}
                  </ul>
                )}
                <Link to="/tasks" className="mt-2 inline-block text-xs text-indigo-600 hover:underline">Open Tasks to run an agent →</Link>
              </div>
            </div>
          </td>
        </tr>
      )}
    </>
  )
}

function useAgentSelect(initial: string) {
  const { agents, nameOf } = useAgents()
  const [agentId, setAgentId] = useState(initial)
  const select = (
    <label className="text-sm"><span className="mb-1 block text-slate-600">Agent *</span>
      <select className="input" value={agentId} onChange={(e) => setAgentId(e.target.value)} required>
        <option value="">Choose an agent…</option>
        {agents.map((a) => <option key={a.id} value={a.id}>{nameOf(a.id)} — {a.roleTitle}</option>)}
      </select>
    </label>
  )
  return { agentId, select }
}

function ClientProjectSelect({ data, clientId, setClientId, projectId, setProjectId }: { data: Data; clientId: string; setClientId: (v: string) => void; projectId: string; setProjectId: (v: string) => void }) {
  return (
    <>
      <label className="text-sm"><span className="mb-1 block text-slate-600">Client *</span>
        <select className="input" value={clientId} onChange={(e) => { setClientId(e.target.value); setProjectId('') }} required>
          <option value="">Choose a client…</option>
          {data.clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      </label>
      <label className="text-sm"><span className="mb-1 block text-slate-600">Project</span>
        <select className="input" value={projectId} onChange={(e) => setProjectId(e.target.value)} disabled={!clientId}>
          <option value="">Whole client</option>
          {data.projects.filter((p) => p.client_id === clientId).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
      </label>
    </>
  )
}

function KpiForm({ agentId: initialAgent, clientId: initialClient, data, onDone }: { agentId: string; clientId: string; data: Data; onDone: (savedAgent?: string) => void }) {
  const { agentId, select } = useAgentSelect(initialAgent)
  const [clientId, setClientId] = useState(initialClient)
  const [projectId, setProjectId] = useState('')
  const [f, setF] = useState({ metric: '', target: '', current_value: '0', unit: '', direction: 'up', period: 'monthly', notes: '' })
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value })

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!agentId || !clientId || !f.metric.trim() || f.target === '') return setError('Agent, client, KPI and target are required.')
    if (Number.isNaN(Number(f.target)) || Number.isNaN(Number(f.current_value || 0))) return setError('Target and current value must be numbers.')
    setBusy(true); setError(null)
    try {
      await goalsDb.create({
        client_id: clientId, project_id: projectId || null, metric: f.metric.trim(), target: Number(f.target), current_value: Number(f.current_value || 0),
        unit: f.unit.trim(), direction: f.direction as 'up' | 'down', period: f.period, notes: f.notes.trim(), owner_type: 'agent', owner: agentId,
      })
      onDone(agentId)
    } catch (err) { setError(friendlyError(err)) } finally { setBusy(false) }
  }

  return (
    <form onSubmit={submit} className="card mb-6 space-y-4 p-5">
      <h2 className="font-semibold">Add a KPI for an agent</h2>
      <div className="grid gap-3 sm:grid-cols-3">
        {select}
        <ClientProjectSelect data={data} clientId={clientId} setClientId={setClientId} projectId={projectId} setProjectId={setProjectId} />
        <label className="text-sm"><span className="mb-1 block text-slate-600">KPI *</span><input className="input" list="kpi-ideas" value={f.metric} onChange={set('metric')} placeholder="e.g. Cost per lead" /></label>
        <label className="text-sm"><span className="mb-1 block text-slate-600">Target *</span><input className="input" inputMode="decimal" value={f.target} onChange={set('target')} placeholder="e.g. 300" /></label>
        <label className="text-sm"><span className="mb-1 block text-slate-600">Current value</span><input className="input" inputMode="decimal" value={f.current_value} onChange={set('current_value')} /></label>
        <label className="text-sm"><span className="mb-1 block text-slate-600">Unit</span><input className="input" value={f.unit} onChange={set('unit')} placeholder="₹, leads, %, position" /></label>
        <label className="text-sm"><span className="mb-1 block text-slate-600">Better when</span>
          <select className="input" value={f.direction} onChange={set('direction')}><option value="up">Higher (e.g. leads)</option><option value="down">Lower (e.g. cost per lead)</option></select>
        </label>
        <label className="text-sm"><span className="mb-1 block text-slate-600">Period</span>
          <select className="input" value={f.period} onChange={set('period')}><option value="weekly">Weekly</option><option value="monthly">Monthly</option><option value="quarterly">Quarterly</option></select>
        </label>
        <label className="text-sm sm:col-span-3"><span className="mb-1 block text-slate-600">Notes for the agent</span><input className="input" value={f.notes} onChange={set('notes')} placeholder="How it's measured, where the number comes from" /></label>
      </div>
      <datalist id="kpi-ideas">
        {['Leads', 'Cost per lead', 'Conversion rate', 'ROAS', 'CTR', 'Organic clicks', 'Keywords in top 10', 'Average position', 'GMB calls', 'GMB direction requests', 'Reviews replied', 'Posts published', 'Engagement rate', 'Articles published', 'Backlinks built', 'Page speed score'].map((k) => <option key={k} value={k} />)}
      </datalist>
      <ErrorNote message={error} />
      <div className="flex gap-2">
        <button className="btn-primary" disabled={busy}>{busy ? 'Saving…' : 'Save KPI'}</button>
        <button type="button" className="btn-secondary" onClick={() => onDone()}>Cancel</button>
      </div>
    </form>
  )
}

function AssignForm({ agentId: initialAgent, clientId: initialClient, data, onDone }: { agentId: string; clientId: string; data: Data; onDone: (savedAgent?: string) => void }) {
  const { user } = useAuth()
  const { agentId, select } = useAgentSelect(initialAgent)
  const [clientId, setClientId] = useState(initialClient)
  const [projectId, setProjectId] = useState('')
  const [f, setF] = useState({ title: '', description: '', due_date: '', priority: 'medium' })
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value })

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!agentId || !clientId || !f.title.trim()) return setError('Agent, client and task are required.')
    setBusy(true); setError(null)
    try {
      await tasksDb.create({
        client_id: clientId, project_id: projectId || null, title: f.title.trim(), description: f.description.trim(), status: 'todo',
        priority: f.priority as WorkTask['priority'], due_date: f.due_date || null, assignee_type: 'agent', assignee: agentId, created_by: user?.email ?? null,
      })
      onDone(agentId)
    } catch (err) { setError(friendlyError(err)) } finally { setBusy(false) }
  }

  return (
    <form onSubmit={submit} className="card mb-6 space-y-4 p-5">
      <h2 className="font-semibold">Assign a task to an agent</h2>
      <div className="grid gap-3 sm:grid-cols-3">
        {select}
        <ClientProjectSelect data={data} clientId={clientId} setClientId={setClientId} projectId={projectId} setProjectId={setProjectId} />
        <label className="text-sm sm:col-span-2"><span className="mb-1 block text-slate-600">Task *</span><input className="input" value={f.title} onChange={set('title')} placeholder="e.g. Find wasted search terms for Pune campaign" /></label>
        <label className="text-sm"><span className="mb-1 block text-slate-600">Due date</span><input type="date" className="input" value={f.due_date} onChange={set('due_date')} /></label>
        <label className="text-sm sm:col-span-2"><span className="mb-1 block text-slate-600">Instructions</span><input className="input" value={f.description} onChange={set('description')} placeholder="What you want the agent to do and look at" /></label>
        <label className="text-sm"><span className="mb-1 block text-slate-600">Priority</span>
          <select className="input" value={f.priority} onChange={set('priority')}><option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option><option value="urgent">Urgent</option></select>
        </label>
      </div>
      <ErrorNote message={error} />
      <div className="flex gap-2">
        <button className="btn-primary" disabled={busy}>{busy ? 'Saving…' : 'Assign task'}</button>
        <button type="button" className="btn-secondary" onClick={() => onDone()}>Cancel</button>
      </div>
    </form>
  )
}
