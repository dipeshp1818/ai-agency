import { useState } from 'react'
import { LogIn, LogOut } from 'lucide-react'
import { attendanceDb, team, type Attendance } from '../../lib/collections'
import { useAsync } from '../../lib/useAsync'
import { useAuth } from '../../lib/auth'
import { today } from '../../lib/insights'
import { ErrorNote, PageHeader, Spinner } from '../../components/ui'

const STATUS: Record<Attendance['status'], { label: string; style: string }> = {
  present: { label: 'Present (office)', style: 'bg-emerald-50 text-emerald-700' },
  wfh: { label: 'Working from home', style: 'bg-sky-50 text-sky-700' },
  half_day: { label: 'Half day', style: 'bg-amber-50 text-amber-700' },
  leave: { label: 'On leave', style: 'bg-slate-100 text-slate-600' },
  holiday: { label: 'Holiday', style: 'bg-slate-100 text-slate-600' },
}
const time = (iso: string | null) => (iso ? new Date(iso).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }) : '–')
const hoursBetween = (a: string | null, b: string | null) => (a && b ? Math.max(0, (new Date(b).getTime() - new Date(a).getTime()) / 3600000) : null)

export default function AttendancePage() {
  const { user } = useAuth()
  const monthStart = today().slice(0, 8) + '01'
  const { data, loading, error, reload } = useAsync(async () => {
    const [members, rows] = await Promise.all([team.list(), attendanceDb.list(undefined, { orderBy: 'date' })])
    return { members, rows }
  })
  const [status, setStatus] = useState<Attendance['status']>('present')
  const [note, setNote] = useState('')
  const [actionError, setActionError] = useState<string | null>(null)

  const email = (user?.email ?? '').toLowerCase()
  const mine = data?.rows.find((r) => r.member_email.toLowerCase() === email && r.date === today())

  const checkIn = async () => {
    setActionError(null)
    try {
      const values = { status, note: note.trim(), check_in: ['leave', 'holiday'].includes(status) ? null : new Date().toISOString() }
      if (mine) await attendanceDb.update(mine.id, values)
      else await attendanceDb.create({ member_email: user?.email ?? '', date: today(), ...values })
      await reload()
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not check in.')
    }
  }
  const checkOut = async () => {
    if (!mine) return
    try {
      await attendanceDb.update(mine.id, { check_out: new Date().toISOString() })
      await reload()
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not check out.')
    }
  }

  const todayRows = data?.rows.filter((r) => r.date === today()) ?? []
  const monthRows = data?.rows.filter((r) => r.date >= monthStart) ?? []

  return (
    <>
      <PageHeader title="Attendance" subtitle={`Today, ${new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })}`} />
      {loading && <Spinner />}
      <ErrorNote message={error ?? actionError} />

      <section className="card mb-6 p-5">
        <h2 className="font-semibold">My day</h2>
        {mine ? (
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <span className={`badge ${STATUS[mine.status].style}`}>{STATUS[mine.status].label}</span>
            <span className="text-sm text-slate-600">In: {time(mine.check_in)} · Out: {time(mine.check_out)}</span>
            {mine.check_in && !mine.check_out && <button className="btn-primary" onClick={checkOut}><LogOut className="h-4 w-4" /> Check out</button>}
            {mine.check_out && <span className="text-sm text-emerald-700">Done for today · {hoursBetween(mine.check_in, mine.check_out)?.toFixed(1)}h</span>}
          </div>
        ) : (
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <select className="input w-auto" aria-label="Today's status" value={status} onChange={(e) => setStatus(e.target.value as Attendance['status'])}>
              {(Object.keys(STATUS) as Attendance['status'][]).map((s) => <option key={s} value={s}>{STATUS[s].label}</option>)}
            </select>
            <input className="input max-w-xs" aria-label="Note" placeholder="Note (optional)" value={note} onChange={(e) => setNote(e.target.value)} />
            <button className="btn-primary" onClick={checkIn}><LogIn className="h-4 w-4" /> {['leave', 'holiday'].includes(status) ? 'Save' : 'Check in'}</button>
          </div>
        )}
      </section>

      <section className="card mb-6">
        <h2 className="border-b border-slate-100 px-5 py-4 font-semibold">Team today</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="text-xs uppercase tracking-wide text-slate-500"><tr><th className="px-5 py-2.5 font-medium">Person</th><th className="px-5 py-2.5 font-medium">Status</th><th className="px-5 py-2.5 font-medium">In</th><th className="px-5 py-2.5 font-medium">Out</th><th className="px-5 py-2.5 font-medium">Hours</th></tr></thead>
            <tbody className="divide-y divide-slate-100">
              {data?.members.filter((m) => m.is_active !== false).map((m) => {
                const r = todayRows.find((x) => x.member_email.toLowerCase() === m.email.toLowerCase())
                return (
                  <tr key={m.email}>
                    <td className="px-5 py-3 font-medium">{m.full_name || m.email}</td>
                    <td className="px-5 py-3">{r ? <span className={`badge ${STATUS[r.status].style}`}>{STATUS[r.status].label}</span> : <span className="badge bg-red-50 text-red-700">Not checked in</span>}</td>
                    <td className="px-5 py-3">{time(r?.check_in ?? null)}</td>
                    <td className="px-5 py-3">{time(r?.check_out ?? null)}</td>
                    <td className="px-5 py-3">{hoursBetween(r?.check_in ?? null, r?.check_out ?? null)?.toFixed(1) ?? '–'}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </section>

      <section className="card">
        <h2 className="border-b border-slate-100 px-5 py-4 font-semibold">This month</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="text-xs uppercase tracking-wide text-slate-500"><tr><th className="px-5 py-2.5 font-medium">Person</th><th className="px-5 py-2.5 font-medium">Office</th><th className="px-5 py-2.5 font-medium">WFH</th><th className="px-5 py-2.5 font-medium">Half days</th><th className="px-5 py-2.5 font-medium">Leave</th><th className="px-5 py-2.5 font-medium">Avg hours</th></tr></thead>
            <tbody className="divide-y divide-slate-100">
              {data?.members.map((m) => {
                const rows = monthRows.filter((r) => r.member_email.toLowerCase() === m.email.toLowerCase())
                const count = (s: Attendance['status']) => rows.filter((r) => r.status === s).length
                const hrs = rows.map((r) => hoursBetween(r.check_in, r.check_out)).filter((h): h is number => h != null)
                return (
                  <tr key={m.email}>
                    <td className="px-5 py-3 font-medium">{m.full_name || m.email}</td>
                    <td className="px-5 py-3">{count('present')}</td>
                    <td className="px-5 py-3">{count('wfh')}</td>
                    <td className="px-5 py-3">{count('half_day')}</td>
                    <td className="px-5 py-3">{count('leave')}</td>
                    <td className="px-5 py-3">{hrs.length ? (hrs.reduce((a, b) => a + b, 0) / hrs.length).toFixed(1) : '–'}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </section>
    </>
  )
}
