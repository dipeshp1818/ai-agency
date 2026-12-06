import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { ArrowLeft, ArrowUpRight, Bot, Brain, Check, ExternalLink, Lightbulb, Pencil, Trash2, UserPlus, X } from 'lucide-react'
import { api, runAgent } from '../../lib/data'
import { clientMembersDb, team, timeDb } from '../../lib/collections'
import { useAsync } from '../../lib/useAsync'
import { useAuth } from '../../lib/auth'
import { useAgents } from '../../lib/agents'
import { clientHealth, goalProgress, isOverdue, loadWorkspace, SEVERITY_STYLE, today, type Insight } from '../../lib/insights'
import { SERVICE_LABELS, type Client, type ClientStatus, type ContractType, type ServiceType } from '../../lib/types'
import { formatINR, initials, timeAgo } from '../../lib/format'
import { ErrorNote, Spinner } from '../../components/ui'
import TaskList from '../../components/TaskList'
import { formatMinutes } from '../../components/TimeEntryForm'
import { ClientProjectsTab, STATUS_STYLE, healthBar, healthColor } from './ClientsPage'
import { BacklinksTab, ContentTab, DocumentsTab, GoalsTab, IntegrationsTab, SeoTab, SocialTab, TimeTab } from './ClientTabs'

const TABS = [
  ['overview', 'Overview'],
  ['intelligence', 'Intelligence'],
  ['projects', 'Projects & agents'],
  ['tasks', 'Tasks'],
  ['goals', 'Performance vs Goals'],
  ['backlinks', 'Backlinks'],
  ['content', 'Content'],
  ['social', 'Social Posts'],
  ['time', 'Time'],
  ['documents', 'Documents'],
  ['seo', 'SEO'],
  ['integrations', 'Integrations'],
] as const
type Tab = (typeof TABS)[number][0]

export default function ClientDetailPage() {
  const { id = '' } = useParams()
  const [params, setParams] = useSearchParams()
  const tab = (TABS.find(([k]) => k === params.get('tab'))?.[0] ?? 'overview') as Tab

  const { data, loading, error, reload } = useAsync(() => loadPage(id), [id])

  if (loading && !data) return <Spinner />
  if (error) return <ErrorNote message={error} />
  if (!data?.client) {
    return (
      <div className="card p-8 text-center">
        <p className="font-medium">Client not found</p>
        <p className="mt-1 text-sm text-slate-500">It may have been moved to Trash.</p>
        <Link to="/clients" className="btn-secondary mt-4">Back to clients</Link>
      </div>
    )
  }

  const client = data.client
  const projects = data.ws.projects.filter((p) => p.client_id === id)
  const health = clientHealth(id, data.ws, client)

  return (
    <div className="grid gap-6 lg:grid-cols-[18rem_1fr]">
      <ProfileCard client={client} members={data.members} onChanged={reload} />

      <div className="min-w-0 space-y-6">
        <Link to="/clients" className="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-900 lg:hidden"><ArrowLeft className="h-4 w-4" /> All clients</Link>
        <nav className="card flex flex-wrap justify-center gap-1 p-2" aria-label="Client sections">
          {TABS.map(([k, label]) => (
            <button key={k} className={tab === k ? 'tab-active' : 'tab'} onClick={() => setParams({ tab: k })}>
              {k === 'intelligence' && <Brain className="mr-1 inline h-4 w-4 text-pink-500" aria-hidden="true" />}
              {label}
            </button>
          ))}
        </nav>

        {tab === 'overview' && <Overview clientId={id} data={data} health={health} onChanged={reload} />}
        {tab === 'intelligence' && <IntelligenceTab clientId={id} clientName={client.name} data={data} health={health} />}
        {tab === 'projects' && <ClientProjectsTab clientId={id} clientName={client.name} />}
        {tab === 'tasks' && <TaskList clientId={id} />}
        {tab === 'goals' && <GoalsTab clientId={id} projects={projects} />}
        {tab === 'backlinks' && <BacklinksTab clientId={id} projects={projects} />}
        {tab === 'content' && <ContentTab clientId={id} projects={projects} />}
        {tab === 'social' && <SocialTab clientId={id} projects={projects} />}
        {tab === 'time' && <TimeTab clientId={id} />}
        {tab === 'documents' && <DocumentsTab clientId={id} projects={projects} />}
        {tab === 'seo' && <SeoTab clientId={id} projects={projects} />}
        {tab === 'integrations' && <IntegrationsTab clientId={id} projects={projects} locations={data.locations} />}
      </div>
    </div>
  )
}

async function loadPage(id: string) {
  const [ws, locations, members] = await Promise.all([loadWorkspace(), api.locations.list(id), team.list().catch(() => [])])
  return { ws, locations, members, client: ws.clients.find((c) => c.id === id) }
}
type PageData = Awaited<ReturnType<typeof loadPage>>

// ---------- Profile card ----------
function ProfileCard({ client, members, onChanged }: { client: Client; members: PageData['members']; onChanged: () => void }) {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [editing, setEditing] = useState(false)
  const manager = members.find((m) => m.email.toLowerCase() === (client.account_manager_email ?? '').toLowerCase())

  const remove = async () => {
    if (!window.confirm(`Move ${client.name} to Trash? You can restore it from the Trash page.`)) return
    await api.clients.remove(client.id)
    await api.activity.log(user?.fullName ?? 'Team', `Moved client ${client.name} to Trash`)
    navigate('/clients')
  }

  return (
    <aside className="card h-fit p-6 lg:sticky lg:top-6">
      {editing ? (
        <EditClientForm client={client} members={members} onCancel={() => setEditing(false)} onSaved={() => { setEditing(false); onChanged() }} />
      ) : (
        <>
          <div className="flex flex-col items-center text-center">
            <span className="flex h-24 w-24 items-center justify-center rounded-full bg-slate-100 text-3xl font-medium text-slate-700">{initials(client.name)}</span>
            <h1 className="mt-4 text-xl font-semibold">{client.name}</h1>
            <p className="text-sm text-slate-500">{client.industry || 'General industry'}</p>
            {client.website && (
              <a href={client.website} target="_blank" rel="noreferrer" className="mt-1 inline-flex items-center gap-1 break-all text-sm text-indigo-600 hover:underline">
                {client.website.replace(/^https?:\/\//, '')} <ExternalLink className="h-3 w-3 shrink-0" />
              </a>
            )}
          </div>
          <dl className="mt-6 space-y-3 border-t border-slate-200 pt-5 text-sm">
            <div className="flex items-center justify-between"><dt className="text-slate-500">Status</dt><dd><span className={`badge ${STATUS_STYLE[client.status]}`}>{client.status}</span></dd></div>
            <div className="flex items-center justify-between"><dt className="text-slate-500">Contract</dt><dd className="font-medium capitalize">{client.contract_type ?? 'retainer'}</dd></div>
            <div className="flex items-center justify-between"><dt className="text-slate-500">MRR / Value</dt><dd className="font-medium">{formatINR(client.monthly_retainer ?? 0)}</dd></div>
            <div className="flex items-center justify-between"><dt className="text-slate-500">Manager</dt><dd className="font-medium">{manager?.full_name || client.account_manager_email || 'Unassigned'}</dd></div>
          </dl>
          {client.notes && <p className="mt-4 rounded-lg bg-slate-50 p-3 text-xs text-slate-600">{client.notes}</p>}
          <div className="mt-5 flex gap-2">
            <button className="btn-secondary flex-1" onClick={() => setEditing(true)}><Pencil className="h-4 w-4" /> Edit</button>
            <button className="btn-danger" onClick={remove} aria-label="Delete client"><Trash2 className="h-4 w-4" /></button>
          </div>
        </>
      )}
    </aside>
  )
}

function EditClientForm({ client, members, onCancel, onSaved }: { client: Client; members: PageData['members']; onCancel: () => void; onSaved: () => void }) {
  const [v, setV] = useState({
    name: client.name,
    industry: client.industry,
    website: client.website,
    status: client.status,
    contract_type: client.contract_type ?? 'retainer',
    monthly_retainer: String(client.monthly_retainer ?? 0),
    account_manager_email: client.account_manager_email ?? '',
    notes: client.notes ?? '',
  })
  const [error, setError] = useState<string | null>(null)
  const set = (k: keyof typeof v) => (e: { target: { value: string } }) => { setV((cur) => ({ ...cur, [k]: e.target.value })); setError(null) }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!v.name.trim()) return setError('Enter the client name.')
    const mrr = Number(v.monthly_retainer || 0)
    if (Number.isNaN(mrr) || mrr < 0) return setError('MRR must be a positive number.')
    try {
      await api.clients.update(client.id, {
        name: v.name.trim(),
        industry: v.industry.trim(),
        website: v.website.trim(),
        status: v.status as ClientStatus,
        contract_type: v.contract_type as ContractType,
        monthly_retainer: mrr,
        account_manager_email: v.account_manager_email || null,
        notes: v.notes.trim(),
      })
      onSaved()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save.')
    }
  }

  return (
    <form onSubmit={submit} className="space-y-3" noValidate>
      <h2 className="font-semibold">Edit client</h2>
      <div><label className="label" htmlFor="ec-name">Name *</label><input id="ec-name" className="input" value={v.name} onChange={set('name')} /></div>
      <div><label className="label" htmlFor="ec-ind">Industry</label><input id="ec-ind" className="input" value={v.industry} onChange={set('industry')} /></div>
      <div><label className="label" htmlFor="ec-web">Website</label><input id="ec-web" className="input" value={v.website} onChange={set('website')} /></div>
      <div><label className="label" htmlFor="ec-status">Status</label>
        <select id="ec-status" className="input" value={v.status} onChange={set('status')}><option value="onboarding">Onboarding</option><option value="active">Active</option><option value="paused">Paused</option></select></div>
      <div><label className="label" htmlFor="ec-contract">Contract</label>
        <select id="ec-contract" className="input" value={v.contract_type} onChange={set('contract_type')}><option value="retainer">Retainer</option><option value="project">Project</option><option value="hourly">Hourly</option><option value="trial">Trial</option></select></div>
      <div><label className="label" htmlFor="ec-mrr">MRR / value (₹)</label><input id="ec-mrr" className="input" inputMode="numeric" value={v.monthly_retainer} onChange={set('monthly_retainer')} /></div>
      <div><label className="label" htmlFor="ec-mgr">Account manager</label>
        <select id="ec-mgr" className="input" value={v.account_manager_email} onChange={set('account_manager_email')}>
          <option value="">Unassigned</option>
          {members.map((m) => <option key={m.email} value={m.email}>{m.full_name || m.email}</option>)}
        </select></div>
      <div><label className="label" htmlFor="ec-notes">Notes</label><textarea id="ec-notes" rows={3} className="input" value={v.notes} onChange={set('notes')} /></div>
      <ErrorNote message={error} />
      <div className="flex gap-2"><button className="btn-primary flex-1">Save</button><button type="button" className="btn-secondary" onClick={onCancel}>Cancel</button></div>
    </form>
  )
}

// ---------- Overview ----------
function InsightRow({ i }: { i: Insight }) {
  const s = SEVERITY_STYLE[i.severity]
  return (
    <div className={`px-5 py-4 ${s.box}`}>
      <p className="font-medium">{i.title}</p>
      {i.detail && <p className="mt-0.5 text-sm text-slate-500">{i.detail}</p>}
      {i.link && <Link to={i.link} className="mt-2 inline-flex items-center gap-1 text-sm font-medium text-slate-700 hover:underline">{i.linkLabel ?? 'Open'} <ArrowUpRight className="h-3.5 w-3.5" /></Link>}
    </div>
  )
}

function IntelligenceHeader({ health }: { health: ReturnType<typeof clientHealth> }) {
  const critical = health.insights.filter((i) => i.severity === 'critical').length
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
      <div className="flex items-center gap-2">
        <Lightbulb className="h-5 w-5 text-amber-500" aria-hidden="true" />
        <h2 className="font-semibold">Client Intelligence</h2>
        {critical > 0 && <span className="badge bg-red-50 text-red-700">{critical} critical</span>}
      </div>
      <div className="flex items-center gap-3">
        <div className="text-right">
          <p className="text-[10px] uppercase tracking-wider text-slate-500">Health</p>
          <p className={`text-sm font-semibold ${healthColor(health.score)}`}>{health.score}/100 · {health.label}</p>
        </div>
        <div className="h-2 w-24 rounded-full bg-slate-100"><div className={`h-2 rounded-full ${healthBar(health.score)}`} style={{ width: `${health.score}%` }} /></div>
      </div>
    </div>
  )
}

function Overview({ clientId, data, health, onChanged }: { clientId: string; data: PageData; health: ReturnType<typeof clientHealth>; onChanged: () => void }) {
  const { nameOf, getAgent } = useAgents()
  const projects = data.ws.projects.filter((p) => p.client_id === clientId)
  const people = data.ws.clientMembers.filter((m) => m.client_id === clientId)
  const agentIds = [...new Set(projects.flatMap((p) => p.agent_ids))]
  const activeServices = new Set(projects.filter((p) => p.status !== 'completed').flatMap((p) => p.services))
  const [adding, setAdding] = useState(false)
  const [pick, setPick] = useState('')
  const [role, setRole] = useState('')
  const [error, setError] = useState<string | null>(null)
  const memberName = (email: string) => data.members.find((m) => m.email.toLowerCase() === email.toLowerCase())?.full_name || email
  const available = data.members.filter((m) => m.is_active !== false && !people.some((p) => p.member_email.toLowerCase() === m.email.toLowerCase()))

  const addPerson = async () => {
    if (!pick) return setError('Choose a team member.')
    try {
      await clientMembersDb.create({ client_id: clientId, member_email: pick, role: role.trim() })
      setAdding(false); setPick(''); setRole(''); setError(null)
      onChanged()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not add.')
    }
  }

  return (
    <div className="space-y-6">
      <section className="card overflow-hidden">
        <IntelligenceHeader health={health} />
        {health.insights.length === 0 ? <p className="px-5 py-6 text-sm text-slate-500">All clear. Nothing needs attention.</p> : health.insights.slice(0, 4).map((i, n) => <InsightRow key={n} i={i} />)}
      </section>

      <section className="card p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-semibold">Assigned Team</h2>
          {!adding && <button className="btn-secondary" onClick={() => setAdding(true)}><UserPlus className="h-4 w-4" /> Add Team Member</button>}
        </div>
        {adding && (
          <div className="mb-4 flex flex-wrap gap-2">
            <select className="input max-w-xs" aria-label="Team member" value={pick} onChange={(e) => { setPick(e.target.value); setError(null) }}>
              <option value="">Choose a person…</option>
              {available.map((m) => <option key={m.email} value={m.email}>{m.full_name || m.email}{m.job_title ? ` · ${m.job_title}` : ''}</option>)}
            </select>
            <input className="input max-w-[12rem]" aria-label="Role on this client" placeholder="Role (e.g. SEO lead)" value={role} onChange={(e) => setRole(e.target.value)} />
            <button className="btn-primary" onClick={addPerson}>Add</button>
            <button className="btn-secondary" onClick={() => setAdding(false)}>Cancel</button>
            <div className="w-full"><ErrorNote message={error} /></div>
            {available.length === 0 && <p className="w-full text-xs text-slate-500">Everyone is already assigned. Add more people on the Team page.</p>}
          </div>
        )}
        <p className="mb-2 text-xs font-medium uppercase tracking-wide text-slate-500">People</p>
        <div className="flex flex-wrap gap-2">
          {people.length === 0 && <p className="text-sm text-slate-500">No people assigned yet.</p>}
          {people.map((p) => (
            <span key={p.id} className="inline-flex items-center gap-2 rounded-full border border-slate-200 py-1 pl-1 pr-2 text-sm font-medium">
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-indigo-50 text-[10px] font-semibold text-indigo-700">{initials(memberName(p.member_email))}</span>
              {memberName(p.member_email)}{p.role && <span className="font-normal text-slate-500">· {p.role}</span>}
              <button className="text-slate-400 hover:text-red-600" aria-label={`Remove ${memberName(p.member_email)}`} onClick={async () => { await clientMembersDb.remove(p.id); onChanged() }}><X className="h-3.5 w-3.5" /></button>
            </span>
          ))}
        </div>
        <p className="mb-2 mt-5 text-xs font-medium uppercase tracking-wide text-slate-500">AI agents (from projects)</p>
        <div className="flex flex-wrap gap-2">
          {agentIds.length === 0 && <p className="text-sm text-slate-500">No agents yet. Assign them in <Link className="text-indigo-600 hover:underline" to={`/clients/${clientId}?tab=projects`}>Projects & agents</Link>.</p>}
          {agentIds.map((a) => (
            <span key={a} title={getAgent(a)?.description} className="inline-flex items-center gap-2 rounded-full border border-indigo-200 bg-indigo-50/50 py-1 pl-1 pr-3 text-sm font-medium">
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-indigo-100 text-indigo-700"><Bot className="h-3.5 w-3.5" /></span>
              {nameOf(a)}
            </span>
          ))}
        </div>
      </section>

      <section className="card p-5">
        <h2 className="mb-4 text-lg font-semibold">Active Services Map</h2>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {(Object.keys(SERVICE_LABELS) as ServiceType[]).map((s) => {
            const on = activeServices.has(s)
            return (
              <div key={s} className={`flex items-center gap-3 rounded-xl border px-4 py-3 ${on ? 'border-slate-200' : 'border-slate-200 opacity-70'}`}>
                <span className={`flex h-5 w-5 items-center justify-center rounded-full ${on ? 'bg-indigo-600 text-white' : 'border-2 border-indigo-400'}`}>{on && <Check className="h-3 w-3" />}</span>
                <span className="font-medium">{SERVICE_LABELS[s]}</span>
              </div>
            )
          })}
        </div>
        <p className="mt-3 text-xs text-slate-500">Services come from this client's projects. Change them in <Link className="text-indigo-600 hover:underline" to={`/clients/${clientId}?tab=projects`}>Projects & agents</Link>.</p>
      </section>
    </div>
  )
}

// ---------- Intelligence ----------
function IntelligenceTab({ clientId, clientName, data, health }: { clientId: string; clientName: string; data: PageData; health: ReturnType<typeof clientHealth> }) {
  const navigate = useNavigate()
  const { user } = useAuth()
  const { getAgent, nameOf } = useAgents()
  const [running, setRunning] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const monthStart = today().slice(0, 8) + '01'
  const { data: time } = useAsync(() => timeDb.list({ client_id: clientId }).catch(() => []), [clientId])

  const tasks = data.ws.tasks.filter((t) => t.client_id === clientId)
  const goals = data.ws.goals.filter((g) => g.client_id === clientId)
  const approvals = data.ws.approvals.filter((a) => a.client_id === clientId)
  const hours = (time ?? []).filter((e) => e.date >= monthStart).reduce((s, e) => s + e.minutes, 0)
  const stats = [
    ['Open tasks', tasks.filter((t) => t.status !== 'done').length],
    ['Overdue', tasks.filter(isOverdue).length],
    ['Done this month', tasks.filter((t) => t.status === 'done' && (t.completed_at ?? '').slice(0, 10) >= monthStart).length],
    ['Hours this month', formatMinutes(hours)],
    ['Waiting approvals', approvals.filter((a) => a.status === 'pending').length],
    ['Goals on track', `${goals.filter((g) => goalProgress(g) >= 70).length}/${goals.length}`],
  ] as const

  const analyse = async () => {
    setRunning(true)
    setError(null)
    try {
      const a = getAgent('analytics')
      await runAgent(
        'analytics',
        clientId,
        `Analyse ${clientName}: health score is ${health.score}/100. Issues: ${health.insights.map((i) => i.title).join('; ') || 'none'}. Explain the main risks and give the 3 most important actions for this week.`,
        a ? { roleTitle: a.roleTitle, description: a.description } : undefined,
      )
      await api.activity.log(user?.fullName ?? 'Team', `Asked ${nameOf('analytics')} to analyse ${clientName}`)
      navigate('/approvals')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'The agent could not run.')
    } finally {
      setRunning(false)
    }
  }

  return (
    <div className="space-y-6">
      <section className="card overflow-hidden">
        <IntelligenceHeader health={health} />
        {health.insights.map((i, n) => <InsightRow key={n} i={i} />)}
      </section>
      <div className="grid gap-4 sm:grid-cols-3">
        {stats.map(([label, value]) => (
          <div key={label} className="card p-4"><p className="text-xs text-slate-500">{label}</p><p className="mt-1 text-2xl font-semibold">{value}</p></div>
        ))}
      </div>
      <section className="card p-5">
        <h3 className="font-semibold">Ask the AI team</h3>
        <p className="mt-1 text-sm text-slate-500">{nameOf('analytics')} reviews this client's health, tasks, goals and connections and suggests the top actions. The answer appears in Approvals.</p>
        <button className="btn-primary mt-3" onClick={analyse} disabled={running}><Brain className="h-4 w-4" /> {running ? 'Analysing…' : 'Analyse this client'}</button>
        <div className="mt-2"><ErrorNote message={error} /></div>
      </section>
      <section className="card">
        <h3 className="border-b border-slate-100 px-5 py-4 font-semibold">Recent agent suggestions</h3>
        {approvals.length === 0 ? <p className="px-5 py-6 text-sm text-slate-500">No agent suggestions for this client yet.</p> : (
          <ul className="divide-y divide-slate-100">
            {approvals.slice(0, 8).map((a) => (
              <li key={a.id} className="flex items-center justify-between gap-3 px-5 py-3 text-sm">
                <span className="min-w-0"><span className="font-medium">{a.title}</span><span className="block text-xs text-slate-500">{nameOf(a.agent_id)} · {timeAgo(a.created_at)}</span></span>
                <span className="badge bg-slate-100 text-slate-700">{a.status}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}

