import { useState, type FormEvent, type ReactNode } from 'react'
import { MapPin, Plus, Sparkles, Trash2 } from 'lucide-react'
import { DEPARTMENTS, SERVICE_AGENTS, type Department } from '../../config/agents'
import { useAgents } from '../../lib/agents'
import { usePreferences } from '../../lib/preferences'
import {
  PSYCHOLOGY_LABELS,
  SERVICE_LABELS,
  type Location,
  type Project,
  type ProjectInput,
  type ProjectStatus,
  type PsychologyCategory,
  type PsychologyPoint,
  type ServiceType,
} from '../../lib/types'
import { ErrorNote } from '../../components/ui'

const SOURCES = ['Google reviews', 'Competitor reviews', 'Call notes', 'WhatsApp chats', 'Search queries', 'Sales team', 'Client interview', 'Survey', 'Assumption']

interface Props {
  clientId: string
  locations: Location[]
  initial?: Project
  onSave: (input: ProjectInput) => Promise<void>
  onCancel: () => void
  onAddLocation: (city: string, region: string) => Promise<Location>
}

export default function ProjectEditor({ clientId, locations, initial, onSave, onCancel, onAddLocation }: Props) {
  const { agents } = useAgents()
  const { useNicknames } = usePreferences()

  const [name, setName] = useState(initial?.name ?? '')
  const [status, setStatus] = useState<ProjectStatus>(initial?.status ?? 'active')
  const [startDate, setStartDate] = useState(initial?.start_date ?? '')
  const [budget, setBudget] = useState(initial ? String(initial.monthly_budget) : '')
  const [goal, setGoal] = useState(initial?.goal ?? '')
  const [kpi, setKpi] = useState(initial?.kpi ?? '')
  const [audience, setAudience] = useState(initial?.target_audience ?? '')
  const [services, setServices] = useState<ServiceType[]>(initial?.services ?? [])
  const [locationIds, setLocationIds] = useState<string[]>(initial?.target_location_ids ?? [])
  const [agentIds, setAgentIds] = useState<string[]>(initial?.agent_ids ?? ['project-manager'])
  const [points, setPoints] = useState<PsychologyPoint[]>(initial?.psychology ?? [])
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const toggle = <T,>(list: T[], item: T) => (list.includes(item) ? list.filter((x) => x !== item) : [...list, item])

  const suggestAgents = () => {
    const suggested = new Set(agentIds)
    suggested.add('project-manager')
    services.forEach((s) => SERVICE_AGENTS[s]?.forEach((id) => suggested.add(id)))
    setAgentIds([...suggested].filter((id) => agents.some((a) => a.id === id)))
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    if (!name.trim()) return setError('Enter a project name.')
    if (services.length === 0) return setError('Pick at least one service.')
    const amount = Number(budget || 0)
    if (Number.isNaN(amount) || amount < 0) return setError('Monthly budget must be a positive number.')
    if (agentIds.length === 0) return setError('Assign at least one agent.')
    setBusy(true)
    try {
      await onSave({
        client_id: clientId,
        name: name.trim(),
        status,
        start_date: startDate || null,
        monthly_budget: amount,
        goal: goal.trim(),
        kpi: kpi.trim(),
        target_audience: audience.trim(),
        services,
        target_location_ids: locationIds,
        agent_ids: agentIds,
        psychology: points,
      })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save the project.')
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className="space-y-6 border-b border-slate-100 bg-slate-50/60 p-5" noValidate>
      {/* Basics */}
      <Section title="Basics">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="label" htmlFor="p-name">Project name *</label>
            <input id="p-name" className="input" value={name} onChange={(e) => { setName(e.target.value); setError(null) }} />
          </div>
          <div>
            <label className="label" htmlFor="p-status">Status</label>
            <select id="p-status" className="input" value={status} onChange={(e) => setStatus(e.target.value as ProjectStatus)}>
              <option value="active">Active</option>
              <option value="paused">Paused</option>
              <option value="completed">Completed</option>
            </select>
          </div>
          <div>
            <label className="label" htmlFor="p-start">Start date</label>
            <input id="p-start" type="date" className="input" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
          </div>
          <div>
            <label className="label" htmlFor="p-budget">Monthly budget (₹)</label>
            <input id="p-budget" className="input" inputMode="numeric" value={budget} onChange={(e) => { setBudget(e.target.value); setError(null) }} />
          </div>
          <div>
            <label className="label" htmlFor="p-kpi">Main KPI</label>
            <input id="p-kpi" className="input" placeholder="e.g. Cost per lead under ₹500" value={kpi} onChange={(e) => setKpi(e.target.value)} />
          </div>
          <div className="sm:col-span-2">
            <label className="label" htmlFor="p-goal">Goal</label>
            <input id="p-goal" className="input" placeholder="e.g. 30% more bookings in Pune by March" value={goal} onChange={(e) => setGoal(e.target.value)} />
          </div>
          <div className="sm:col-span-2">
            <label className="label" htmlFor="p-aud">Target audience</label>
            <textarea id="p-aud" rows={2} className="input" placeholder="Who are we trying to reach? Age, situation, what they search for…" value={audience} onChange={(e) => setAudience(e.target.value)} />
          </div>
        </div>
      </Section>

      {/* Services */}
      <Section title="Services *">
        <div className="flex flex-wrap gap-2">
          {(Object.keys(SERVICE_LABELS) as ServiceType[]).map((s) => (
            <Pill key={s} on={services.includes(s)} onClick={() => { setServices(toggle(services, s)); setError(null) }}>
              {SERVICE_LABELS[s]}
            </Pill>
          ))}
        </div>
      </Section>

      {/* Target locations */}
      <Section
        title="Target locations"
        hint={locations.length > 0 ? `${locationIds.length} of ${locations.length} selected` : undefined}
        action={
          locations.length > 1 && (
            <button type="button" className="text-xs font-medium text-indigo-600 hover:underline" onClick={() => setLocationIds(locationIds.length === locations.length ? [] : locations.map((l) => l.id))}>
              {locationIds.length === locations.length ? 'Clear all' : 'Select all'}
            </button>
          )
        }
      >
        {locations.length === 0 && <p className="mb-2 text-sm text-slate-500">This client has no locations yet. Add one below.</p>}
        <div className="flex flex-wrap gap-2">
          {locations.map((l) => (
            <Pill key={l.id} on={locationIds.includes(l.id)} onClick={() => setLocationIds(toggle(locationIds, l.id))}>
              <MapPin className="h-3 w-3" aria-hidden="true" /> {l.city}
              {l.region ? <span className="opacity-70">, {l.region}</span> : null}
            </Pill>
          ))}
        </div>
        <QuickAddLocation
          onAdd={async (city, region) => {
            const loc = await onAddLocation(city, region)
            setLocationIds((cur) => [...cur, loc.id])
          }}
        />
      </Section>

      {/* Agents */}
      <Section
        title="Assigned agents *"
        hint={`${agentIds.length} selected`}
        action={
          <button type="button" onClick={suggestAgents} disabled={services.length === 0} className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:underline disabled:cursor-not-allowed disabled:text-slate-400 disabled:no-underline">
            <Sparkles className="h-3.5 w-3.5" /> Suggest for selected services
          </button>
        }
      >
        <div className="space-y-3">
          {(Object.keys(DEPARTMENTS) as Department[]).map((d) => {
            const list = agents.filter((a) => a.department === d)
            if (list.length === 0) return null
            return (
              <div key={d}>
                <p className="mb-1.5 text-xs font-medium uppercase tracking-wide text-slate-500">{DEPARTMENTS[d].label}</p>
                <div className="flex flex-wrap gap-2">
                  {list.map((a) => (
                    <Pill key={a.id} on={agentIds.includes(a.id)} onClick={() => { setAgentIds(toggle(agentIds, a.id)); setError(null) }} title={a.description}>
                      {useNicknames ? a.displayName : a.roleTitle}
                      {useNicknames && <span className="opacity-60">· {a.roleTitle}</span>}
                      {a.status === 'planned' && <span className="opacity-60">(planned)</span>}
                    </Pill>
                  ))}
                </div>
              </div>
            )
          })}
        </div>
      </Section>

      {/* Psychology */}
      <Section title="Audience psychology" hint="Real customer insights the agents use when writing ads, pages and content.">
        <PsychologyEditor points={points} onChange={setPoints} />
      </Section>

      <ErrorNote message={error} />
      <div className="flex gap-2">
        <button className="btn-primary" disabled={busy}>{busy ? 'Saving…' : initial ? 'Save changes' : 'Create project'}</button>
        <button type="button" className="btn-secondary" onClick={onCancel}>Cancel</button>
      </div>
    </form>
  )
}

function Section({ title, hint, action, children }: { title: string; hint?: string; action?: ReactNode; children: ReactNode }) {
  return (
    <fieldset className="rounded-xl border border-slate-200 bg-white p-4">
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
        <div className="flex flex-wrap items-baseline gap-2">
          <legend className="text-sm font-semibold text-slate-900">{title}</legend>
          {hint && <span className="text-xs text-slate-500">{hint}</span>}
        </div>
        {action}
      </div>
      {children}
    </fieldset>
  )
}

function Pill({ on, onClick, children, title }: { on: boolean; onClick: () => void; children: ReactNode; title?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={title}
      aria-pressed={on}
      className={`inline-flex items-center gap-1 rounded-full border px-3 py-1 text-xs font-medium transition ${
        on ? 'border-indigo-300 bg-indigo-50 text-indigo-700' : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
      }`}
    >
      {children}
    </button>
  )
}

function QuickAddLocation({ onAdd }: { onAdd: (city: string, region: string) => Promise<void> }) {
  const [open, setOpen] = useState(false)
  const [city, setCity] = useState('')
  const [region, setRegion] = useState('')
  const [error, setError] = useState<string | null>(null)

  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:underline">
        <Plus className="h-3.5 w-3.5" /> Add a new location
      </button>
    )
  }

  const add = async () => {
    if (!city.trim()) return setError('Enter the city.')
    try {
      await onAdd(city.trim(), region.trim())
      setCity(''); setRegion(''); setOpen(false); setError(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not add location.')
    }
  }

  return (
    <div className="mt-3 space-y-2">
      <div className="flex flex-wrap gap-2">
        <input className="input max-w-[12rem]" placeholder="City *" aria-label="City" value={city} onChange={(e) => { setCity(e.target.value); setError(null) }} />
        <input className="input max-w-[12rem]" placeholder="State / region" aria-label="State or region" value={region} onChange={(e) => setRegion(e.target.value)} />
        <button type="button" className="btn-secondary" onClick={add}>Add</button>
        <button type="button" className="btn-secondary" onClick={() => setOpen(false)}>Cancel</button>
      </div>
      <ErrorNote message={error} />
    </div>
  )
}

function PsychologyEditor({ points, onChange }: { points: PsychologyPoint[]; onChange: (p: PsychologyPoint[]) => void }) {
  const [category, setCategory] = useState<PsychologyCategory>('pain')
  const [text, setText] = useState('')
  const [source, setSource] = useState('')
  const [error, setError] = useState<string | null>(null)

  const add = () => {
    if (!text.trim()) return setError('Write the insight first.')
    onChange([
      ...points,
      { id: crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2), category, text: text.trim(), source: source.trim() || 'Assumption' },
    ])
    setText('')
    setError(null)
  }

  const categories = Object.keys(PSYCHOLOGY_LABELS) as PsychologyCategory[]

  return (
    <div>
      {points.length > 0 && (
        <ul className="mb-4 space-y-2">
          {points.map((p) => (
            <li key={p.id} className="flex items-start gap-2 rounded-lg border border-slate-200 px-3 py-2">
              <span className={`badge shrink-0 border ${PSYCHOLOGY_LABELS[p.category].style}`}>{PSYCHOLOGY_LABELS[p.category].label}</span>
              <div className="min-w-0 flex-1">
                <p className="text-sm">{p.text}</p>
                <p className="text-xs text-slate-500">Source: {p.source}</p>
              </div>
              <button type="button" className="p-1 text-slate-400 hover:text-red-600" aria-label={`Remove "${p.text}"`} onClick={() => onChange(points.filter((x) => x.id !== p.id))}>
                <Trash2 className="h-4 w-4" />
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="grid gap-2 md:grid-cols-[10rem_1fr_11rem_auto]">
        <select className="input" aria-label="Insight type" value={category} onChange={(e) => setCategory(e.target.value as PsychologyCategory)}>
          {categories.map((c) => <option key={c} value={c}>{PSYCHOLOGY_LABELS[c].label}</option>)}
        </select>
        <input
          className="input"
          aria-label="Insight"
          placeholder={PSYCHOLOGY_LABELS[category].hint}
          value={text}
          onChange={(e) => { setText(e.target.value); setError(null) }}
          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); add() } }}
        />
        <input className="input" aria-label="Source" placeholder="Source (e.g. reviews)" list="psych-sources" value={source} onChange={(e) => setSource(e.target.value)} />
        <datalist id="psych-sources">{SOURCES.map((s) => <option key={s} value={s} />)}</datalist>
        <button type="button" className="btn-secondary" onClick={add}><Plus className="h-4 w-4" /> Add point</button>
      </div>
      <div className="mt-2"><ErrorNote message={error} /></div>
      <p className="mt-2 text-xs text-slate-500">
        Tip: use customers' own words from reviews, calls and searches. Mark guesses as "Assumption" so agents test them instead of treating them as facts.
      </p>
    </div>
  )
}
