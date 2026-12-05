import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { Send } from 'lucide-react'
import { AGENTS, AUTONOMY_LABELS, DEPARTMENTS, getAgent, type AgentDefinition, type Department } from '../../config/agents'
import { usePreferences } from '../../lib/preferences'
import { api, runAgent } from '../../lib/data'
import { useAsync } from '../../lib/useAsync'
import { useAuth } from '../../lib/auth'
import { ErrorNote, PageHeader } from '../../components/ui'
import { initials } from '../../lib/format'

const DEPT_COLORS: Record<string, string> = {
  indigo: 'bg-indigo-100 text-indigo-700',
  red: 'bg-red-100 text-red-700',
  violet: 'bg-violet-100 text-violet-700',
  amber: 'bg-amber-100 text-amber-800',
  teal: 'bg-teal-100 text-teal-700',
  slate: 'bg-slate-200 text-slate-700',
}

export default function AgentsPage() {
  const { useNicknames, setUseNicknames } = usePreferences()
  const [filter, setFilter] = useState<'all' | 'active'>('all')

  const depts = Object.keys(DEPARTMENTS) as Department[]
  const visible = AGENTS.filter((a) => filter === 'all' || a.status === 'active')

  return (
    <>
      <PageHeader
        title="Agents"
        subtitle={`${AGENTS.length} agent roles across ${depts.length} groups. Defined in src/config/agents.ts.`}
        actions={
          <>
            <label className="flex items-center gap-2 text-sm text-slate-600">
              <input type="checkbox" checked={useNicknames} onChange={(e) => setUseNicknames(e.target.checked)} className="h-4 w-4 accent-indigo-600" />
              Show nicknames
            </label>
            <select className="input w-auto" value={filter} onChange={(e) => setFilter(e.target.value as 'all' | 'active')} aria-label="Filter agents">
              <option value="all">All agents</option>
              <option value="active">Active only</option>
            </select>
          </>
        }
      />

      <AssignTask />

      <div className="space-y-8">
        {depts.map((d) => {
          const list = visible.filter((a) => a.department === d)
          if (list.length === 0) return null
          const meta = DEPARTMENTS[d]
          return (
            <section key={d}>
              <div className="mb-3 flex items-baseline gap-2">
                <h2 className="font-semibold">{meta.label}</h2>
                {useNicknames && <span className="text-xs text-slate-500">{meta.theme}</span>}
              </div>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {list.map((a) => (
                  <AgentCard key={a.id} agent={a} color={DEPT_COLORS[meta.color]} useNicknames={useNicknames} />
                ))}
              </div>
            </section>
          )
        })}
      </div>
    </>
  )
}

function AgentCard({ agent, color, useNicknames }: { agent: AgentDefinition; color: string; useNicknames: boolean }) {
  const boss = agent.reportsTo ? getAgent(agent.reportsTo) : null
  const title = useNicknames ? agent.displayName : agent.roleTitle
  return (
    <article className={`card p-4 ${agent.status === 'planned' ? 'opacity-75' : ''}`}>
      <div className="flex items-start gap-3">
        <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-sm font-semibold ${color}`}>
          {initials(title)}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2">
            <p className="truncate font-medium">{title}</p>
            <span className={`badge ${agent.status === 'active' ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'}`}>
              {agent.status}
            </span>
          </div>
          {useNicknames && <p className="text-xs text-slate-500">{agent.roleTitle}</p>}
        </div>
      </div>
      <p className="mt-3 text-sm text-slate-600">{agent.description}</p>
      <dl className="mt-3 space-y-1 text-xs text-slate-500">
        <div className="flex gap-1"><dt className="font-medium text-slate-600">Autonomy:</dt><dd>{AUTONOMY_LABELS[agent.autonomy]}</dd></div>
        {boss && <div className="flex gap-1"><dt className="font-medium text-slate-600">Reports to:</dt><dd>{useNicknames ? boss.displayName : boss.roleTitle}</dd></div>}
        {agent.connectors.length > 0 && <div className="flex gap-1"><dt className="font-medium text-slate-600">Data:</dt><dd>{agent.connectors.join(', ')}</dd></div>}
      </dl>
    </article>
  )
}

function AssignTask() {
  const navigate = useNavigate()
  const { user } = useAuth()
  const { useNicknames } = usePreferences()
  const { data: clients } = useAsync(() => api.clients.list())
  const active = AGENTS.filter((a) => a.status === 'active')
  const [agentId, setAgentId] = useState(active[0]?.id ?? '')
  const [clientId, setClientId] = useState('')
  const [instruction, setInstruction] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!instruction.trim()) {
      setError('Describe what the agent should do.')
      return
    }
    setBusy(true)
    try {
      await runAgent(agentId, clientId || null, instruction.trim())
      const a = getAgent(agentId)
      await api.activity.log(user?.fullName ?? 'Team', `Assigned "${instruction.trim().slice(0, 60)}" to ${a ? (useNicknames ? a.displayName : a.roleTitle) : agentId}`)
      navigate('/approvals')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'The agent could not run.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className="card mb-8 p-5" noValidate>
      <h2 className="font-semibold">Give an agent a task</h2>
      <p className="mt-0.5 text-sm text-slate-500">The result lands in Approvals for a human to review.</p>
      <div className="mt-4 grid gap-4 md:grid-cols-4">
        <div>
          <label className="label" htmlFor="t-agent">Agent</label>
          <select id="t-agent" className="input" value={agentId} onChange={(e) => setAgentId(e.target.value)}>
            {active.map((a) => (
              <option key={a.id} value={a.id}>{useNicknames ? `${a.displayName} (${a.roleTitle})` : a.roleTitle}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="t-client">Client</label>
          <select id="t-client" className="input" value={clientId} onChange={(e) => setClientId(e.target.value)}>
            <option value="">Agency-wide</option>
            {clients?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </div>
        <div className="md:col-span-2">
          <label className="label" htmlFor="t-instr">Instruction</label>
          <div className="flex gap-2">
            <input
              id="t-instr"
              className="input"
              placeholder="e.g. Review last week's search terms"
              value={instruction}
              onChange={(e) => { setInstruction(e.target.value); setError(null) }}
            />
            <button className="btn-primary shrink-0" disabled={busy}>
              <Send className="h-4 w-4" /> {busy ? 'Working…' : 'Run'}
            </button>
          </div>
        </div>
      </div>
      <div className="mt-3"><ErrorNote message={error} /></div>
    </form>
  )
}
