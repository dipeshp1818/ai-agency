import { useState, type FormEvent } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import RecordTable, { RecordForm, type ColumnDef, type FieldDef } from '../../components/RecordTable'
import TimeEntryForm, { formatMinutes } from '../../components/TimeEntryForm'
import { backlinksDb, collection, contentDb, documentsDb, goalsDb, keywordsDb, socialDb, team, timeDb, type Goal, type Row } from '../../lib/collections'
import { api } from '../../lib/data'
import { useAsync } from '../../lib/useAsync'
import { goalProgress, today } from '../../lib/insights'
import { ownerLabel, ownerOptions, parseOwner } from '../../lib/kpi'
import { useAgents } from '../../lib/agents'
import type { Location, Project } from '../../lib/types'
import ProjectConnections from './ProjectConnections'
import { EmptyState, ErrorNote, Spinner } from '../../components/ui'

const opts = (...values: string[]) => values.map((v) => ({ value: v, label: v.replace(/_/g, ' ').replace(/^\w/, (c) => c.toUpperCase()) }))
const statusBadge = (styles: Record<string, string>) => (row: Row) => (
  <span className={`badge ${styles[String(row.status)] ?? 'bg-slate-100 text-slate-700'}`}>{String(row.status).replace(/_/g, ' ')}</span>
)

// ---------- Performance vs Goals ----------
export function GoalsTab({ clientId, projects }: { clientId: string; projects: Project[] }) {
  const { data, loading, error, reload } = useAsync(() => goalsDb.list({ client_id: clientId }), [clientId])
  const { data: members } = useAsync(() => team.list().catch(() => []), [])
  const { agents, nameOf } = useAgents()
  const [adding, setAdding] = useState(false)
  const ownerOpts = ownerOptions(agents, members ?? [], nameOf)

  const fields: FieldDef[] = [
    { key: 'metric', label: 'Metric', type: 'text', required: true, placeholder: 'e.g. Leads, Organic clicks, Cost per lead' },
    { key: 'target', label: 'Target', type: 'number', required: true },
    { key: 'current_value', label: 'Current value', type: 'number' },
    { key: 'unit', label: 'Unit', type: 'text', placeholder: 'e.g. leads, ₹, %' },
    { key: 'direction', label: 'Better when', type: 'select', options: [{ value: 'up', label: 'Higher (e.g. leads)' }, { value: 'down', label: 'Lower (e.g. cost per lead)' }] },
    { key: 'period', label: 'Period', type: 'select', options: opts('monthly', 'quarterly', 'yearly') },
    { key: 'project_id', label: 'Project', type: 'project' },
    { key: 'owner_key', label: 'Responsible (agent or person)', type: 'select', options: ownerOpts },
  ]

  const updateValue = async (g: Goal, value: string) => {
    const n = Number(value)
    if (value === '' || Number.isNaN(n)) return
    await goalsDb.update(g.id, { current_value: n })
    await reload()
  }

  return (
    <section className="card">
      <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
        <h3 className="font-semibold">Performance vs goals</h3>
        {!adding && <button className="btn-secondary" onClick={() => setAdding(true)}><Plus className="h-4 w-4" /> Add goal</button>}
      </div>
      {adding && (
        <RecordForm
          fields={fields}
          projects={projects}
          initial={{ direction: 'up', period: 'monthly', current_value: 0 }}
          onCancel={() => setAdding(false)}
          onSave={async (v) => { const { owner_key, ...rest } = v; await goalsDb.create({ ...rest, ...parseOwner(String(owner_key ?? '')), client_id: clientId, current_value: (v.current_value as number) ?? 0 } as Partial<Goal>); setAdding(false); await reload() }}
        />
      )}
      {loading && <div className="p-5"><Spinner /></div>}
      <div className="px-5"><ErrorNote message={error} /></div>
      {data && data.length === 0 && !adding && <div className="p-5"><EmptyState title="No goals yet" text="Add the KPIs you promised this client, e.g. 120 leads per month or cost per lead under ₹500." /></div>}
      <ul className="divide-y divide-slate-100">
        {data?.map((g) => {
          const pct = goalProgress(g)
          const bar = pct >= 100 ? 'bg-emerald-500' : pct >= 70 ? 'bg-amber-500' : 'bg-red-500'
          return (
            <li key={g.id} className="px-5 py-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="font-medium">{g.metric}</p>
                  <p className="text-xs text-slate-500">
                    Target {g.target}{g.unit ? ` ${g.unit}` : ''} · {g.period} · {g.direction === 'down' ? 'lower is better' : 'higher is better'}
                    {g.project_id && ` · ${projects.find((p) => p.id === g.project_id)?.name ?? ''}`}
                  </p>
                  {g.owner && <p className="mt-1"><span className="badge bg-indigo-50 text-indigo-700">{g.owner_type === 'agent' ? '🤖 ' : ''}{ownerLabel(g, nameOf, members ?? [])}</span></p>}
                </div>
                <div className="flex items-center gap-2">
                  <label className="text-xs text-slate-500" htmlFor={`gv-${g.id}`}>Current</label>
                  <input id={`gv-${g.id}`} className="input w-24" inputMode="decimal" defaultValue={g.current_value} onBlur={(e) => updateValue(g, e.target.value)} />
                  <span className="w-14 text-right text-sm font-semibold">{pct}%</span>
                  <button className="p-1 text-slate-400 hover:text-red-600" aria-label={`Delete goal ${g.metric}`} onClick={async () => { if (window.confirm('Move this goal to Trash?')) { await goalsDb.remove(g.id); await reload() } }}>
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
              <div className="mt-2 h-2 rounded-full bg-slate-100"><div className={`h-2 rounded-full ${bar}`} style={{ width: `${Math.min(100, pct)}%` }} /></div>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

// ---------- Time ----------
export function TimeTab({ clientId }: { clientId: string }) {
  const monthStart = today().slice(0, 8) + '01'
  const { data, loading, error, reload } = useAsync(async () => {
    const [entries, members, tasks] = await Promise.all([timeDb.list({ client_id: clientId }, { orderBy: 'date' }), team.list().catch(() => []), api.projects.list(clientId)])
    return { entries, members, projects: tasks }
  }, [clientId])
  const [adding, setAdding] = useState(false)
  const name = (email: string) => data?.members.find((m) => m.email.toLowerCase() === email.toLowerCase())?.full_name || email
  const month = data?.entries.filter((e) => e.date >= monthStart) ?? []
  const total = month.reduce((s, e) => s + e.minutes, 0)
  const billable = month.filter((e) => e.billable).reduce((s, e) => s + e.minutes, 0)
  const byMember = Object.entries(month.reduce<Record<string, number>>((acc, e) => ({ ...acc, [e.member_email]: (acc[e.member_email] ?? 0) + e.minutes }), {})).sort((a, b) => b[1] - a[1])

  return (
    <div className="space-y-4">
      <div className="flex justify-end">{!adding && <button className="btn-primary" onClick={() => setAdding(true)}><Plus className="h-4 w-4" /> Log time</button>}</div>
      {adding && <TimeEntryForm clientId={clientId} onCancel={() => setAdding(false)} onSaved={async () => { setAdding(false); await reload() }} />}
      {loading && <Spinner />}
      <ErrorNote message={error} />
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="card p-4"><p className="text-xs text-slate-500">This month</p><p className="mt-1 text-2xl font-semibold">{formatMinutes(total)}</p></div>
        <div className="card p-4"><p className="text-xs text-slate-500">Billable</p><p className="mt-1 text-2xl font-semibold">{formatMinutes(billable)}</p></div>
        <div className="card p-4">
          <p className="text-xs text-slate-500">By person</p>
          <ul className="mt-1 space-y-0.5 text-sm">{byMember.length ? byMember.map(([e, m]) => <li key={e} className="flex justify-between"><span>{name(e)}</span><span>{formatMinutes(m)}</span></li>) : <li className="text-slate-400">No time yet</li>}</ul>
        </div>
      </div>
      <section className="card">
        <h3 className="border-b border-slate-100 px-5 py-4 font-semibold">Time entries</h3>
        {data && data.entries.length === 0 ? <p className="px-5 py-6 text-sm text-slate-500">No time logged for this client yet.</p> : (
          <ul className="divide-y divide-slate-100">
            {data?.entries.slice(0, 50).map((e) => (
              <li key={e.id} className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 text-sm">
                <span><span className="font-medium">{name(e.member_email)}</span> · {e.date}{e.note && ` · ${e.note}`}</span>
                <span className="flex items-center gap-3">{!e.billable && <span className="badge bg-slate-100 text-slate-600">non-billable</span>}<span className="font-medium">{formatMinutes(e.minutes)}</span></span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}

// ---------- Integrations (data connections per project) ----------
export function IntegrationsTab({ clientId, projects, locations }: { clientId: string; projects: Project[]; locations: Location[] }) {
  if (!projects.length) return <EmptyState title="No projects yet" text="Data connections belong to projects. Create a project first on the Projects tab." />
  return (
    <div className="space-y-4">
      {projects.map((p) => (
        <section key={p.id} className="card p-5">
          <h3 className="font-semibold">{p.name}</h3>
          <ProjectConnections clientId={clientId} projectId={p.id} projectName={p.name} locations={locations} />
        </section>
      ))}
    </div>
  )
}

// ---------- Simple record tabs ----------
const LINK_STATUS = { planned: 'bg-slate-100 text-slate-700', outreach: 'bg-sky-50 text-sky-700', live: 'bg-emerald-50 text-emerald-700', lost: 'bg-red-50 text-red-700' }
const CONTENT_STATUS = { idea: 'bg-slate-100 text-slate-700', brief: 'bg-sky-50 text-sky-700', drafting: 'bg-violet-50 text-violet-700', review: 'bg-amber-50 text-amber-700', approved: 'bg-emerald-50 text-emerald-700', published: 'bg-emerald-50 text-emerald-700', archived: 'bg-slate-100 text-slate-500' }
const POST_STATUS = { draft: 'bg-slate-100 text-slate-700', review: 'bg-amber-50 text-amber-700', approved: 'bg-sky-50 text-sky-700', scheduled: 'bg-violet-50 text-violet-700', published: 'bg-emerald-50 text-emerald-700' }

export function BacklinksTab({ clientId, projects }: { clientId: string; projects: Project[] }) {
  const fields: FieldDef[] = [
    { key: 'source_url', label: 'Linking page (source URL)', type: 'url', required: true, wide: true },
    { key: 'target_url', label: 'Points to (your page)', type: 'url' },
    { key: 'anchor_text', label: 'Anchor text', type: 'text' },
    { key: 'domain_authority', label: 'Domain authority', type: 'number' },
    { key: 'link_type', label: 'Link type', type: 'select', options: opts('dofollow', 'nofollow', 'ugc', 'sponsored') },
    { key: 'status', label: 'Status', type: 'select', options: opts('planned', 'outreach', 'live', 'lost') },
    { key: 'acquired_on', label: 'Acquired on', type: 'date' },
    { key: 'project_id', label: 'Project', type: 'project' },
  ]
  const columns: ColumnDef[] = [
    { key: 'source_url', label: 'Source' },
    { key: 'anchor_text', label: 'Anchor' },
    { key: 'domain_authority', label: 'DA' },
    { key: 'status', label: 'Status', render: statusBadge(LINK_STATUS) },
    { key: 'acquired_on', label: 'Acquired' },
  ]
  return <RecordTable title="Backlinks" addLabel="Add backlink" db={backlinksDb} clientId={clientId} projects={projects} fields={fields} columns={columns} defaults={{ status: 'planned', link_type: 'dofollow' }} emptyText="Track planned and live backlinks for this client." />
}

export function ContentTab({ clientId, projects }: { clientId: string; projects: Project[] }) {
  const fields: FieldDef[] = [
    { key: 'title', label: 'Title', type: 'text', required: true, wide: true },
    { key: 'type', label: 'Type', type: 'select', options: opts('article', 'brief', 'landing_page', 'ad_copy', 'social_post', 'gbp_post', 'email') },
    { key: 'status', label: 'Status', type: 'select', options: opts('idea', 'brief', 'drafting', 'review', 'approved', 'published', 'archived') },
    { key: 'assigned_agent_id', label: 'Agent (id, optional)', type: 'text', placeholder: 'e.g. writer' },
    { key: 'assigned_to', label: 'Person (email, optional)', type: 'text' },
    { key: 'due_date', label: 'Due date', type: 'date' },
    { key: 'published_url', label: 'Published URL', type: 'url' },
    { key: 'project_id', label: 'Project', type: 'project' },
    { key: 'body', label: 'Draft / notes', type: 'textarea' },
  ]
  const columns: ColumnDef[] = [
    { key: 'title', label: 'Title' },
    { key: 'type', label: 'Type', render: (r) => String(r.type).replace(/_/g, ' ') },
    { key: 'status', label: 'Status', render: statusBadge(CONTENT_STATUS) },
    { key: 'due_date', label: 'Due' },
    { key: 'published_url', label: 'Link' },
  ]
  return <RecordTable title="Content" addLabel="Add content" db={contentDb} clientId={clientId} projects={projects} fields={fields} columns={columns} defaults={{ type: 'article', status: 'idea' }} emptyText="Plan articles, landing pages, ad copy and posts from idea to published." />
}

export function SocialTab({ clientId, projects }: { clientId: string; projects: Project[] }) {
  const fields: FieldDef[] = [
    { key: 'platform', label: 'Platform', type: 'select', options: opts('instagram', 'facebook', 'linkedin', 'x', 'youtube', 'google_business_profile', 'threads') },
    { key: 'status', label: 'Status', type: 'select', options: opts('draft', 'review', 'approved', 'scheduled', 'published') },
    { key: 'scheduled_for', label: 'Scheduled for', type: 'datetime' },
    { key: 'post_url', label: 'Post URL', type: 'url' },
    { key: 'project_id', label: 'Project', type: 'project' },
    { key: 'content', label: 'Post text', type: 'textarea', required: true },
  ]
  const columns: ColumnDef[] = [
    { key: 'platform', label: 'Platform', render: (r) => String(r.platform).replace(/_/g, ' ') },
    { key: 'content', label: 'Post', render: (r) => <span className="line-clamp-2 max-w-md">{String(r.content)}</span> },
    { key: 'status', label: 'Status', render: statusBadge(POST_STATUS) },
    { key: 'scheduled_for', label: 'When' },
  ]
  return <RecordTable title="Social posts" addLabel="Add post" db={socialDb} clientId={clientId} projects={projects} fields={fields} columns={columns} defaults={{ platform: 'instagram', status: 'draft' }} emptyText="Draft, approve and schedule social posts for this client." />
}

export function DocumentsTab({ clientId, projects }: { clientId: string; projects: Project[] }) {
  const fields: FieldDef[] = [
    { key: 'title', label: 'Title', type: 'text', required: true },
    { key: 'doc_type', label: 'Type', type: 'select', options: opts('proposal', 'contract', 'brief', 'report', 'design', 'access_details', 'other') },
    { key: 'url', label: 'Link (Google Drive, Docs, Figma…)', type: 'url', wide: true },
    { key: 'project_id', label: 'Project', type: 'project' },
    { key: 'notes', label: 'Notes', type: 'textarea' },
  ]
  const columns: ColumnDef[] = [
    { key: 'title', label: 'Title' },
    { key: 'doc_type', label: 'Type', render: (r) => String(r.doc_type).replace(/_/g, ' ') },
    { key: 'url', label: 'Link' },
    { key: 'project_id', label: 'Project' },
  ]
  return (
    <div className="space-y-2">
      <RecordTable title="Documents" addLabel="Add document" db={documentsDb} clientId={clientId} projects={projects} fields={fields} columns={columns} defaults={{ doc_type: 'other' }} emptyText="Keep links to proposals, contracts, briefs and designs in one place." />
      <p className="text-xs text-slate-500">Store links only. Never paste passwords here; share logins through a password manager.</p>
    </div>
  )
}

// ---------- SEO (keywords + rankings) ----------
const rankingsDb = collection<Row>('keyword_rankings', false)

export function SeoTab({ clientId, projects }: { clientId: string; projects: Project[] }) {
  const { data: ranks, reload: reloadRanks } = useAsync(() => rankingsDb.list(undefined, { orderBy: 'date' }).catch(() => [] as Row[]), [clientId])
  const latest = (kwId: string) => {
    const r = (ranks ?? []).filter((x) => x.keyword_id === kwId).sort((a, b) => String(b.date).localeCompare(String(a.date)))
    return { now: r[0]?.position as number | null | undefined, before: r[1]?.position as number | null | undefined }
  }
  const fields: FieldDef[] = [
    { key: 'keyword', label: 'Keyword', type: 'text', required: true },
    { key: 'intent', label: 'Intent', type: 'select', options: opts('local', 'transactional', 'commercial', 'informational', 'navigational', 'unknown') },
    { key: 'cluster', label: 'Cluster / topic', type: 'text' },
    { key: 'target_url', label: 'Target page', type: 'url' },
    { key: 'project_id', label: 'Project', type: 'project' },
  ]
  const columns: ColumnDef[] = [
    { key: 'keyword', label: 'Keyword' },
    { key: 'intent', label: 'Intent' },
    {
      key: 'position',
      label: 'Position',
      render: (r) => {
        const { now, before } = latest(r.id)
        if (now == null) return <span className="text-slate-400">–</span>
        const diff = before != null ? before - now : 0
        return <span className="font-medium">{now}{diff !== 0 && <span className={`ml-1 text-xs ${diff > 0 ? 'text-emerald-700' : 'text-red-700'}`}>{diff > 0 ? `▲${diff}` : `▼${-diff}`}</span>}</span>
      },
    },
    { key: 'target_url', label: 'Target page' },
  ]
  return (
    <RecordTable
      title="Keywords"
      addLabel="Add keyword"
      db={keywordsDb}
      clientId={clientId}
      projects={projects}
      fields={fields}
      columns={columns}
      defaults={{ intent: 'local', is_tracked: true }}
      emptyText="Track the keywords this client wants to rank for, and log positions over time."
      extraActions={(row) => <LogRank keywordId={row.id} onSaved={reloadRanks} />}
    />
  )
}

function LogRank({ keywordId, onSaved }: { keywordId: string; onSaved: () => void }) {
  const [open, setOpen] = useState(false)
  const [pos, setPos] = useState('')
  const [err, setErr] = useState<string | null>(null)
  if (!open) return <button className="mr-1 text-xs font-medium text-indigo-600 hover:underline" onClick={() => setOpen(true)}>Log rank</button>
  const save = async (e: FormEvent) => {
    e.preventDefault()
    const n = Number(pos)
    if (!pos || Number.isNaN(n) || n < 1) return setErr('1+')
    try {
      await rankingsDb.create({ keyword_id: keywordId, date: today(), position: n, source: 'manual' } as Partial<Row>)
      setOpen(false); setPos(''); onSaved()
    } catch (er) {
      setErr(er instanceof Error ? er.message : 'Error')
    }
  }
  return (
    <form onSubmit={save} className="mr-1 inline-flex items-center gap-1">
      <input className="input w-16 px-2 py-1" aria-label="Position today" placeholder="#" value={pos} onChange={(e) => setPos(e.target.value)} />
      <button className="btn-secondary px-2 py-1 text-xs">Save</button>
      {err && <span className="text-xs text-red-700">{err}</span>}
    </form>
  )
}
