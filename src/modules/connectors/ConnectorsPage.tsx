import { ExternalLink } from 'lucide-react'
import { CONNECTORS } from '../../config/connectors'
import { useAgents } from '../../lib/agents'
import { usePreferences } from '../../lib/preferences'
import { PageHeader } from '../../components/ui'

export default function ConnectorsPage() {
  const { useNicknames } = usePreferences()
  const { agents } = useAgents()
  return (
    <>
      <PageHeader
        title="Connectors"
        subtitle="Data sources your agents can use. Link them per project on the Clients page (each project card → Data connections). Passwords are never stored."
      />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {CONNECTORS.map((c) => {
          const users = agents.filter((a) => a.connectors.includes(c.id))
          return (
            <article key={c.id} className="card flex flex-col p-5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-medium">{c.name}</p>
                  <p className="text-xs text-slate-500">{c.category}</p>
                </div>
                <span className={`badge ${c.status === 'available' ? 'bg-sky-50 text-sky-700' : 'bg-slate-100 text-slate-600'}`}>
                  {c.status === 'available' ? 'ready to set up' : 'planned'}
                </span>
              </div>
              <p className="mt-3 flex-1 text-sm text-slate-600">{c.description}</p>
              {users.length > 0 && (
                <p className="mt-3 text-xs text-slate-500">
                  Used by: {users.map((a) => (useNicknames ? a.displayName : a.roleTitle)).join(', ')}
                </p>
              )}
              {c.setupDoc && (
                <a href={c.setupDoc} target="_blank" rel="noreferrer" className="mt-3 inline-flex items-center gap-1 text-sm font-medium text-indigo-600 hover:underline">
                  API setup guide <ExternalLink className="h-3 w-3" />
                </a>
              )}
            </article>
          )
        })}
      </div>
    </>
  )
}
