import { useState, type FormEvent, type ReactNode } from 'react'
import { ExternalLink, Pencil, Plus, Trash2 } from 'lucide-react'
import type { Collection, Row } from '../lib/collections'
import { useAsync } from '../lib/useAsync'
import type { Project } from '../lib/types'
import { EmptyState, ErrorNote, Spinner } from './ui'

export type FieldType = 'text' | 'textarea' | 'url' | 'number' | 'date' | 'datetime' | 'select' | 'project'

export interface FieldDef {
  key: string
  label: string
  type: FieldType
  required?: boolean
  options?: { value: string; label: string }[]
  placeholder?: string
  wide?: boolean
}

export interface ColumnDef {
  key: string
  label: string
  render?: (row: Row) => ReactNode
}

interface Props {
  title: string
  db: Collection<Row>
  clientId: string
  projects: Project[]
  fields: FieldDef[]
  columns: ColumnDef[]
  emptyText: string
  defaults?: Record<string, unknown>
  addLabel?: string
  extraActions?: (row: Row, reload: () => void) => ReactNode
}

/** List + add/edit form for simple client records (backlinks, social posts, documents, content…). */
export default function RecordTable({ title, db, clientId, projects, fields, columns, emptyText, defaults = {}, addLabel = 'Add', extraActions }: Props) {
  const { data, loading, error, reload } = useAsync(() => db.list({ client_id: clientId }), [clientId])
  const [editing, setEditing] = useState<Row | 'new' | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)

  const remove = async (row: Row) => {
    if (!window.confirm('Move this item to Trash? You can restore it later.')) return
    try {
      await db.remove(row.id)
      await reload()
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not delete.')
    }
  }

  const projectName = (id: unknown) => projects.find((p) => p.id === id)?.name ?? ''

  return (
    <section className="card">
      <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
        <h3 className="font-semibold">{title}</h3>
        {editing !== 'new' && (
          <button className="btn-secondary" onClick={() => setEditing('new')}>
            <Plus className="h-4 w-4" /> {addLabel}
          </button>
        )}
      </div>

      {editing && (
        <RecordForm
          fields={fields}
          projects={projects}
          initial={editing === 'new' ? { ...defaults } : editing}
          onCancel={() => setEditing(null)}
          onSave={async (values) => {
            if (editing === 'new') await db.create({ ...defaults, ...values, client_id: clientId })
            else await db.update(editing.id, values)
            setEditing(null)
            await reload()
          }}
        />
      )}

      <div className="px-5 py-2"><ErrorNote message={error ?? actionError} /></div>
      {loading && <div className="px-5"><Spinner /></div>}
      {data && data.length === 0 && !editing && <div className="p-5 pt-0"><EmptyState title={`No ${title.toLowerCase()} yet`} text={emptyText} /></div>}

      {data && data.length > 0 && (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-100 text-xs uppercase tracking-wide text-slate-500">
              <tr>
                {columns.map((c) => <th key={c.key} className="px-5 py-2.5 font-medium">{c.label}</th>)}
                <th className="px-5 py-2.5" />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.map((row) => (
                <tr key={row.id}>
                  {columns.map((c) => (
                    <td key={c.key} className="px-5 py-3 align-top">
                      {c.render ? c.render(row) : c.key === 'project_id' ? projectName(row.project_id) : renderValue(row[c.key])}
                    </td>
                  ))}
                  <td className="whitespace-nowrap px-5 py-3 text-right">
                    {extraActions?.(row, reload)}
                    <button className="p-1 text-slate-400 hover:text-indigo-600" aria-label="Edit" onClick={() => setEditing(row)}><Pencil className="h-4 w-4" /></button>
                    <button className="p-1 text-slate-400 hover:text-red-600" aria-label="Delete" onClick={() => remove(row)}><Trash2 className="h-4 w-4" /></button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}

function renderValue(v: unknown): ReactNode {
  if (v == null || v === '') return <span className="text-slate-400">–</span>
  if (typeof v === 'string' && /^https?:\/\//.test(v)) {
    return (
      <a href={v} target="_blank" rel="noreferrer" className="inline-flex max-w-xs items-center gap-1 truncate text-indigo-600 hover:underline">
        <span className="truncate">{v.replace(/^https?:\/\//, '')}</span> <ExternalLink className="h-3 w-3 shrink-0" />
      </a>
    )
  }
  if (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(v)) return new Date(v).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })
  if (typeof v === 'boolean') return v ? 'Yes' : 'No'
  return String(v)
}

export function RecordForm({ fields, projects, initial, onSave, onCancel }: {
  fields: FieldDef[]
  projects: Project[]
  initial: Record<string, unknown>
  onSave: (values: Record<string, unknown>) => Promise<void>
  onCancel: () => void
}) {
  const toInput = (f: FieldDef, v: unknown) => {
    if (v == null) return ''
    if (f.type === 'datetime' && typeof v === 'string') return v.slice(0, 16)
    return String(v)
  }
  const [values, setValues] = useState<Record<string, string>>(() =>
    Object.fromEntries(fields.map((f) => [f.key, toInput(f, initial[f.key] ?? (f.type === 'select' ? f.options?.[0]?.value : ''))])),
  )
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    for (const f of fields) {
      if (f.required && !values[f.key]?.trim()) return setError(`${f.label} is required.`)
      if (f.type === 'url' && values[f.key] && !/^https?:\/\//.test(values[f.key])) return setError(`${f.label} must start with http:// or https://`)
      if (f.type === 'number' && values[f.key] && Number.isNaN(Number(values[f.key]))) return setError(`${f.label} must be a number.`)
    }
    const out: Record<string, unknown> = {}
    for (const f of fields) {
      const v = values[f.key]?.trim() ?? ''
      if (f.type === 'number') out[f.key] = v === '' ? null : Number(v)
      else if (f.type === 'date' || f.type === 'project') out[f.key] = v || null
      else if (f.type === 'datetime') out[f.key] = v ? new Date(v).toISOString() : null
      else out[f.key] = v
    }
    setBusy(true)
    try {
      await onSave(out)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save.')
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className="grid gap-3 border-b border-slate-100 bg-slate-50/60 p-5 sm:grid-cols-2" noValidate>
      {fields.map((f) => {
        const id = `rf-${f.key}`
        const common = { id, value: values[f.key] ?? '', onChange: (e: { target: { value: string } }) => { setValues((v) => ({ ...v, [f.key]: e.target.value })); setError(null) } }
        return (
          <div key={f.key} className={f.wide || f.type === 'textarea' ? 'sm:col-span-2' : ''}>
            <label className="label" htmlFor={id}>{f.label}{f.required && ' *'}</label>
            {f.type === 'textarea' ? (
              <textarea rows={3} className="input" placeholder={f.placeholder} {...common} />
            ) : f.type === 'select' ? (
              <select className="input" {...common}>
                {f.options?.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
              </select>
            ) : f.type === 'project' ? (
              <select className="input" {...common}>
                <option value="">No specific project</option>
                {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            ) : (
              <input
                className="input"
                type={f.type === 'number' ? 'text' : f.type === 'datetime' ? 'datetime-local' : f.type === 'url' ? 'url' : f.type}
                inputMode={f.type === 'number' ? 'decimal' : undefined}
                placeholder={f.placeholder}
                {...common}
              />
            )}
          </div>
        )
      })}
      <div className="sm:col-span-2"><ErrorNote message={error} /></div>
      <div className="flex gap-2 sm:col-span-2">
        <button className="btn-primary" disabled={busy}>{busy ? 'Saving…' : 'Save'}</button>
        <button type="button" className="btn-secondary" onClick={onCancel}>Cancel</button>
      </div>
    </form>
  )
}
