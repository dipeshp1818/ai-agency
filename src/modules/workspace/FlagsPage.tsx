import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowUpRight, Flag } from 'lucide-react'
import { agencyFlags, loadWorkspace, SEVERITY_STYLE, type Severity } from '../../lib/insights'
import { useAsync } from '../../lib/useAsync'
import { EmptyState, ErrorNote, PageHeader, Spinner } from '../../components/ui'

const LABELS: Record<Exclude<Severity, 'good'>, string> = { critical: 'Critical', warning: 'Warning', info: 'Info' }

/** Everything that needs attention, found automatically: overdue/blocked tasks, waiting approvals, broken connections, goals behind, unhealthy clients. */
export default function FlagsPage() {
  const { data, loading, error } = useAsync(async () => {
    const ws = await loadWorkspace()
    return { flags: agencyFlags(ws) }
  })
  const [filter, setFilter] = useState<'all' | Severity>('all')
  const flags = (data?.flags ?? []).filter((f) => filter === 'all' || f.severity === filter)
  const count = (s: Severity) => data?.flags.filter((f) => f.severity === s).length ?? 0

  return (
    <>
      <PageHeader title="Flags" subtitle="Found automatically from tasks, approvals, goals, connections and client health. Fix the cause and the flag disappears." />
      <div className="mb-4 inline-flex flex-wrap gap-1 rounded-lg border border-slate-200 bg-white p-1">
        <button className={filter === 'all' ? 'tab-active' : 'tab'} onClick={() => setFilter('all')}>All ({data?.flags.length ?? 0})</button>
        {(Object.keys(LABELS) as Exclude<Severity, 'good'>[]).map((s) => (
          <button key={s} className={filter === s ? 'tab-active' : 'tab'} onClick={() => setFilter(s)}>{LABELS[s]} ({count(s)})</button>
        ))}
      </div>
      {loading && <Spinner />}
      <ErrorNote message={error} />
      {data && flags.length === 0 && <EmptyState title="No flags" text="Nothing needs attention right now." />}
      <div className="card overflow-hidden">
        {flags.map((f, i) => (
          <div key={i} className={`flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-3.5 last:border-0 ${SEVERITY_STYLE[f.severity].box}`}>
            <div className="flex min-w-0 items-start gap-3">
              <Flag className={`mt-0.5 h-4 w-4 shrink-0 ${SEVERITY_STYLE[f.severity].text}`} aria-hidden="true" />
              <div className="min-w-0">
                <p className="font-medium">{f.title}</p>
                <p className="text-sm text-slate-500">{f.detail}</p>
              </div>
            </div>
            {f.link && <Link to={f.link} className="inline-flex items-center gap-1 text-sm font-medium text-slate-700 hover:underline">{f.linkLabel ?? 'Open'} <ArrowUpRight className="h-3.5 w-3.5" /></Link>}
          </div>
        ))}
      </div>
    </>
  )
}
