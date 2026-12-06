import { useState, type FormEvent } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Plus, Send, Trash2 } from 'lucide-react'
import { AUTONOMY_LABELS, DEPARTMENTS, type AgentDefinition, type AutonomyLevel, type Department } from '../../config/agents'
import { useAgents } from '../../lib/agents'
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
  const { agents } = useAgents()
  const [filter, setFilter] = useState<'all' | 'active' | 'custom'>('all')
  const [showAdd, setShowAdd] = useState(false)

  const depts = Object.keys(DEPARTMENTS) as Department[]
  const visible = agents.filter((a) => (filter === 'all' ? true : filter === 'active' ? a.status === 'active' : a.custom))

  return (
    <>
      <PageHeader
        title="Agents"
        subtitle={`${agents.length} agents across ${depts.length} groups.`}
        actions={
          <>
            <label className="flex items-center gap-2 text-sm text-slate-600">
              <input type="checkbox" checked={useNicknames} onChange={(e) => setUseNicknames(e.target.checked)} className="h-4 w-4 accent-indigo-600" />
              Show nicknames
            </label>
            <select className="input w-auto" value={filter} onChange={(e) => setFilter(e.target.value as typeof filter)} aria-label="Filter agents">
              <option value="all">All agents</option>
              <option value="active">Active only</option>
              <option value="custom">Added by your team</option>
            </select>
            <button className="btn-primary" onClick={() => setShowAdd((v) => !v)}><Plus className="h-4 w-4" /> Add agent</button>
          </>
        }
      />

      {showAdd && <AddAgentForm onDone={() => setShowAdd(false)} />}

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
                  <AgentCard key={a.id} agent={a} color={DEPT_COLORS[meta.color]} />
                ))}
              </div>
            </section>
          )
        })}
        {visible.length === 0 && <p className="text-sm text-slate-500">No agents match this filter.</p>}
      </div>
    </>
  )
}

function AgentCard({ agent, color }: { agent: AgentDefinition; color: string }) {
  const { useNicknames } = usePreferences()
  const { getAgent, removeAgent } = useAgents()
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
            <span className={`badge ${agent.custom ? 'bg-indigo-50 text-indigo-700' : agent.status === 'active' ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'}`}>
              {agent.custom ? 'custom' : agent.status}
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
      {agent.custom && (
        <button
          className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-red-600 hover:underline"
          onClick={async () => { if (window.confirm(`Move agent ${title} to Trash? You can restore it from the Trash page.`)) await removeAgent(agent.id) }}
        >
          <Trash2 className="h-3.5 w-3.5" /> Remove agent
        </button>
      )}
    </article>
  )
}

function AddAgentForm({ onDone }: { onDone: () => void }) {
  const { agents, addAgent } = useAgents()
  const { useNicknames } = usePreferences()
  const { user } = useAuth()
  const [displayName, setDisplayName] = useState('')
  const [roleTitle, setRoleTitle] = useState('')
  const [department, setDepartment] = useState<Department>('shared')
  const [reportsTo, setReportsTo] = useState('agency-orchestrator')
  const [autonomy, setAutonomy] = useState<AutonomyLevel>(2)
  const [description, setDescription] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!roleTitle.trim()) return setError('Enter the role, e.g. "Email marketing".')
    if (!description.trim()) return setError('Describe what this agent does.')
    setBusy(true)
    try {
      const a = await addAgent({
        display_name: displayName.trim() || roleTitle.trim(),
        role_title: roleTitle.trim(),
        department,
        reports_to: reportsTo || null,
        description: description.trim(),
        autonomy,
      })
      await api.activity.log(user?.fullName ?? 'Team', `Added a new agent: ${a.displayName} (${a.roleTitle})`)
      onDone()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not add the agent. Has the v2 database migration been run?')
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className="card mb-6 p-5" noValidate>
      <h2 className="font-semibold">Add a new agent</h2>
      <p className="mt-0.5 text-sm text-slate-500">It joins the team right away and can be assigned to projects.</p>
      <div className="mt-4 grid gap-4 md:grid-cols-3">
        <div>
          <label className="label" htmlFor="a-role">Role *</label>
          <input id="a-role" className="input" placeholder="e.g. Email marketing" value={roleTitle} onChange={(e) => { setRoleTitle(e.target.value); setError(null) }} />
        </div>
        <div>
          <label className="label" htmlFor="a-nick">Nickname</label>
          <input id="a-nick" className="input" placeholder="e.g. Ant-Man (internal only)" value={displayName} onChange={(e) => setDisplayName(e.target.value)} />
        </div>
        <div>
          <label className="label" htmlFor="a-dept">Department</label>
          <select id="a-dept" className="input" value={department} onChange={(e) => setDepartment(e.target.value as Department)}>
            {(Object.keys(DEPARTMENTS) as Department[]).map((d) => <option key={d} value={d}>{DEPARTMENTS[d].label}</option>)}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="a-boss">Reports to</label>
          <select id="a-boss" className="input" value={reportsTo} onChange={(e) => setReportsTo(e.target.value)}>
            <option value="">Nobody (top level)</option>
            {agents.map((a) => <option key={a.id} value={a.id}>{useNicknames ? `${a.displayName} (${a.roleTitle})` : a.roleTitle}</option>)}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="a-auto">Autonomy</label>
          <select id="a-auto" className="input" value={autonomy} onChange={(e) => setAutonomy(Number(e.target.value) as AutonomyLevel)}>
            {([1, 2, 3, 4] as AutonomyLevel[]).map((n) => <option key={n} value={n}>{n}. {AUTONOMY_LABELS[n]}</option>)}
          </select>
        </div>
        <div className="md:col-span-3">
          <label className="label" htmlFor="a-desc">What does it do? *</label>
          <textarea id="a-desc" rows={2} className="input" placeholder="e.g. Writes and schedules monthly email newsletters for each client." value={description} onChange={(e) => { setDescription(e.target.value); setError(null) }} />
        </div>
      </div>
      <div className="mt-3"><ErrorNote message={error} /></div>
      <div className="mt-4 flex gap-2">
        <button className="btn-primary" disabled={busy}>{busy ? 'Adding…' : 'Add agent'}</button>
        <button type="button" className="btn-secondary" onClick={onDone}>Cancel</button>
      </div>
    </form>
  )
}

function AssignTask() {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const { user } = useAuth()
  const { useNicknames } = usePreferences()
  const { agents, getAgent, nameOf } = useAgents()
  const { data } = useAsync(async () => {
    const [clients, projects] = await Promise.all([api.clients.list(), api.projects.list()])
    return { clients, projects }
  })
  const [clientId, setClientId] = useState(params.get('client') ?? '')
  const [projectId, setProjectId] = useState(params.get('project') ?? '')
  const [agentId, setAgentId] = useState('')
  const [instruction, setInstruction] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const clientProjects = data?.projects.filter((p) => p.client_id === clientId) ?? []
  const project = clientProjects.find((p) => p.id === projectId)
  // When a project is chosen, offer its assigned agents first.
  // On a project: every agent assigned to it can take tasks. Agency-wide: active and custom agents.
  const choices = project ? agents.filter((a) => project.agent_ids.includes(a.id)) : agents.filter((a) => a.status === 'active' || a.custom)
  const selectedAgent = choices.find((a) => a.id === agentId) ?? choices[0]

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!selectedAgent) return setError(project ? 'This project has no agents assigned. Edit the project to add some.' : 'No active agents available.')
    if (!instruction.trim()) return setError('Describe what the agent should do.')
    setBusy(true)
    try {
      const a = getAgent(selectedAgent.id)
      await runAgent(selectedAgent.id, clientId || null, instruction.trim(), a ? { roleTitle: a.roleTitle, description: a.description } : undefined, projectId || null)
      await api.activity.log(user?.fullName ?? 'Team', `Assigned "${instruction.trim().slice(0, 60)}" to ${nameOf(selectedAgent.id)}`)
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
      <p className="mt-0.5 text-sm text-slate-500">
        Pick a project to give the agent its services, target locations and audience psychology. The result lands in Approvals.
      </p>
      <div className="mt-4 grid gap-4 md:grid-cols-3">
        <div>
          <label className="label" htmlFor="t-client">Client</label>
          <select id="t-client" className="input" value={clientId} onChange={(e) => { setClientId(e.target.value); setProjectId('') }}>
            <option value="">Agency-wide</option>
            {data?.clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="t-project">Project</label>
          <select id="t-project" className="input" value={projectId} onChange={(e) => setProjectId(e.target.value)} disabled={!clientId}>
            <option value="">{clientId ? 'All projects' : 'Choose a client first'}</option>
            {clientProjects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="t-agent">Agent</label>
          <select id="t-agent" className="input" value={selectedAgent?.id ?? ''} onChange={(e) => setAgentId(e.target.value)}>
            {choices.length === 0 && <option value="">No agents on this project</option>}
            {choices.map((a) => (
              <option key={a.id} value={a.id}>{useNicknames ? `${a.displayName} (${a.roleTitle})` : a.roleTitle}</option>
            ))}
          </select>
        </div>
        <div className="md:col-span-3">
          <label className="label" htmlFor="t-instr">Instruction</label>
          <div className="flex gap-2">
            <input
              id="t-instr"
              className="input"
              placeholder="e.g. Write 5 ad headlines that answer the main objection"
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
