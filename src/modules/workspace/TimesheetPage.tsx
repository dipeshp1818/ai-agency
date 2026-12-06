import { useMemo, useState } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import { team, timeDb } from '../../lib/collections'
import { api } from '../../lib/data'
import { useAsync } from '../../lib/useAsync'
import { useAuth } from '../../lib/auth'
import { localDate, today } from '../../lib/insights'
import TimeEntryForm, { formatMinutes } from '../../components/TimeEntryForm'
import { ErrorNote, PageHeader, Spinner } from '../../components/ui'

function periodStart(p: 'week' | 'month') {
  const d = new Date()
  if (p === 'month') return today().slice(0, 8) + '01'
  const day = (d.getDay() + 6) % 7 // Monday = 0
  d.setDate(d.getDate() - day)
  return localDate(d)
}

export default function TimesheetPage() {
  const { user } = useAuth()
  const [period, setPeriod] = useState<'week' | 'month'>('week')
  const [adding, setAdding] = useState(false)
  const [actionError, setActionError] = useState<string | null>(null)
  const { data, loading, error, reload } = useAsync(async () => {
    const [entries, members, clients] = await Promise.all([timeDb.list(undefined, { orderBy: 'date' }), team.list(), api.clients.list()])
    return { entries, members, clients }
  })

  const from = periodStart(period)
  const entries = useMemo(() => (data?.entries ?? []).filter((e) => e.date >= from), [data, from])
  const mine = entries.filter((e) => e.member_email.toLowerCase() === user?.email.toLowerCase())
  const name = (email: string) => data?.members.find((m) => m.email.toLowerCase() === email.toLowerCase())?.full_name || email
  const clientName = (id: string | null) => data?.clients.find((c) => c.id === id)?.name ?? 'Internal'
  const sum = (list: typeof entries) => list.reduce((s, e) => s + e.minutes, 0)
  const group = (key: (e: (typeof entries)[number]) => string) =>
    Object.entries(entries.reduce<Record<string, typeof entries>>((acc, e) => ({ ...acc, [key(e)]: [...(acc[key(e)] ?? []), e] }), {})).sort((a, b) => sum(b[1]) - sum(a[1]))

  const remove = async (id: string) => {
    if (!window.confirm('Move this time entry to Trash?')) return
    try {
      await timeDb.remove(id)
      await reload()
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not delete.')
    }
  }

  return (
    <>
      <PageHeader
        title="Timesheet"
        subtitle="Time spent by people on clients, projects and tasks."
        actions={
          <>
            <select className="input w-auto" aria-label="Period" value={period} onChange={(e) => setPeriod(e.target.value as 'week' | 'month')}>
              <option value="week">This week</option><option value="month">This month</option>
            </select>
            {!adding && <button className="btn-primary" onClick={() => setAdding(true)}><Plus className="h-4 w-4" /> Log time</button>}
          </>
        }
      />
      {adding && <TimeEntryForm onCancel={() => setAdding(false)} onSaved={async () => { setAdding(false); await reload() }} />}
      {loading && <Spinner />}
      <ErrorNote message={error ?? actionError} />

      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <div className="card p-4"><p className="text-xs text-slate-500">My time</p><p className="mt-1 text-2xl font-semibold">{formatMinutes(sum(mine))}</p></div>
        <div className="card p-4"><p className="text-xs text-slate-500">Team total</p><p className="mt-1 text-2xl font-semibold">{formatMinutes(sum(entries))}</p></div>
        <div className="card p-4"><p className="text-xs text-slate-500">Billable</p><p className="mt-1 text-2xl font-semibold">{entries.length ? Math.round((sum(entries.filter((e) => e.billable)) / Math.max(1, sum(entries))) * 100) : 0}%</p></div>
      </div>

      <div className="mb-6 grid gap-6 lg:grid-cols-2">
        <section className="card">
          <h2 className="border-b border-slate-100 px-5 py-4 font-semibold">By person</h2>
          <ul className="divide-y divide-slate-100">{group((e) => e.member_email).map(([k, list]) => <li key={k} className="flex justify-between px-5 py-3 text-sm"><span>{name(k)}</span><span className="font-medium">{formatMinutes(sum(list))}</span></li>)}</ul>
          {entries.length === 0 && <p className="px-5 py-6 text-sm text-slate-500">No time logged in this period.</p>}
        </section>
        <section className="card">
          <h2 className="border-b border-slate-100 px-5 py-4 font-semibold">By client</h2>
          <ul className="divide-y divide-slate-100">{group((e) => e.client_id ?? '').map(([k, list]) => <li key={k} className="flex justify-between px-5 py-3 text-sm"><span>{clientName(k || null)}</span><span className="font-medium">{formatMinutes(sum(list))}</span></li>)}</ul>
          {entries.length === 0 && <p className="px-5 py-6 text-sm text-slate-500">No time logged in this period.</p>}
        </section>
      </div>

      <section className="card">
        <h2 className="border-b border-slate-100 px-5 py-4 font-semibold">My entries</h2>
        {mine.length === 0 ? <p className="px-5 py-6 text-sm text-slate-500">You haven't logged time in this period.</p> : (
          <ul className="divide-y divide-slate-100">
            {mine.map((e) => (
              <li key={e.id} className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 text-sm">
                <span>{e.date} · <span className="font-medium">{clientName(e.client_id)}</span>{e.note && ` · ${e.note}`}</span>
                <span className="flex items-center gap-3">{!e.billable && <span className="badge bg-slate-100 text-slate-600">non-billable</span>}<span className="font-medium">{formatMinutes(e.minutes)}</span>
                  <button className="p-1 text-slate-400 hover:text-red-600" aria-label="Delete entry" onClick={() => remove(e.id)}><Trash2 className="h-4 w-4" /></button></span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  )
}
