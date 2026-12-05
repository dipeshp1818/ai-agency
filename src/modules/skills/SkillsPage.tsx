import { SKILLS } from '../../config/skills'
import { PageHeader } from '../../components/ui'

export default function SkillsPage() {
  return (
    <>
      <PageHeader
        title="Skills library"
        subtitle="Your SOPs as reusable skills. Each one is a SKILL.md file in the /skills folder of the repository."
      />

      <div className="card overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-5 py-3 font-medium">Skill</th>
              <th className="px-5 py-3 font-medium">Department</th>
              <th className="px-5 py-3 font-medium">Owner</th>
              <th className="px-5 py-3 font-medium">Version</th>
              <th className="px-5 py-3 font-medium">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {SKILLS.map((s) => (
              <tr key={s.id}>
                <td className="px-5 py-3.5">
                  <p className="font-medium">{s.name}</p>
                  <p className="text-xs text-slate-500">{s.summary}</p>
                  <code className="mt-1 block text-xs text-slate-400">{s.path}</code>
                </td>
                <td className="px-5 py-3.5 text-slate-600">{s.department}</td>
                <td className="px-5 py-3.5 text-slate-600">{s.owner}</td>
                <td className="px-5 py-3.5 text-slate-600">{s.version}</td>
                <td className="px-5 py-3.5">
                  <span className={`badge ${s.status === 'live' ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}`}>{s.status}</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <section className="card mt-6 p-5">
        <h2 className="font-semibold">How to add a skill</h2>
        <ol className="mt-3 list-decimal space-y-1.5 pl-5 text-sm text-slate-600">
          <li>Create a folder <code className="text-slate-800">skills/your-skill-name/</code> with a <code className="text-slate-800">SKILL.md</code> inside (copy an existing one).</li>
          <li>Write the steps your best team member follows, plus examples of good and bad output.</li>
          <li>Add an entry to <code className="text-slate-800">src/config/skills.ts</code> and list the skill on the agents that use it in <code className="text-slate-800">src/config/agents.ts</code>.</li>
          <li>Push to GitHub. The site redeploys automatically.</li>
        </ol>
      </section>
    </>
  )
}
