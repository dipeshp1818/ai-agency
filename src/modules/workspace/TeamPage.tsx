import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { Bot, Pencil, UserPlus } from 'lucide-react'
import { attendanceDb, clientMembersDb, tasksDb, team, timeDb, type TeamMember } from '../../lib/collections'
import { api } from '../../lib/data'
import { useAsync } from '../../lib/useAsync'
import { useAuth } from '../../lib/auth'
import { useAgents } from '../../lib/agents'
import { isOverdue, today } from '../../lib/insights'
import { initials } from '../../lib/format'
import { formatMinutes } from '../../components/TimeEntryForm'
import { ErrorNote, PageHeader, Spinner } from '../../components/ui'

const ROLE_STYLE = { admin: 'bg-indigo-50 text-indigo-700', manager: 'bg-sky-50 text-sky-700', member: 'bg-slate-100 text-slate-700' }
const ATT_STYLE: Record<string, string> = { present: 'bg-emerald-50 text-emerald-700', wfh: 'bg-sky-50 text-sky-700', half_day: 'bg-amber-50 text-amber-700', leave: 'bg-slate-100 text-slate-600', holiday: 'bg-slate-100 text-slate-600' }

export default function TeamPage() {
  const { user } = useAuth()
  const { agents, nameOf } = useAgents()
  const monthStart = today().slice(0, 8) + '01'
  const { data, loading, error, reload } = useAsync(async () => {
    const [members, tasks, time, att, clientMembers, clients] = await Promise.all([
      team.list(),
      tasksDb.list(),
      timeDb.list().catch(() => []),
      attendanceDb.list({ date: today() }).catch(() => []),
      clientMembersDb.list().catch(() => []),
      api.clients.list(),
    ])
    return { members, tasks, time, att, clientMembers, clients }
  })
  const [adding, setAdding] = useState(false)
  const [editing, setEditing] = useState<TeamMember | null>(null)
  const isAdmin = data?.members.find((m) => m.email.toLowerCase() === user?.email.toLowerCase())?.role === 'admin'

  const agentLoad = agents
    .map((a) => ({ a, open: data?.tasks.filter((t) => t.assignee_type === 'agent' && t.assignee === a.id && t.status !== 'done').length ?? 0, done: data?.tasks.filter((t) => t.assignee_type === 'agent' && t.assignee === a.id && t.status === 'done').length ?? 0 }))
    .filter((x) => x.open + x.done > 0)
    .sort((x, y) => y.open - x.open)

  return (
    <>
      <PageHeader
        title="Team"
        subtitle="People and AI agents working together."
        actions={isAdmin && !adding ? <button className="btn-primary" onClick={() => setAdding(true)}><UserPlus className="h-4 w-4" /> Add team member</button> : undefined}
      />
      {adding && <MemberForm onCancel={() => setAdding(false)} onSaved={async () => { setAdding(false); await reload() }} />}
      {editing && <MemberForm initial={editing} onCancel={() => setEditing(null)} onSaved={async () => { setEditing(null); await reload() }} />}
      {loading && <Spinner />}
      <ErrorNote message={error} />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {data?.members.map((m) => {
          const mine = data.tasks.filter((t) => t.assignee_type === 'member' && t.assignee?.toLowerCase() === m.email.toLowerCase())
          const open = mine.filter((t) => t.status !== 'done')
          const minutes = data.time.filter((e) => e.member_email.toLowerCase() === m.email.toLowerCase() && e.date >= monthStart).reduce((s, e) => s + e.minutes, 0)
          const clients = data.clientMembers.filter((c) => c.member_email.toLowerCase() === m.email.toLowerCase()).map((c) => data.clients.find((x) => x.id === c.client_id)?.name).filter(Boolean)
          const att = data.att.find((a) => a.member_email.toLowerCase() === m.email.toLowerCase())
          return (
            <article key={m.email} className={`card p-5 ${m.is_active === false ? 'opacity-60' : ''}`}>
              <div className="flex items-start gap-3">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-indigo-50 text-sm font-semibold text-indigo-700">{initials(m.full_name || m.email)}</span>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">{m.full_name || m.email}</p>
                  <p className="truncate text-xs text-slate-500">{m.job_title || 'No title'}{m.department ? ` · ${m.department}` : ''}</p>
                  <p className="truncate text-xs text-slate-500">{m.email}</p>
                </div>
                <span className={`badge ${ROLE_STYLE[m.role] ?? ROLE_STYLE.member}`}>{m.role}</span>
              </div>
              <div className="mt-4 grid grid-cols-3 gap-2 text-center">
                <div className="rounded-lg bg-slate-50 p-2"><p className="text-lg font-semibold">{open.length}</p><p className="text-[11px] text-slate-500">open tasks</p></div>
                <div className="rounded-lg bg-slate-50 p-2"><p className={`text-lg font-semibold ${open.some(isOverdue) ? 'text-red-700' : ''}`}>{open.filter(isOverdue).length}</p><p className="text-[11px] text-slate-500">overdue</p></div>
                <div className="rounded-lg bg-slate-50 p-2"><p className="text-lg font-semibold">{formatMinutes(minutes)}</p><p className="text-[11px] text-slate-500">this month</p></div>
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                <span>Today:</span>
                {att ? <span className={`badge ${ATT_STYLE[att.status]}`}>{att.status.replace('_', ' ')}</span> : <span className="badge bg-slate-100 text-slate-500">not checked in</span>}
                {m.is_active === false && <span className="badge bg-red-50 text-red-700">inactive</span>}
              </div>
              {clients.length > 0 && <p className="mt-2 truncate text-xs text-slate-500">Clients: {clients.join(', ')}</p>}
              {isAdmin && <button className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:underline" onClick={() => setEditing(m)}><Pencil className="h-3.5 w-3.5" /> Edit</button>}
            </article>
          )
        })}
      </div>

      <section className="card mt-8">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <h2 className="flex items-center gap-2 font-semibold"><Bot className="h-5 w-5 text-indigo-600" /> AI agents at work</h2>
          <Link to="/agents" className="text-sm font-medium text-indigo-600 hover:underline">All {agents.length} agents</Link>
        </div>
        {agentLoad.length === 0 ? <p className="px-5 py-6 text-sm text-slate-500">No tasks assigned to agents yet. Create a task and choose "AI agent".</p> : (
          <ul className="divide-y divide-slate-100">
            {agentLoad.map(({ a, open, done }) => (
              <li key={a.id} className="flex items-center justify-between px-5 py-3 text-sm">
                <span className="font-medium">{nameOf(a.id)}</span>
                <span className="text-slate-500">{open} open · {done} done</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  )
}

function MemberForm({ initial, onCancel, onSaved }: { initial?: TeamMember; onCancel: () => void; onSaved: () => void }) {
  const [email, setEmail] = useState(initial?.email ?? '')
  const [name, setName] = useState(initial?.full_name ?? '')
  const [role, setRole] = useState<TeamMember['role']>(initial?.role ?? 'member')
  const [title, setTitle] = useState(initial?.job_title ?? '')
  const [dept, setDept] = useState(initial?.department ?? '')
  const [active, setActive] = useState(initial?.is_active !== false)
  const [error, setError] = useState<string | null>(null)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!initial && !/^\S+@\S+\.\S+$/.test(email.trim())) return setError('Enter a valid email address.')
    if (!name.trim()) return setError('Enter the full name.')
    try {
      if (initial) await team.update(initial.email, { full_name: name.trim(), role, job_title: title.trim(), department: dept.trim(), is_active: active })
      else await team.add({ email, full_name: name.trim(), role, job_title: title.trim(), department: dept.trim() })
      onSaved()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save.')
    }
  }

  return (
    <form onSubmit={submit} className="card mb-6 grid gap-3 p-5 sm:grid-cols-3" noValidate>
      <h2 className="font-semibold sm:col-span-3">{initial ? `Edit ${initial.full_name || initial.email}` : 'Add a team member'}</h2>
      {!initial && <div><label className="label" htmlFor="m-email">Email *</label><input id="m-email" className="input" value={email} onChange={(e) => { setEmail(e.target.value); setError(null) }} /></div>}
      <div><label className="label" htmlFor="m-name">Full name *</label><input id="m-name" className="input" value={name} onChange={(e) => { setName(e.target.value); setError(null) }} /></div>
      <div><label className="label" htmlFor="m-role">Access</label>
        <select id="m-role" className="input" value={role} onChange={(e) => setRole(e.target.value as TeamMember['role'])}>
          <option value="member">Member</option><option value="manager">Manager</option><option value="admin">Admin (can delete & manage team)</option>
        </select></div>
      <div><label className="label" htmlFor="m-title">Job title</label><input id="m-title" className="input" placeholder="e.g. SEO executive" value={title} onChange={(e) => setTitle(e.target.value)} /></div>
      <div><label className="label" htmlFor="m-dept">Department</label><input id="m-dept" className="input" placeholder="e.g. SEO" value={dept} onChange={(e) => setDept(e.target.value)} /></div>
      {initial && <label className="flex items-center gap-2 self-end pb-2 text-sm"><input type="checkbox" className="h-4 w-4 accent-indigo-600" checked={active} onChange={(e) => setActive(e.target.checked)} /> Active</label>}
      <div className="sm:col-span-3"><ErrorNote message={error} /></div>
      {!initial && <p className="text-xs text-slate-500 sm:col-span-3">After adding, ask them to open the site and click "Create an account" with this email.</p>}
      <div className="flex gap-2 sm:col-span-3"><button className="btn-primary">{initial ? 'Save' : 'Add member'}</button><button type="button" className="btn-secondary" onClick={onCancel}>Cancel</button></div>
    </form>
  )
}
