import { useState, type FormEvent } from 'react'
import { useSearchParams } from 'react-router-dom'
import { ExternalLink, MapPin, Plus, Trash2 } from 'lucide-react'
import { api } from '../../lib/data'
import { useAsync } from '../../lib/useAsync'
import { useAuth } from '../../lib/auth'
import { SERVICE_LABELS, type ClientStatus, type ServiceType } from '../../lib/types'
import { EmptyState, ErrorNote, PageHeader, Spinner } from '../../components/ui'
import { formatINR } from '../../lib/format'

const STATUS_STYLE: Record<ClientStatus, string> = {
  active: 'bg-emerald-50 text-emerald-700',
  onboarding: 'bg-sky-50 text-sky-700',
  paused: 'bg-slate-100 text-slate-600',
}

export default function ClientsPage() {
  const { user } = useAuth()
  const [params, setParams] = useSearchParams()
  const [showAdd, setShowAdd] = useState(false)
  const { data: clients, loading, error, reload } = useAsync(() => api.clients.list())

  const selectedId = params.get('id') ?? clients?.[0]?.id ?? null
  const selected = clients?.find((c) => c.id === selectedId) ?? null

  return (
    <>
      <PageHeader
        title="Clients"
        subtitle="Every client, its projects, services and locations."
        actions={
          <button className="btn-primary" onClick={() => setShowAdd((v) => !v)}>
            <Plus className="h-4 w-4" /> Add client
          </button>
        }
      />

      {showAdd && (
        <AddClientForm
          onCancel={() => setShowAdd(false)}
          onSaved={async (id, name) => {
            setShowAdd(false)
            await api.activity.log(user?.fullName ?? 'Team', `Added client ${name}`)
            await reload()
            setParams({ id })
          }}
        />
      )}

      {loading && <Spinner />}
      <ErrorNote message={error} />

      {clients && clients.length === 0 && !showAdd && (
        <EmptyState
          title="No clients yet"
          text="Add your first client to start assigning agents."
          action={<button className="btn-primary" onClick={() => setShowAdd(true)}><Plus className="h-4 w-4" /> Add client</button>}
        />
      )}

      {clients && clients.length > 0 && (
        <div className="grid gap-6 lg:grid-cols-3">
          <ul className="card divide-y divide-slate-100 self-start">
            {clients.map((c) => (
              <li key={c.id}>
                <button
                  onClick={() => setParams({ id: c.id })}
                  className={`flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition ${
                    c.id === selectedId ? 'bg-indigo-50' : 'hover:bg-slate-50'
                  }`}
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{c.name}</p>
                    <p className="text-xs text-slate-500">{c.industry || 'No industry set'}</p>
                  </div>
                  <span className={`badge ${STATUS_STYLE[c.status]}`}>{c.status}</span>
                </button>
              </li>
            ))}
          </ul>

          <div className="lg:col-span-2">
            {selected && (
              <ClientDetail
                key={selected.id}
                clientId={selected.id}
                name={selected.name}
                industry={selected.industry}
                website={selected.website}
                status={selected.status}
                onStatusChange={async (status) => {
                  await api.clients.update(selected.id, { status })
                  await reload()
                }}
                onDeleted={async () => {
                  await api.activity.log(user?.fullName ?? 'Team', `Removed client ${selected.name}`)
                  setParams({})
                  await reload()
                }}
              />
            )}
          </div>
        </div>
      )}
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

interface DetailProps {
  clientId: string
  name: string
  industry: string
  website: string
  status: ClientStatus
  onStatusChange: (s: ClientStatus) => void
  onDeleted: () => void
}

function ClientDetail({ clientId, name, industry, website, status, onStatusChange, onDeleted }: DetailProps) {
  const { data, loading, error, reload } = useAsync(async () => {
    const [projects, locations] = await Promise.all([api.projects.list(clientId), api.locations.list(clientId)])
    return { projects, locations }
  }, [clientId])

  const remove = async () => {
    if (!window.confirm(`Delete ${name} and all its projects, locations and tasks?`)) return
    await api.clients.remove(clientId)
    onDeleted()
  }

  return (
    <div className="space-y-6">
      <section className="card p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold">{name}</h2>
            <p className="text-sm text-slate-500">{industry || 'No industry set'}</p>
            {website && (
              <a href={website} target="_blank" rel="noreferrer" className="mt-1 inline-flex items-center gap-1 text-sm text-indigo-600 hover:underline">
                {website.replace(/^https?:\/\//, '')} <ExternalLink className="h-3 w-3" />
              </a>
            )}
          </div>
          <div className="flex items-center gap-2">
            <select className="input w-auto" value={status} onChange={(e) => onStatusChange(e.target.value as ClientStatus)} aria-label="Client status">
              <option value="onboarding">Onboarding</option>
              <option value="active">Active</option>
              <option value="paused">Paused</option>
            </select>
            <button className="btn-danger" onClick={remove} aria-label="Delete client"><Trash2 className="h-4 w-4" /></button>
          </div>
        </div>
      </section>

      {loading && <Spinner />}
      <ErrorNote message={error} />

      {data && (
        <>
          <ProjectsSection clientId={clientId} projects={data.projects} onChange={reload} />
          <LocationsSection clientId={clientId} locations={data.locations} onChange={reload} />
        </>
      )}
    </div>
  )
}

function ProjectsSection({ clientId, projects, onChange }: { clientId: string; projects: Awaited<ReturnType<typeof api.projects.list>>; onChange: () => void }) {
  const [open, setOpen] = useState(false)
  const [name, setName] = useState('')
  const [goal, setGoal] = useState('')
  const [budget, setBudget] = useState('')
  const [services, setServices] = useState<ServiceType[]>(['google_ads'])
  const [error, setError] = useState<string | null>(null)

  const toggle = (s: ServiceType) => setServices((cur) => (cur.includes(s) ? cur.filter((x) => x !== s) : [...cur, s]))

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!name.trim()) return setError('Enter a project name.')
    if (services.length === 0) return setError('Pick at least one service.')
    const amount = Number(budget || 0)
    if (Number.isNaN(amount) || amount < 0) return setError('Budget must be a positive number.')
    try {
      await api.projects.create({ client_id: clientId, name: name.trim(), goal: goal.trim(), monthly_budget: amount, services })
      setOpen(false); setName(''); setGoal(''); setBudget(''); setError(null)
      onChange()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save project.')
    }
  }

  return (
    <section className="card">
      <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
        <h3 className="font-semibold">Projects</h3>
        <button className="btn-secondary" onClick={() => setOpen((v) => !v)}><Plus className="h-4 w-4" /> Add project</button>
      </div>

      {open && (
        <form onSubmit={submit} className="grid gap-4 border-b border-slate-100 p-5 sm:grid-cols-2" noValidate>
          <div>
            <label className="label" htmlFor="p-name">Project name *</label>
            <input id="p-name" className="input" value={name} onChange={(e) => { setName(e.target.value); setError(null) }} />
          </div>
          <div>
            <label className="label" htmlFor="p-budget">Monthly budget (₹)</label>
            <input id="p-budget" className="input" inputMode="numeric" value={budget} onChange={(e) => { setBudget(e.target.value); setError(null) }} />
          </div>
          <div className="sm:col-span-2">
            <label className="label" htmlFor="p-goal">Goal</label>
            <input id="p-goal" className="input" placeholder="e.g. 30% more bookings in Pune" value={goal} onChange={(e) => setGoal(e.target.value)} />
          </div>
          <fieldset className="sm:col-span-2">
            <legend className="label">Services *</legend>
            <div className="flex flex-wrap gap-2">
              {(Object.keys(SERVICE_LABELS) as ServiceType[]).map((s) => (
                <button
                  type="button"
                  key={s}
                  onClick={() => { toggle(s); setError(null) }}
                  className={`badge cursor-pointer border px-3 py-1 ${services.includes(s) ? 'border-indigo-300 bg-indigo-50 text-indigo-700' : 'border-slate-200 bg-white text-slate-600'}`}
                  aria-pressed={services.includes(s)}
                >
                  {SERVICE_LABELS[s]}
                </button>
              ))}
            </div>
          </fieldset>
          <div className="sm:col-span-2"><ErrorNote message={error} /></div>
          <div className="flex gap-2 sm:col-span-2">
            <button className="btn-primary">Save project</button>
            <button type="button" className="btn-secondary" onClick={() => setOpen(false)}>Cancel</button>
          </div>
        </form>
      )}

      {projects.length === 0 ? (
        <p className="px-5 py-6 text-sm text-slate-500">No projects yet.</p>
      ) : (
        <ul className="divide-y divide-slate-100">
          {projects.map((p) => (
            <li key={p.id} className="flex flex-wrap items-start justify-between gap-3 px-5 py-4">
              <div className="min-w-0">
                <p className="text-sm font-medium">{p.name}</p>
                {p.goal && <p className="mt-0.5 text-sm text-slate-500">{p.goal}</p>}
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {p.services.map((s) => (
                    <span key={s} className="badge bg-slate-100 text-slate-700">{SERVICE_LABELS[s] ?? s}</span>
                  ))}
                </div>
              </div>
              <div className="flex items-center gap-3">
                <span className="text-sm text-slate-600">{formatINR(p.monthly_budget)}/mo</span>
                <button
                  className="p-1 text-slate-400 hover:text-red-600"
                  aria-label={`Delete project ${p.name}`}
                  onClick={async () => { if (window.confirm(`Delete project ${p.name}?`)) { await api.projects.remove(p.id); onChange() } }}
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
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
                onClick={async () => { if (window.confirm(`Delete location ${l.city}?`)) { await api.locations.remove(l.id); onChange() } }}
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
