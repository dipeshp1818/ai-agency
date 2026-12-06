import { useState, type FormEvent } from 'react'
import { api } from '../lib/data'
import { tasksDb, team, timeDb } from '../lib/collections'
import { useAsync } from '../lib/useAsync'
import { useAuth } from '../lib/auth'
import { today } from '../lib/insights'
import { ErrorNote } from './ui'

/** Log time on a client / project / task. Members log their own time; admins can log for anyone. */
export default function TimeEntryForm({ clientId, onSaved, onCancel }: { clientId?: string; onSaved: () => void; onCancel: () => void }) {
  const { user } = useAuth()
  const { data } = useAsync(async () => {
    const [clients, projects, tasks, members] = await Promise.all([api.clients.list(), api.projects.list(), tasksDb.list(), team.list().catch(() => [])])
    return { clients, projects, tasks, members }
  })
  const me = data?.members.find((m) => m.email.toLowerCase() === user?.email.toLowerCase())
  const isAdmin = me?.role === 'admin'

  const [member, setMember] = useState(user?.email ?? '')
  const [date, setDate] = useState(today())
  const [client, setClient] = useState(clientId ?? '')
  const [project, setProject] = useState('')
  const [task, setTask] = useState('')
  const [hours, setHours] = useState('1')
  const [minutes, setMinutes] = useState('0')
  const [note, setNote] = useState('')
  const [billable, setBillable] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const total = Math.round(Number(hours || 0) * 60 + Number(minutes || 0))
    if (Number.isNaN(total) || total <= 0) return setError('Enter the time spent (more than 0).')
    if (total > 1440) return setError('One entry cannot be more than 24 hours.')
    if (!date) return setError('Choose a date.')
    setBusy(true)
    try {
      await timeDb.create({
        member_email: (isAdmin ? member : user?.email) ?? '',
        date,
        client_id: client || null,
        project_id: project || null,
        task_id: task || null,
        minutes: total,
        note: note.trim(),
        billable,
      })
      onSaved()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save the time entry.')
      setBusy(false)
    }
  }

  const projects = data?.projects.filter((p) => p.client_id === client) ?? []
  const tasks = data?.tasks.filter((t) => t.client_id === client && t.status !== 'done') ?? []

  return (
    <form onSubmit={submit} className="card mb-4 grid gap-3 p-5 sm:grid-cols-3" noValidate>
      {isAdmin && (
        <div>
          <label className="label" htmlFor="te-member">Team member</label>
          <select id="te-member" className="input" value={member} onChange={(e) => setMember(e.target.value)}>
            {data?.members.map((m) => <option key={m.email} value={m.email}>{m.full_name || m.email}</option>)}
          </select>
        </div>
      )}
      <div>
        <label className="label" htmlFor="te-date">Date</label>
        <input id="te-date" type="date" className="input" value={date} max={today()} onChange={(e) => setDate(e.target.value)} />
      </div>
      {!clientId && (
        <div>
          <label className="label" htmlFor="te-client">Client</label>
          <select id="te-client" className="input" value={client} onChange={(e) => { setClient(e.target.value); setProject(''); setTask('') }}>
            <option value="">Internal / agency</option>
            {data?.clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </div>
      )}
      <div>
        <label className="label" htmlFor="te-project">Project</label>
        <select id="te-project" className="input" value={project} onChange={(e) => setProject(e.target.value)} disabled={!client}>
          <option value="">—</option>
          {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
      </div>
      <div>
        <label className="label" htmlFor="te-task">Task</label>
        <select id="te-task" className="input" value={task} onChange={(e) => setTask(e.target.value)} disabled={!client}>
          <option value="">—</option>
          {tasks.map((t) => <option key={t.id} value={t.id}>{t.title}</option>)}
        </select>
      </div>
      <div className="flex gap-2">
        <div className="flex-1">
          <label className="label" htmlFor="te-h">Hours</label>
          <input id="te-h" className="input" inputMode="numeric" value={hours} onChange={(e) => { setHours(e.target.value); setError(null) }} />
        </div>
        <div className="flex-1">
          <label className="label" htmlFor="te-m">Minutes</label>
          <select id="te-m" className="input" value={minutes} onChange={(e) => setMinutes(e.target.value)}>
            {[0, 15, 30, 45].map((m) => <option key={m} value={m}>{m}</option>)}
          </select>
        </div>
      </div>
      <div className="sm:col-span-2">
        <label className="label" htmlFor="te-note">What did you work on?</label>
        <input id="te-note" className="input" value={note} onChange={(e) => setNote(e.target.value)} />
      </div>
      <label className="flex items-center gap-2 self-end pb-2 text-sm">
        <input type="checkbox" className="h-4 w-4 accent-indigo-600" checked={billable} onChange={(e) => setBillable(e.target.checked)} /> Billable
      </label>
      <div className="sm:col-span-3"><ErrorNote message={error} /></div>
      <div className="flex gap-2 sm:col-span-3">
        <button className="btn-primary" disabled={busy}>{busy ? 'Saving…' : 'Log time'}</button>
        <button type="button" className="btn-secondary" onClick={onCancel}>Cancel</button>
      </div>
    </form>
  )
}

export const formatMinutes = (m: number) => {
  const h = Math.floor(m / 60)
  const r = m % 60
  return h ? `${h}h${r ? ` ${r}m` : ''}` : `${r}m`
}
