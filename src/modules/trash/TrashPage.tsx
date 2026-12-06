import { useState } from 'react'
import { RotateCcw } from 'lucide-react'
import { api, type TrashTable } from '../../lib/data'
import { backlinksDb, clientMembersDb, contentDb, documentsDb, goalsDb, keywordsDb, socialDb, tasksDb, timeDb, type Collection, type Row } from '../../lib/collections'
import { useAsync } from '../../lib/useAsync'
import { useAuth } from '../../lib/auth'
import { EmptyState, ErrorNote, PageHeader, Spinner } from '../../components/ui'
import { timeAgo } from '../../lib/format'
import { CONNECTORS } from '../../config/connectors'

const CONNECTOR_NAME = (id: string) => CONNECTORS.find((c) => c.id === id)?.name ?? id

/** Workspace tables that also use Trash. */
const EXTRA: { kind: string; db: Collection<Row>; name: (r: Row) => string }[] = [
  { kind: 'Task', db: tasksDb as unknown as Collection<Row>, name: (r) => String(r.title) },
  { kind: 'Time entry', db: timeDb as unknown as Collection<Row>, name: (r) => `${r.member_email} · ${r.date} · ${r.minutes} min` },
  { kind: 'Goal', db: goalsDb as unknown as Collection<Row>, name: (r) => String(r.metric) },
  { kind: 'Backlink', db: backlinksDb, name: (r) => String(r.source_url) },
  { kind: 'Content', db: contentDb, name: (r) => String(r.title) },
  { kind: 'Social post', db: socialDb, name: (r) => String(r.content).slice(0, 60) },
  { kind: 'Document', db: documentsDb, name: (r) => String(r.title) },
  { kind: 'Keyword', db: keywordsDb, name: (r) => String(r.keyword) },
  { kind: 'Client team member', db: clientMembersDb as unknown as Collection<Row>, name: (r) => String(r.member_email) },
]

interface TrashRow {
  table: TrashTable | number
  id: string
  kind: string
  name: string
  detail: string
  deletedAt: string
  deletedBy: string
}

export default function TrashPage() {
  const { user } = useAuth()
  const [error, setError] = useState<string | null>(null)
  const [restored, setRestored] = useState<string | null>(null)
  const { data, loading, error: loadError, reload } = useAsync(async () => {
    const [trash, clients] = await Promise.all([api.trash.list(), api.clients.list()])
    const allClients = [...clients, ...trash.clients]
    const clientName = (id: string) => allClients.find((c) => c.id === id)?.name ?? 'Unknown client'
    const rows: TrashRow[] = [
      ...trash.clients.map((c) => ({ table: 'clients' as const, id: c.id, kind: 'Client', name: c.name, detail: c.industry || '', deletedAt: c.deleted_at ?? '', deletedBy: c.deleted_by ?? '' })),
      ...trash.projects.map((p) => ({ table: 'projects' as const, id: p.id, kind: 'Project', name: p.name, detail: clientName(p.client_id), deletedAt: p.deleted_at ?? '', deletedBy: p.deleted_by ?? '' })),
      ...trash.locations.map((l) => ({ table: 'locations' as const, id: l.id, kind: 'Location', name: l.city, detail: clientName(l.client_id), deletedAt: l.deleted_at ?? '', deletedBy: l.deleted_by ?? '' })),
      ...trash.connections.map((c) => ({ table: 'client_connections' as const, id: c.id, kind: 'Connection', name: `${CONNECTOR_NAME(c.connector_id)}: ${c.account_ref}`, detail: clientName(c.client_id), deletedAt: c.deleted_at ?? '', deletedBy: c.deleted_by ?? '' })),
      ...trash.agents.map((a) => ({ table: 'custom_agents' as const, id: a.id, kind: 'Agent', name: a.display_name, detail: a.role_title, deletedAt: a.deleted_at ?? '', deletedBy: a.deleted_by ?? '' })),
    ]
    const extra = await Promise.all(EXTRA.map((x) => x.db.list(undefined, { deleted: true }).catch(() => [] as Row[])))
    extra.forEach((list, i) => {
      for (const r of list) {
        rows.push({ table: i, id: r.id, kind: EXTRA[i].kind, name: EXTRA[i].name(r), detail: r.client_id ? clientName(String(r.client_id)) : '', deletedAt: String(r.deleted_at ?? ''), deletedBy: String(r.deleted_by ?? '') })
      }
    })
    return rows.sort((a, b) => b.deletedAt.localeCompare(a.deletedAt))
  })

  const restore = async (row: TrashRow) => {
    setError(null)
    setRestored(null)
    try {
      if (typeof row.table === 'number') await EXTRA[row.table].db.restore(row.id)
      else await api.trash.restore(row.table, row.id)
      await api.activity.log(user?.fullName ?? 'Team', `Restored ${row.kind.toLowerCase()} ${row.name} from Trash`)
      setRestored(`${row.kind} "${row.name}" is back.${row.table === 'custom_agents' ? ' Refresh the page to see it in Agents.' : ''}`)
      await reload()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not restore.')
    }
  }

  return (
    <>
      <PageHeader
        title="Trash"
        subtitle="Everything deleted (clients, projects, tasks, time, goals, content, connections, agents…) stays here and can be restored. Nothing is lost."
      />
      {loading && <Spinner />}
      <ErrorNote message={loadError ?? error} />
      {restored && <p className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{restored}</p>}

      {data && data.length === 0 && <EmptyState title="Trash is empty" text="When you delete something, it shows up here so you can bring it back." />}

      {data && data.length > 0 && (
        <ul className="card divide-y divide-slate-100">
          {data.map((r) => (
            <li key={`${r.table}-${r.id}`} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="badge bg-slate-100 text-slate-700">{r.kind}</span>
                  <p className="truncate font-medium">{r.name}</p>
                </div>
                <p className="mt-0.5 text-xs text-slate-500">
                  {r.detail && `${r.detail} · `}deleted {r.deletedAt ? timeAgo(r.deletedAt) : ''}{r.deletedBy && ` by ${r.deletedBy}`}
                </p>
              </div>
              <button className="btn-secondary" onClick={() => restore(r)}>
                <RotateCcw className="h-4 w-4" /> Restore
              </button>
            </li>
          ))}
        </ul>
      )}

      <p className="mt-6 text-xs text-slate-500">
        Every edit and delete is also recorded in the database change history, so admins can recover older versions too.
      </p>
    </>
  )
}
