import { useMemo, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { Bot, CalendarClock, LayoutGrid, List, Pencil, Plus, Send, Trash2, User } from 'lucide-react'
import { api, runAgent } from '../lib/data'
import { tasksDb, team, type TaskPriority, type TaskStatus, type WorkTask } from '../lib/collections'
import { useAsync } from '../lib/useAsync'
import { useAuth } from '../lib/auth'
import { useAgents } from '../lib/agents'
import { SERVICE_LABELS, type ServiceType } from '../lib/types'
import { isOverdue, today } from '../lib/insights'
import { EmptyState, ErrorNote, Spinner } from './ui'

export const STATUS_LABELS: Record<TaskStatus, string> = {
  todo: 'To do',
  in_progress: 'In progress',
  review: 'In review',
  blocked: 'Blocked',
  done: 'Done',
}
const STATUS_ORDER: TaskStatus[] = ['todo', 'in_progress', 'review', 'blocked', 'done']
const STATUS_STYLE: Record<TaskStatus, string> = {
  todo: 'bg-slate-100 text-slate-700',
  in_progress: 'bg-sky-50 text-sky-700',
  review: 'bg-violet-50 text-violet-700',
  blocked: 'bg-red-50 text-red-700',
  done: 'bg-emerald-50 text-emerald-700',
}
const PRIORITY_STYLE: Record<TaskPriority, string> = {
  low: 'bg-slate-100 text-slate-600',
  medium: 'bg-sky-50 text-sky-700',
  high: 'bg-amber-50 text-amber-700',
  urgent: 'bg-red-50 text-red-700',
}

/** Tasks for the whole agency, or for one client (clientId). Each task goes to a person or an agent. */
export default function TaskList({ clientId }: { clientId?: string }) {
  const navigate = useNavigate()
  const { user } = useAuth()
  const { agents, getAgent, nameOf } = useAgents()
  const { data, loading, error, reload } = useAsync(async () => {
    const [tasks, clients, projects, members] = await Promise.all([
      tasksDb.list(clientId ? { client_id: clientId } : undefined),
      api.clients.list(),
      api.projects.list(clientId),
      team.list().catch(() => []),
    ])
    return { tasks, clients, projects, members }
  }, [clientId])

  const [view, setView] = useState<'board' | 'list'>('list')
  const [statusFilter, setStatusFilter] = useState<'open' | 'all' | TaskStatus>('open')
  const [who, setWho] = useState<'all' | 'mine' | 'people' | 'agents'>('all')
  const [overdueOnly, setOverdueOnly] = useState(false)
  const [editing, setEditing] = useState<WorkTask | 'new' | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [running, setRunning] = useState<string | null>(null)

  const memberName = (email: string | null) => data?.members.find((m) => m.email.toLowerCase() === (email ?? '').toLowerCase())?.full_name || email || 'Unassigned'
  const assigneeName = (t: WorkTask) => (t.assignee_type === 'agent' ? nameOf(t.assignee ?? '') : memberName(t.assignee))
  const clientName = (id: string | null) => data?.clients.find((c) => c.id === id)?.name ?? (id ? 'Client in Trash' : 'Agency')

  const tasks = useMemo(() => {
    let list = data?.tasks ?? []
    if (statusFilter === 'open') list = list.filter((t) => t.status !== 'done')
    else if (statusFilter !== 'all') list = list.filter((t) => t.status === statusFilter)
    if (who === 'mine') list = list.filter((t) => t.assignee_type === 'member' && t.assignee?.toLowerCase() === user?.email.toLowerCase())
    if (who === 'people') list = list.filter((t) => t.assignee_type === 'member')
    if (who === 'agents') list = list.filter((t) => t.assignee_type === 'agent')
    if (overdueOnly) list = list.filter(isOverdue)
    return [...list].sort((a, b) => (a.due_date ?? '9999').localeCompare(b.due_date ?? '9999'))
  }, [data, statusFilter, who, overdueOnly, user])

  const setStatus = async (t: WorkTask, status: TaskStatus) => {
    setActionError(null)
    try {
      await tasksDb.update(t.id, { status, completed_at: status === 'done' ? new Date().toISOString() : null })
      if (status === 'done') await api.activity.log(user?.fullName ?? 'Team', `Completed task "${t.title}"`)
      await reload()
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not update the task.')
    }
  }

  const remove = async (t: WorkTask) => {
    if (!window.confirm(`Move task "${t.title}" to Trash?`)) return
    await tasksDb.remove(t.id)
    await reload()
  }

  /** Send an agent task to the agent. Its suggestion lands in Approvals; the task moves to "In review". */
  const run = async (t: WorkTask) => {
    if (!t.assignee) return
    setRunning(t.id)
    setActionError(null)
    try {
      const a = getAgent(t.assignee)
      const suggestion = await runAgent(
        t.assignee,
        t.client_id,
        `${t.title}${t.description ? `\n\n${t.description}` : ''}`,
        a ? { roleTitle: a.roleTitle, description: a.description } : undefined,
        t.project_id,
      )
      await tasksDb.update(t.id, { status: 'review', agent_task_id: suggestion.id })
      await api.activity.log(user?.fullName ?? 'Team', `Ran ${nameOf(t.assignee)} on task "${t.title}"`)
      navigate('/approvals')
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'The agent could not run.')
    } finally {
      setRunning(null)
    }
  }

  const Card = ({ t }: { t: WorkTask }) => (
    <div className={`rounded-lg border p-3 ${isOverdue(t) ? 'border-red-200' : 'border-slate-200'} bg-white`}>
      <div className="flex items-start justify-between gap-2">
        <p className="text-sm font-medium">{t.title}</p>
        <span className={`badge shrink-0 ${PRIORITY_STYLE[t.priority]}`}>{t.priority}</span>
      </div>
      {!clientId && <p className="mt-0.5 text-xs text-slate-500">{clientName(t.client_id)}</p>}
      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
        <span className="inline-flex items-center gap-1">
          {t.assignee_type === 'agent' ? <Bot className="h-3.5 w-3.5 text-indigo-600" /> : <User className="h-3.5 w-3.5" />}
          {assigneeName(t)}
        </span>
        {t.due_date && (
          <span className={`inline-flex items-center gap-1 ${isOverdue(t) ? 'font-medium text-red-700' : ''}`}>
            <CalendarClock className="h-3.5 w-3.5" /> {t.due_date === today() ? 'Today' : t.due_date}{isOverdue(t) && ' · overdue'}
          </span>
        )}
        {t.service && <span>{SERVICE_LABELS[t.service as ServiceType] ?? t.service}</span>}
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-1.5">
        <select aria-label="Status" className={`badge cursor-pointer border-0 ${STATUS_STYLE[t.status]}`} value={t.status} onChange={(e) => setStatus(t, e.target.value as TaskStatus)}>
          {STATUS_ORDER.map((s) => <option key={s} value={s}>{STATUS_LABELS[s]}</option>)}
        </select>
        {t.assignee_type === 'agent' && t.status !== 'done' && (
          <button className="badge cursor-pointer bg-indigo-50 text-indigo-700 hover:bg-indigo-100" onClick={() => run(t)} disabled={running === t.id}>
            <Send className="mr-1 h-3 w-3" /> {running === t.id ? 'Running…' : t.agent_task_id ? 'Run again' : 'Run agent'}
          </button>
        )}
        <span className="flex-1" />
        <button className="p-1 text-slate-400 hover:text-indigo-600" aria-label={`Edit ${t.title}`} onClick={() => setEditing(t)}><Pencil className="h-3.5 w-3.5" /></button>
        <button className="p-1 text-slate-400 hover:text-red-600" aria-label={`Delete ${t.title}`} onClick={() => remove(t)}><Trash2 className="h-3.5 w-3.5" /></button>
      </div>
    </div>
  )

  return (
    <section>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <select className="input w-auto" aria-label="Status filter" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}>
          <option value="open">Open tasks</option>
          <option value="all">All tasks</option>
          {STATUS_ORDER.map((s) => <option key={s} value={s}>{STATUS_LABELS[s]}</option>)}
        </select>
        <select className="input w-auto" aria-label="Assignee filter" value={who} onChange={(e) => setWho(e.target.value as typeof who)}>
          <option value="all">Everyone</option>
          <option value="mine">My tasks</option>
          <option value="people">People</option>
          <option value="agents">AI agents</option>
        </select>
        <label className="flex items-center gap-2 text-sm text-slate-600">
          <input type="checkbox" className="h-4 w-4 accent-indigo-600" checked={overdueOnly} onChange={(e) => setOverdueOnly(e.target.checked)} /> Overdue only
        </label>
        <span className="flex-1" />
        <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5">
          <button className={view === 'list' ? 'tab-active' : 'tab'} onClick={() => setView('list')} aria-label="List view"><List className="h-4 w-4" /></button>
          <button className={view === 'board' ? 'tab-active' : 'tab'} onClick={() => setView('board')} aria-label="Board view"><LayoutGrid className="h-4 w-4" /></button>
        </div>
        {editing !== 'new' && <button className="btn-primary" onClick={() => setEditing('new')}><Plus className="h-4 w-4" /> New task</button>}
      </div>

      {editing && data && (
        <TaskForm
          initial={editing === 'new' ? null : editing}
          clientId={clientId}
          clients={data.clients}
          projects={data.projects}
          members={data.members}
          agents={agents}
          onCancel={() => setEditing(null)}
          onSaved={async () => { setEditing(null); await reload() }}
        />
      )}

      <ErrorNote message={error ?? actionError} />
      {loading && <Spinner />}

      {data && tasks.length === 0 && !editing && <EmptyState title="No tasks here" text="Create a task and assign it to a team member or an AI agent." />}

      {data && tasks.length > 0 && view === 'list' && (
        <div className="space-y-2">{tasks.map((t) => <Card key={t.id} t={t} />)}</div>
      )}

      {data && tasks.length > 0 && view === 'board' && (
        <div className="grid gap-3 md:grid-cols-3 xl:grid-cols-5">
          {STATUS_ORDER.map((s) => {
            const col = tasks.filter((t) => t.status === s)
            return (
              <div key={s} className="rounded-xl bg-slate-100/60 p-2">
                <p className="mb-2 px-1 text-xs font-semibold uppercase tracking-wide text-slate-500">{STATUS_LABELS[s]} · {col.length}</p>
                <div className="space-y-2">{col.map((t) => <Card key={t.id} t={t} />)}</div>
              </div>
            )
          })}
        </div>
      )}
    </section>
  )
}

function TaskForm({ initial, clientId, clients, projects, members, agents, onCancel, onSaved }: {
  initial: WorkTask | null
  clientId?: string
  clients: { id: string; name: string }[]
  projects: { id: string; name: string; client_id: string; agent_ids: string[]; services: string[] }[]
  members: { email: string; full_name: string; is_active: boolean }[]
  agents: { id: string; displayName: string; roleTitle: string }[]
  onCancel: () => void
  onSaved: () => void
}) {
  const { user } = useAuth()
  const { nameOf } = useAgents()
  const [title, setTitle] = useState(initial?.title ?? '')
  const [description, setDescription] = useState(initial?.description ?? '')
  const [client, setClient] = useState(initial?.client_id ?? clientId ?? '')
  const [project, setProject] = useState(initial?.project_id ?? '')
  const [service, setService] = useState(initial?.service ?? '')
  const [priority, setPriority] = useState<TaskPriority>(initial?.priority ?? 'medium')
  const [due, setDue] = useState(initial?.due_date ?? '')
  const [type, setType] = useState<'member' | 'agent'>(initial?.assignee_type ?? 'member')
  const [assignee, setAssignee] = useState(initial?.assignee ?? (initial ? '' : user?.email ?? ''))
  const [estimate, setEstimate] = useState(initial?.estimate_hours != null ? String(initial.estimate_hours) : '')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const clientProjects = projects.filter((p) => p.client_id === client)
  const proj = clientProjects.find((p) => p.id === project)
  // Agents on the chosen project come first.
  const agentChoices = proj ? [...agents.filter((a) => proj.agent_ids.includes(a.id)), ...agents.filter((a) => !proj.agent_ids.includes(a.id))] : agents

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!title.trim()) return setError('Enter a task title.')
    if (estimate && Number.isNaN(Number(estimate))) return setError('Estimate must be a number of hours.')
    setBusy(true)
    try {
      const values = {
        title: title.trim(),
        description: description.trim(),
        client_id: client || null,
        project_id: project || null,
        service: service || null,
        priority,
        due_date: due || null,
        assignee_type: type,
        assignee: assignee || null,
        estimate_hours: estimate ? Number(estimate) : null,
      }
      if (initial) await tasksDb.update(initial.id, values)
      else {
        await tasksDb.create({ ...values, status: 'todo', created_by: user?.email ?? null })
        await api.activity.log(user?.fullName ?? 'Team', `Created task "${values.title}" for ${type === 'agent' ? nameOf(assignee) : assignee || 'nobody'}`)
      }
      onSaved()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save the task.')
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className="card mb-4 grid gap-3 p-5 sm:grid-cols-2" noValidate>
      <div className="sm:col-span-2">
        <label className="label" htmlFor="t-title">Task *</label>
        <input id="t-title" className="input" value={title} onChange={(e) => { setTitle(e.target.value); setError(null) }} placeholder="e.g. Fix noindex on service pages" />
      </div>
      <div className="sm:col-span-2">
        <label className="label" htmlFor="t-desc">Details</label>
        <textarea id="t-desc" rows={2} className="input" value={description} onChange={(e) => setDescription(e.target.value)} />
      </div>
      {!clientId && (
        <div>
          <label className="label" htmlFor="t-client">Client</label>
          <select id="t-client" className="input" value={client} onChange={(e) => { setClient(e.target.value); setProject('') }}>
            <option value="">Agency (no client)</option>
            {clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </div>
      )}
      <div>
        <label className="label" htmlFor="t-project">Project</label>
        <select id="t-project" className="input" value={project} onChange={(e) => setProject(e.target.value)} disabled={!client}>
          <option value="">{client ? 'No specific project' : 'Choose a client first'}</option>
          {clientProjects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
      </div>
      <div>
        <label className="label" htmlFor="t-service">Service</label>
        <select id="t-service" className="input" value={service} onChange={(e) => setService(e.target.value)}>
          <option value="">General</option>
          {(Object.keys(SERVICE_LABELS) as ServiceType[]).map((s) => <option key={s} value={s}>{SERVICE_LABELS[s]}</option>)}
        </select>
      </div>
      <div>
        <label className="label" htmlFor="t-priority">Priority</label>
        <select id="t-priority" className="input" value={priority} onChange={(e) => setPriority(e.target.value as TaskPriority)}>
          <option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option><option value="urgent">Urgent</option>
        </select>
      </div>
      <div>
        <label className="label" htmlFor="t-due">Due date</label>
        <input id="t-due" type="date" className="input" value={due} onChange={(e) => setDue(e.target.value)} />
      </div>
      <fieldset className="sm:col-span-2">
        <legend className="label">Assign to</legend>
        <div className="flex flex-wrap gap-2">
          {(['member', 'agent'] as const).map((k) => (
            <label key={k} className={`flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-sm ${type === k ? 'border-indigo-300 bg-indigo-50/60' : 'border-slate-200'}`}>
              <input type="radio" name="assignee-type" className="accent-indigo-600" checked={type === k} onChange={() => { setType(k); setAssignee('') }} />
              {k === 'member' ? <><User className="h-4 w-4" /> Team member</> : <><Bot className="h-4 w-4" /> AI agent</>}
            </label>
          ))}
          <select className="input min-w-[14rem] flex-1" aria-label="Assignee" value={assignee} onChange={(e) => setAssignee(e.target.value)}>
            <option value="">Unassigned</option>
            {type === 'member'
              ? members.filter((m) => m.is_active !== false).map((m) => <option key={m.email} value={m.email}>{m.full_name || m.email}</option>)
              : agentChoices.map((a) => <option key={a.id} value={a.id}>{nameOf(a.id)}{proj?.agent_ids.includes(a.id) ? ' (on this project)' : ''}</option>)}
          </select>
        </div>
      </fieldset>
      <div>
        <label className="label" htmlFor="t-est">Estimate (hours)</label>
        <input id="t-est" className="input" inputMode="decimal" value={estimate} onChange={(e) => setEstimate(e.target.value)} />
      </div>
      <div className="sm:col-span-2"><ErrorNote message={error} /></div>
      <div className="flex gap-2 sm:col-span-2">
        <button className="btn-primary" disabled={busy}>{busy ? 'Saving…' : initial ? 'Save task' : 'Create task'}</button>
        <button type="button" className="btn-secondary" onClick={onCancel}>Cancel</button>
      </div>
    </form>
  )
}
