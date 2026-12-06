import { Link } from 'react-router-dom'
import { ArrowUpRight } from 'lucide-react'
import { backlinksDb, collection, keywordsDb, type Row } from '../../lib/collections'
import { api } from '../../lib/data'
import { useAsync } from '../../lib/useAsync'
import { EmptyState, ErrorNote, PageHeader, Spinner } from '../../components/ui'

const rankingsDb = collection<Row>('keyword_rankings', false)

/** SEO overview across all clients: keywords, rankings and backlinks. Details live on each client's SEO tab. */
export default function SeoPage() {
  const { data, loading, error } = useAsync(async () => {
    const [clients, keywords, ranks, links] = await Promise.all([
      api.clients.list(),
      keywordsDb.list().catch(() => []),
      rankingsDb.list(undefined, { orderBy: 'date' }).catch(() => []),
      backlinksDb.list().catch(() => []),
    ])
    return { clients, keywords, ranks, links }
  })

  const latest = (kwId: string) => {
    const r = (data?.ranks ?? []).filter((x) => x.keyword_id === kwId).sort((a, b) => String(b.date).localeCompare(String(a.date)))
    return { now: r[0]?.position as number | undefined, before: r[1]?.position as number | undefined }
  }

  const rows = (data?.clients ?? []).map((c) => {
    const kws = data!.keywords.filter((k) => k.client_id === c.id)
    const positions = kws.map((k) => latest(k.id).now).filter((p): p is number => typeof p === 'number')
    const improved = kws.filter((k) => { const l = latest(k.id); return l.now != null && l.before != null && l.now < l.before }).length
    const top10 = positions.filter((p) => p <= 10).length
    const links = data!.links.filter((b) => b.client_id === c.id)
    return { c, kws: kws.length, avg: positions.length ? positions.reduce((a, b) => a + b, 0) / positions.length : null, top10, improved, live: links.filter((b) => b.status === 'live').length, planned: links.filter((b) => b.status !== 'live' && b.status !== 'lost').length }
  }).filter((r) => r.kws > 0 || r.live + r.planned > 0)

  return (
    <>
      <PageHeader title="SEO" subtitle="Keywords, rankings and backlinks across all clients. Open a client to manage details." />
      {loading && <Spinner />}
      <ErrorNote message={error} />
      {data && rows.length === 0 && <EmptyState title="No SEO data yet" text="Open a client → SEO tab to add keywords, and → Backlinks tab to track links." />}
      {rows.length > 0 && (
        <div className="card overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-100 text-xs uppercase tracking-wide text-slate-500">
              <tr><th className="px-5 py-2.5 font-medium">Client</th><th className="px-5 py-2.5 font-medium">Keywords</th><th className="px-5 py-2.5 font-medium">Avg position</th><th className="px-5 py-2.5 font-medium">Top 10</th><th className="px-5 py-2.5 font-medium">Improved</th><th className="px-5 py-2.5 font-medium">Backlinks live</th><th className="px-5 py-2.5 font-medium">In progress</th><th className="px-5 py-2.5" /></tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((r) => (
                <tr key={r.c.id}>
                  <td className="px-5 py-3 font-medium">{r.c.name}</td>
                  <td className="px-5 py-3">{r.kws}</td>
                  <td className="px-5 py-3">{r.avg != null ? r.avg.toFixed(1) : '–'}</td>
                  <td className="px-5 py-3">{r.top10}</td>
                  <td className="px-5 py-3 text-emerald-700">{r.improved}</td>
                  <td className="px-5 py-3">{r.live}</td>
                  <td className="px-5 py-3">{r.planned}</td>
                  <td className="px-5 py-3 text-right"><Link to={`/clients/${r.c.id}?tab=seo`} className="inline-flex items-center gap-1 font-medium text-indigo-600 hover:underline">Open <ArrowUpRight className="h-3.5 w-3.5" /></Link></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  )
}
