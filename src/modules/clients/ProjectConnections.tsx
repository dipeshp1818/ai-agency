import { useState, type FormEvent } from 'react'
import { Link2, MapPin, Plus, Trash2 } from 'lucide-react'
import { CONNECTORS } from '../../config/connectors'
import { api } from '../../lib/data'
import { useAsync } from '../../lib/useAsync'
import { useAuth } from '../../lib/auth'
import type { Location, ProjectConnection } from '../../lib/types'
import { ErrorNote, Spinner } from '../../components/ui'

const STATUS_STYLE: Record<ProjectConnection['status'], string> = {
  pending: 'bg-amber-50 text-amber-700',
  connected: 'bg-emerald-50 text-emerald-700',
  error: 'bg-red-50 text-red-700',
  disconnected: 'bg-slate-100 text-slate-600',
}

const connectorName = (id: string) => CONNECTORS.find((c) => c.id === id)?.name ?? id

/**
 * Data sources for ONE project: GA4 property, Search Console site, Google Business Profile (GMB),
 * Google Ads / Meta ad accounts, CRM and website. Agents working on this project use only these.
 * No passwords are stored here: just which account belongs to the project.
 */
export default function ProjectConnections({
  clientId,
  projectId,
  projectName,
  locations,
  onChange,
}: {
  clientId: string
  projectId: string
  projectName: string
  locations: Location[]
  onChange?: () => void
}) {
  const { user } = useAuth()
  const { data, loading, error, reload } = useAsync(() => api.connections.list(projectId), [projectId])
  const [open, setOpen] = useState(false)
  const [connectorId, setConnectorId] = useState(CONNECTORS[0]?.id ?? 'ga4')
  const [accountRef, setAccountRef] = useState('')
  const [label, setLabel] = useState('')
  const [locationId, setLocationId] = useState('')
  const [notes, setNotes] = useState('')
  const [formError, setFormError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const connector = CONNECTORS.find((c) => c.id === connectorId)
  const locName = (id: string | null) => locations.find((l) => l.id === id)?.city

  const add = async (e: FormEvent) => {
    e.preventDefault()
    if (!accountRef.trim()) return setFormError(`Enter the ${connector?.refLabel ?? 'account'}.`)
    setBusy(true)
    try {
      await api.connections.create({
        client_id: clientId,
        project_id: projectId,
        location_id: locationId || null,
        connector_id: connectorId,
        account_ref: accountRef.trim(),
        label: label.trim(),
        notes: notes.trim(),
      })
      await api.activity.log(user?.fullName ?? 'Team', `Linked ${connectorName(connectorId)} (${accountRef.trim()}) to project ${projectName}`)
      setAccountRef(''); setLabel(''); setNotes(''); setLocationId(''); setFormError(null); setOpen(false)
      await reload()
      onChange?.()
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Could not add the connection.')
    } finally {
      setBusy(false)
    }
  }

  const setStatus = async (c: ProjectConnection, status: ProjectConnection['status']) => {
    await api.connections.setStatus(c.id, status)
    await reload()
  }

  const remove = async (c: ProjectConnection) => {
    if (!window.confirm(`Move ${connectorName(c.connector_id)} (${c.account_ref}) to Trash? You can restore it from the Trash page.`)) return
    await api.connections.remove(c.id)
    await reload()
    onChange?.()
  }

  return (
    <div className="mt-3 rounded-lg border border-slate-200 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="flex items-center gap-1.5 text-sm font-medium">
          <Link2 className="h-4 w-4 text-slate-400" aria-hidden="true" /> Data connections
          {data && <span className="text-xs font-normal text-slate-500">({data.length})</span>}
        </p>
        {!open && (
          <button type="button" className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:underline" onClick={() => setOpen(true)}>
            <Plus className="h-3.5 w-3.5" /> Add connection
          </button>
        )}
      </div>

      {loading && <Spinner />}
      <ErrorNote message={error} />

      {data && data.length === 0 && !open && (
        <p className="mt-2 text-xs text-slate-500">
          No data sources linked yet. Add this project's GA4, Search Console, Google Business Profile, Ads accounts and website.
        </p>
      )}

      {data && data.length > 0 && (
        <ul className="mt-2 divide-y divide-slate-100">
          {data.map((c) => (
            <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
              <div className="min-w-0">
                <p className="text-sm">
                  <span className="font-medium">{connectorName(c.connector_id)}</span>
                  <span className="text-slate-600">: {c.account_ref}</span>
                  {c.label && <span className="text-slate-500"> ({c.label})</span>}
                </p>
                <p className="flex items-center gap-2 text-xs text-slate-500">
                  {c.location_id && <span className="inline-flex items-center gap-0.5"><MapPin className="h-3 w-3" />{locName(c.location_id) ?? 'Location'}</span>}
                  {c.notes && <span>{c.notes}</span>}
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                <select
                  aria-label="Connection status"
                  className={`badge cursor-pointer border-0 ${STATUS_STYLE[c.status]}`}
                  value={c.status}
                  onChange={(e) => setStatus(c, e.target.value as ProjectConnection['status'])}
                >
                  <option value="pending">pending</option>
                  <option value="connected">connected</option>
                  <option value="error">error</option>
                  <option value="disconnected">disconnected</option>
                </select>
                <button type="button" className="p-1 text-slate-400 hover:text-red-600" aria-label={`Remove ${connectorName(c.connector_id)} connection`} onClick={() => remove(c)}>
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {open && (
        <form onSubmit={add} className="mt-3 grid gap-2 sm:grid-cols-2" noValidate>
          <select className="input" aria-label="Data source" value={connectorId} onChange={(e) => { setConnectorId(e.target.value); setFormError(null) }}>
            {CONNECTORS.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          <input
            className="input"
            aria-label={connector?.refLabel ?? 'Account'}
            placeholder={`${connector?.refLabel ?? 'Account'} * (${connector?.refPlaceholder ?? ''})`}
            value={accountRef}
            onChange={(e) => { setAccountRef(e.target.value); setFormError(null) }}
          />
          <input className="input" aria-label="Label" placeholder="Label (optional, e.g. Main website)" value={label} onChange={(e) => setLabel(e.target.value)} />
          <select className="input" aria-label="Location" value={locationId} onChange={(e) => setLocationId(e.target.value)}>
            <option value="">All locations</option>
            {locations.map((l) => <option key={l.id} value={l.id}>{l.city}{l.region ? `, ${l.region}` : ''}</option>)}
          </select>
          <input className="input sm:col-span-2" aria-label="Notes" placeholder="Notes (optional, e.g. access given by client on 5 Dec)" value={notes} onChange={(e) => setNotes(e.target.value)} />
          <div className="sm:col-span-2"><ErrorNote message={formError} /></div>
          <div className="flex gap-2 sm:col-span-2">
            <button className="btn-primary" disabled={busy}>{busy ? 'Saving…' : 'Add connection'}</button>
            <button type="button" className="btn-secondary" onClick={() => { setOpen(false); setFormError(null) }}>Cancel</button>
          </div>
          <p className="text-xs text-slate-500 sm:col-span-2">
            Only the account ID is saved here, never passwords. Give the agency access in each platform (e.g. add your agency email as a user in GA4), then mark it "connected".
          </p>
        </form>
      )}
    </div>
  )
}
