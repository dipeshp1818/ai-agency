import { useMemo, useState, type FormEvent, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { MapPin, Pencil, Plus, Search, Send, Trash2 } from 'lucide-react'
import { api } from '../../lib/data'
import { useAsync } from '../../lib/useAsync'
import { useAuth } from '../../lib/auth'
import { PSYCHOLOGY_LABELS, SERVICE_LABELS, type ClientStatus, type Location, type Project, type PsychologyCategory } from '../../lib/types'
import { useAgents } from '../../lib/agents'
import { clientHealth, loadWorkspace } from '../../lib/insights'
import ProjectEditor from './ProjectEditor'
import ProjectConnections from './ProjectConnections'
import { EmptyState, ErrorNote, PageHeader, Spinner } from '../../components/ui'
import { formatINR, initials } from '../../lib/format'

export const STATUS_STYLE: Record<ClientStatus, string> = {
  active: 'bg-emerald-50 text-emerald-700',
  onboarding: 'bg-sky-50 text-sky-700',
  paused: 'bg-slate-100 text-slate-600',
}

export const healthColor = (score: number) => (score >= 80 ? 'text-emerald-700' : score >= 50 ? 'text-amber-700' : 'text-red-700')
export const healthBar = (score: number) => (score >= 80 ? 'bg-emerald-500' : score >= 50 ? 'bg-amber-500' : 'bg-red-500')

/** All clients as cards with health score. Click a client to open its page. */
export default function ClientsPage() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [showAdd, setShowAdd] = useState(false)
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState<'all' | ClientStatus>('all')
  const { data, loading, error } = useAsync(() => loadWorkspace())

  const clients = useMemo(() => {
    const q = query.trim().toLowerCase()
    return (data?.clients ?? []).filter(
      (c) => (status === 'all' || c.status === status) && (!q || c.name.toLowerCase().includes(q) || c.industry.toLowerCase().includes(q)),
    )
  }, [data, query, status])

  return (
    <>
      <PageHeader
        title="Clients"
        subtitle="Every client with its health, projects, team and agents."
        actions={<button className="btn-primary" onClick={() => setShowAdd((v) => !v)}><Plus className="h-4 w-4" /> Add client</button>}
      />

      {showAdd && (
        <AddClientForm
          onCancel={() => setShowAdd(false)}
          onSaved={async (id, name) => {
            await api.activity.log(user?.fullName ?? 'Team', `Added client ${name}`)
            navigate(`/clients/${id}`)
          }}
        />
      )}

      <div className="mb-4 flex flex-wrap gap-2">
        <div className="relative min-w-[14rem] flex-1">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" aria-hidden="true" />
          <input className="input pl-9" placeholder="Search clients" aria-label="Search clients" value={query} onChange={(e) => setQuery(e.target.value)} />
        </div>
        <select className="input w-auto" aria-label="Status" value={status} onChange={(e) => setStatus(e.target.value as typeof status)}>
          <option value="all">All statuses</option>
          <option value="active">Active</option>
          <option value="onboarding">Onboarding</option>
          <option value="paused">Paused</option>
        </select>
      </div>

      {loading && <Spinner />}
      <ErrorNote message={error} />

      {data && data.clients.length === 0 && !showAdd && (
        <EmptyState
          title="No clients yet"
          text="Add your first client to start assigning projects, people and agents."
          action={<button className="btn-primary" onClick={() => setShowAdd(true)}><Plus className="h-4 w-4" /> Add client</button>}
        />
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {data && clients.map((c) => {
          const h = clientHealth(c.id, data, c)
          const projects = data.projects.filter((p) => p.client_id === c.id)
          const services = [...new Set(projects.flatMap((p) => p.services))]
          const open = data.tasks.filter((t) => t.client_id === c.id && t.status !== 'done').length
          return (
            <Link key={c.id} to={`/clients/${c.id}`} className="card flex flex-col p-5 transition hover:border-indigo-300">
              <div className="flex items-start gap-3">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-slate-100 text-sm font-semibold text-slate-700">{initials(c.name)}</span>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">{c.name}</p>
                  <p className="truncate text-xs text-slate-500">{c.industry || 'No industry set'}</p>
                </div>
                <span className={`badge ${STATUS_STYLE[c.status]}`}>{c.status}</span>
              </div>
              <div className="mt-4">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-500">Health</span>
                  <span className={`font-semibold ${healthColor(h.score)}`}>{h.score}/100 · {h.label}</span>
                </div>
                <div className="mt-1 h-1.5 rounded-full bg-slate-100"><div className={`h-1.5 rounded-full ${healthBar(h.score)}`} style={{ width: `${h.score}%` }} /></div>
              </div>
              <div className="mt-3 flex flex-wrap gap-1">
                {services.slice(0, 4).map((s) => <span key={s} className="badge bg-slate-100 text-slate-700">{SERVICE_LABELS[s] ?? s}</span>)}
                {services.length > 4 && <span className="badge bg-slate-100 text-slate-600">+{services.length - 4}</span>}
              </div>
              <p className="mt-3 text-xs text-slate-500">{projects.length} project{projects.length === 1 ? '' : 's'} · {open} open task{open === 1 ? '' : 's'}</p>
            </Link>
          )
        })}
      </div>
    </>
  )
}

function AddClientForm({ onCancel, onSaved }: { onCancel: () => void; onSaved: (id: string, name: string) => void }) {
  const [name, setName] = useState('')
  const [industry, setIndustry] = useState('')
  const [website, setWebsite] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!name.trim()) {
      setError('Enter the client name.')
      return
    }
    setBusy(true)
    try {
      const c = await api.clients.create({ name: name.trim(), industry: industry.trim(), website: website.trim(), status: 'onboarding' })
      onSaved(c.id, c.name)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save client.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className="card mb-6 grid gap-4 p-5 sm:grid-cols-3" noValidate>
      <div>
        <label className="label" htmlFor="c-name">Client name *</label>
        <input id="c-name" className="input" value={name} onChange={(e) => { setName(e.target.value); setError(null) }} />
      </div>
      <div>
        <label className="label" htmlFor="c-ind">Industry</label>
        <input id="c-ind" className="input" placeholder="e.g. Healthcare" value={industry} onChange={(e) => setIndustry(e.target.value)} />
      </div>
      <div>
        <label className="label" htmlFor="c-web">Website</label>
        <input id="c-web" className="input" placeholder="https://" value={website} onChange={(e) => setWebsite(e.target.value)} />
      </div>
      <div className="sm:col-span-3"><ErrorNote message={error} /></div>
      <div className="flex gap-2 sm:col-span-3">
        <button className="btn-primary" disabled={busy}>{busy ? 'Saving…' : 'Save client'}</button>
        <button type="button" className="btn-secondary" onClick={onCancel}>Cancel</button>
      </div>
    </form>
  )
}

/** Projects + locations of one client (used as the "Projects" tab on the client page). */
export function ClientProjectsTab({ clientId, clientName }: { clientId: string; clientName: string }) {
  const { data, loading, error, reload } = useAsync(async () => {
    const [projects, locations] = await Promise.all([api.projects.list(clientId), api.locations.list(clientId)])
    return { projects, locations }
  }, [clientId])

  return (
    <div className="space-y-6">
      {loading && <Spinner />}
      <ErrorNote message={error} />
      {data && (
        <>
          <ProjectsSection clientId={clientId} clientName={clientName} projects={data.projects} locations={data.locations} onChange={reload} />
          <LocationsSection clientId={clientId} locations={data.locations} onChange={reload} />
        </>
      )}
    </div>
  )
}

function ProjectsSection({ clientId, clientName, projects, locations, onChange }: {
  clientId: string
  clientName: string
  projects: Project[]
  locations: Location[]
  onChange: () => void
}) {
  const { user } = useAuth()
  const [editing, setEditing] = useState<'new' | string | null>(null)

  const addLocation = async (city: string, region: string) => {
    const loc = await api.locations.create({ client_id: clientId, city, region, gbp_profile: '' })
    onChange()
    return loc
  }

  return (
    <section className="card">
      <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
        <h3 className="font-semibold">Projects</h3>
        {editing !== 'new' && (
          <button className="btn-secondary" onClick={() => setEditing('new')}><Plus className="h-4 w-4" /> Add project</button>
        )}
      </div>

      {editing === 'new' && (
        <ProjectEditor
          clientId={clientId}
          locations={locations}
          onAddLocation={addLocation}
          onCancel={() => setEditing(null)}
          onSave={async (input) => {
            await api.projects.create(input)
            await api.activity.log(user?.fullName ?? 'Team', `Created project ${input.name} for ${clientName}`)
            setEditing(null)
            onChange()
          }}
        />
      )}

      {projects.length === 0 && editing !== 'new' ? (
        <p className="px-5 py-6 text-sm text-slate-500">No projects yet.</p>
      ) : (
        <ul className="divide-y divide-slate-100">
          {projects.map((p) =>
            editing === p.id ? (
              <li key={p.id}>
                <ProjectEditor
                  clientId={clientId}
                  locations={locations}
                  initial={p}
                  onAddLocation={addLocation}
                  onCancel={() => setEditing(null)}
                  onSave={async (input) => {
                    await api.projects.update(p.id, input)
                    await api.activity.log(user?.fullName ?? 'Team', `Updated project ${input.name}`)
                    setEditing(null)
                    onChange()
                  }}
                />
              </li>
            ) : (
              <ProjectCard
                key={p.id}
                project={p}
                clientId={clientId}
                locations={locations}
                onEdit={() => setEditing(p.id)}
                onDelete={async () => {
                  if (!window.confirm(`Move project ${p.name} to Trash? You can restore it from the Trash page.`)) return
                  await api.projects.remove(p.id)
                  onChange()
                }}
              />
            ),
          )}
        </ul>
      )}
    </section>
  )
}

function ProjectCard({ project: p, clientId, locations, onEdit, onDelete }: {
  project: Project
  clientId: string
  locations: Location[]
  onEdit: () => void
  onDelete: () => void
}) {
  const { nameOf } = useAgents()
  const [showPsych, setShowPsych] = useState(false)
  const targetLocs = locations.filter((l) => p.target_location_ids.includes(l.id))
  const counts = (Object.keys(PSYCHOLOGY_LABELS) as PsychologyCategory[])
    .map((c) => ({ c, n: p.psychology.filter((x) => x.category === c).length }))
    .filter((x) => x.n > 0)

  return (
    <li className="px-5 py-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <p className="font-medium">{p.name}</p>
            <span className={`badge ${p.status === 'active' ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'}`}>{p.status}</span>
          </div>
          {p.goal && <p className="mt-0.5 text-sm text-slate-600">{p.goal}</p>}
          <p className="mt-0.5 text-xs text-slate-500">
            {formatINR(p.monthly_budget)}/mo{p.kpi && ` · KPI: ${p.kpi}`}{p.start_date && ` · since ${p.start_date}`}
          </p>
        </div>
        <div className="flex items-center gap-1">
          <Link to={`/agents?client=${clientId}&project=${p.id}`} className="btn-secondary px-2.5 py-1.5 text-xs" title="Give an agent a task for this project">
            <Send className="h-3.5 w-3.5" /> Run agent
          </Link>
          <button className="p-1.5 text-slate-400 hover:text-indigo-600" aria-label={`Edit project ${p.name}`} onClick={onEdit}><Pencil className="h-4 w-4" /></button>
          <button className="p-1.5 text-slate-400 hover:text-red-600" aria-label={`Delete project ${p.name}`} onClick={onDelete}><Trash2 className="h-4 w-4" /></button>
        </div>
      </div>

      <dl className="mt-3 space-y-2 text-sm">
        <Row label="Services">
          {p.services.map((s) => <span key={s} className="badge bg-slate-100 text-slate-700">{SERVICE_LABELS[s] ?? s}</span>)}
        </Row>
        <Row label="Locations">
          {targetLocs.length === 0 ? <span className="text-xs text-slate-400">None selected</span> :
            targetLocs.map((l) => <span key={l.id} className="badge bg-sky-50 text-sky-700"><MapPin className="mr-1 h-3 w-3" />{l.city}</span>)}
        </Row>
        <Row label={p.agent_mode === 'manual' ? 'Agents (manual)' : 'Agents (auto)'}>
          {p.agent_ids.length === 0 ? <span className="text-xs text-slate-400">None assigned</span> :
            p.agent_ids.map((id) => <span key={id} className="badge bg-indigo-50 text-indigo-700">{nameOf(id)}</span>)}
        </Row>
        {p.target_audience && <Row label="Audience"><span className="text-slate-700">{p.target_audience}</span></Row>}
        <Row label="Psychology">
          {p.psychology.length === 0 ? <span className="text-xs text-slate-400">No insights yet. Edit the project to add them.</span> : (
            <>
              {counts.map(({ c, n }) => (
                <span key={c} className={`badge border ${PSYCHOLOGY_LABELS[c].style}`}>{n} {PSYCHOLOGY_LABELS[c].label.toLowerCase()}{n > 1 ? 's' : ''}</span>
              ))}
              <button className="text-xs font-medium text-indigo-600 hover:underline" onClick={() => setShowPsych((v) => !v)}>
                {showPsych ? 'Hide' : 'Show'}
              </button>
            </>
          )}
        </Row>
      </dl>

      {showPsych && (
        <ul className="mt-3 space-y-1.5 rounded-lg bg-slate-50 p-3">
          {p.psychology.map((x) => (
            <li key={x.id} className="flex items-start gap-2 text-sm">
              <span className={`badge shrink-0 border ${PSYCHOLOGY_LABELS[x.category].style}`}>{PSYCHOLOGY_LABELS[x.category].label}</span>
              <span>{x.text} <span className="text-xs text-slate-500">({x.source})</span></span>
            </li>
          ))}
        </ul>
      )}

      <ProjectConnections clientId={clientId} projectId={p.id} projectName={p.name} locations={locations} />
    </li>
  )
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex gap-3">
      <dt className="w-28 shrink-0 text-xs font-medium uppercase tracking-wide text-slate-500 pt-0.5">{label}</dt>
      <dd className="flex flex-wrap items-center gap-1.5">{children}</dd>
    </div>
  )
}

function LocationsSection({ clientId, locations, onChange }: { clientId: string; locations: Awaited<ReturnType<typeof api.locations.list>>; onChange: () => void }) {
  const [open, setOpen] = useState(false)
  const [city, setCity] = useState('')
  const [region, setRegion] = useState('')
  const [gbp, setGbp] = useState('')
  const [error, setError] = useState<string | null>(null)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!city.trim()) return setError('Enter the city.')
    try {
      await api.locations.create({ client_id: clientId, city: city.trim(), region: region.trim(), gbp_profile: gbp.trim() })
      setOpen(false); setCity(''); setRegion(''); setGbp(''); setError(null)
      onChange()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save location.')
    }
  }

  return (
    <section className="card">
      <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
        <h3 className="font-semibold">Locations</h3>
        <button className="btn-secondary" onClick={() => setOpen((v) => !v)}><Plus className="h-4 w-4" /> Add location</button>
      </div>

      {open && (
        <form onSubmit={submit} className="grid gap-4 border-b border-slate-100 p-5 sm:grid-cols-3" noValidate>
          <div>
            <label className="label" htmlFor="l-city">City *</label>
            <input id="l-city" className="input" value={city} onChange={(e) => { setCity(e.target.value); setError(null) }} />
          </div>
          <div>
            <label className="label" htmlFor="l-region">State / region</label>
            <input id="l-region" className="input" value={region} onChange={(e) => setRegion(e.target.value)} />
          </div>
          <div>
            <label className="label" htmlFor="l-gbp">Google Business Profile</label>
            <input id="l-gbp" className="input" placeholder="Profile name" value={gbp} onChange={(e) => setGbp(e.target.value)} />
          </div>
          <div className="sm:col-span-3"><ErrorNote message={error} /></div>
          <div className="flex gap-2 sm:col-span-3">
            <button className="btn-primary">Save location</button>
            <button type="button" className="btn-secondary" onClick={() => setOpen(false)}>Cancel</button>
          </div>
        </form>
      )}

      {locations.length === 0 ? (
        <p className="px-5 py-6 text-sm text-slate-500">No locations yet.</p>
      ) : (
        <ul className="divide-y divide-slate-100">
          {locations.map((l) => (
            <li key={l.id} className="flex items-center justify-between gap-3 px-5 py-3">
              <div className="flex items-center gap-3">
                <MapPin className="h-4 w-4 text-slate-400" aria-hidden="true" />
                <div>
                  <p className="text-sm font-medium">{l.city}{l.region ? `, ${l.region}` : ''}</p>
                  <p className="text-xs text-slate-500">{l.gbp_profile || 'No Business Profile linked'}</p>
                </div>
              </div>
              <button
                className="p-1 text-slate-400 hover:text-red-600"
                aria-label={`Delete location ${l.city}`}
                onClick={async () => { if (window.confirm(`Move location ${l.city} to Trash? You can restore it from the Trash page.`)) { await api.locations.remove(l.id); onChange() } }}
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
