import { useState } from 'react'
import { Check, X } from 'lucide-react'
import { api } from '../../lib/data'
import { useAsync } from '../../lib/useAsync'
import { useAuth } from '../../lib/auth'
import { usePreferences } from '../../lib/preferences'
import { agentName } from '../../config/agents'
import type { TaskStatus } from '../../lib/types'
import { EmptyState, ErrorNote, PageHeader, RiskBadge, Spinner, StatusBadge } from '../../components/ui'
import { timeAgo } from '../../lib/format'

type Tab = 'pending' | 'decided'

export default function ApprovalsPage() {
  const { user } = useAuth()
  const { useNicknames } = usePreferences()
  const [tab, setTab] = useState<Tab>('pending')
  const [actionError, setActionError] = useState<string | null>(null)
  const { data, loading, error, reload } = useAsync(async () => {
    const [tasks, clients] = await Promise.all([api.tasks.list(), api.clients.list()])
    return { tasks, clients }
  })

  const decide = async (id: string, title: string, status: TaskStatus) => {
    setActionError(null)
    try {
      const by = user?.fullName ?? 'Team'
      await api.tasks.decide(id, status, by)
      await api.activity.log(by, `${status === 'approved' ? 'Approved' : 'Rejected'} "${title}"`)
      await reload()
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not update the task.')
    }
  }

  const tasks = data?.tasks.filter((t) => (tab === 'pending' ? t.status === 'pending' : t.status !== 'pending')) ?? []
  const pendingCount = data?.tasks.filter((t) => t.status === 'pending').length ?? 0
  const clientName = (id: string | null) => data?.clients.find((c) => c.id === id)?.name ?? 'Agency-wide'

  return (
    <>
      <PageHeader title="Approvals" subtitle="Agents suggest, humans decide. High-risk actions always wait here." />

      <div className="mb-4 inline-flex rounded-lg border border-slate-200 bg-white p-1">
        {(['pending', 'decided'] as Tab[]).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`rounded-md px-3 py-1.5 text-sm font-medium ${tab === t ? 'bg-indigo-600 text-white' : 'text-slate-600 hover:bg-slate-50'}`}
          >
            {t === 'pending' ? `Waiting (${pendingCount})` : 'History'}
          </button>
        ))}
      </div>

      {loading && <Spinner />}
      <ErrorNote message={error ?? actionError} />

      {data && tasks.length === 0 && (
        <EmptyState
          title={tab === 'pending' ? 'All caught up' : 'No decisions yet'}
          text={tab === 'pending' ? 'No suggestions are waiting. Give an agent a task from the Agents page.' : 'Approved and rejected suggestions will appear here.'}
        />
      )}

      <ul className="space-y-3">
        {tasks.map((t) => (
          <li key={t.id} className="card p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-medium">{t.title}</p>
                  <RiskBadge risk={t.risk} />
                  {t.status !== 'pending' && <StatusBadge status={t.status} />}
                </div>
                <p className="mt-1 text-xs text-slate-500">
                  {agentName(t.agent_id, useNicknames)} · {clientName(t.client_id)} · {timeAgo(t.created_at)}
                  {t.decided_by && ` · ${t.status} by ${t.decided_by}`}
                </p>
                <p className="mt-3 whitespace-pre-line text-sm text-slate-700">{t.detail}</p>
              </div>
              {t.status === 'pending' && (
                <div className="flex gap-2">
                  <button className="btn-primary" onClick={() => decide(t.id, t.title, 'approved')}>
                    <Check className="h-4 w-4" /> Approve
                  </button>
                  <button className="btn-secondary" onClick={() => decide(t.id, t.title, 'rejected')}>
                    <X className="h-4 w-4" /> Reject
                  </button>
                </div>
              )}
            </div>
          </li>
        ))}
      </ul>
    </>
  )
}
