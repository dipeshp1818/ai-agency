import { Link } from 'react-router-dom'
import { ArrowRight, Bot, Building2, CheckCircle2, MapPin } from 'lucide-react'
import { api } from '../../lib/data'
import { useAsync } from '../../lib/useAsync'
import { useAuth } from '../../lib/auth'
import { usePreferences } from '../../lib/preferences'
import { AGENTS, agentName } from '../../config/agents'
import { ErrorNote, PageHeader, RiskBadge, Spinner } from '../../components/ui'
import { timeAgo } from '../../lib/format'

export default function DashboardPage() {
  const { user } = useAuth()
  const { useNicknames } = usePreferences()
  const { data, loading, error } = useAsync(async () => {
    const [clients, tasks, locations, activity] = await Promise.all([
      api.clients.list(),
      api.tasks.list(),
      api.locations.list(),
      api.activity.list(),
    ])
    return { clients, tasks, locations, activity }
  })

  if (loading) return <Spinner />
  if (error || !data) return <ErrorNote message={error ?? 'No data'} />

  const pending = data.tasks.filter((t) => t.status === 'pending')
  const clientName = (id: string | null) => data.clients.find((c) => c.id === id)?.name ?? 'Agency'
  const activeAgents = AGENTS.filter((a) => a.status === 'active').length

  const stats = [
    { label: 'Active clients', value: data.clients.filter((c) => c.status !== 'paused').length, icon: Building2, to: '/clients' },
    { label: 'Locations', value: data.locations.length, icon: MapPin, to: '/clients' },
    { label: 'Waiting for approval', value: pending.length, icon: CheckCircle2, to: '/approvals' },
    { label: 'Active agents', value: `${activeAgents} / ${AGENTS.length}`, icon: Bot, to: '/agents' },
  ]

  return (
    <>
      <PageHeader title={`Welcome back, ${user?.fullName.split(' ')[0] ?? ''}`} subtitle="Here is what your agents are working on." />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((s) => (
          <Link key={s.label} to={s.to} className="card p-5 transition hover:border-indigo-200">
            <div className="flex items-center justify-between">
              <p className="text-sm text-slate-500">{s.label}</p>
              <s.icon className="h-4 w-4 text-slate-400" aria-hidden="true" />
            </div>
            <p className="mt-2 text-2xl font-semibold">{s.value}</p>
          </Link>
        ))}
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-5">
        <section className="card lg:col-span-3">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
            <h2 className="font-semibold">Needs your decision</h2>
            <Link to="/approvals" className="inline-flex items-center gap-1 text-sm font-medium text-indigo-600 hover:underline">
              View all <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          {pending.length === 0 ? (
            <p className="px-5 py-8 text-center text-sm text-slate-500">Nothing waiting. Your agents are all caught up.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {pending.slice(0, 5).map((t) => (
                <li key={t.id} className="px-5 py-3.5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">{t.title}</p>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {agentName(t.agent_id, useNicknames)} · {clientName(t.client_id)} · {timeAgo(t.created_at)}
                      </p>
                    </div>
                    <RiskBadge risk={t.risk} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="card lg:col-span-2">
          <div className="border-b border-slate-100 px-5 py-4">
            <h2 className="font-semibold">Recent activity</h2>
          </div>
          {data.activity.length === 0 ? (
            <p className="px-5 py-8 text-center text-sm text-slate-500">No activity yet.</p>
          ) : (
            <ul className="space-y-4 px-5 py-4">
              {data.activity.slice(0, 6).map((a) => (
                <li key={a.id} className="flex gap-3">
                  <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-indigo-400" />
                  <div>
                    <p className="text-sm">
                      <span className="font-medium">{a.actor}</span> {a.action.charAt(0).toLowerCase() + a.action.slice(1)}
                    </p>
                    <p className="text-xs text-slate-500">{timeAgo(a.created_at)}</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  )
}
