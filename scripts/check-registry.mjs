#!/usr/bin/env node
/**
 * SAFETY CHECK: agent and skill IDs are permanent.
 *
 * Tasks, projects and history in the database point at agent IDs (e.g. "search-terms").
 * If an ID is renamed or removed, that past data loses its link. So:
 *   - You MAY change names, nicknames, descriptions, autonomy, skills, status.
 *   - You MAY add new agents and skills.
 *   - You MAY NOT remove or rename an existing id. Set status: 'planned' (or retire it) instead.
 *
 * registry.lock.json remembers every id ever used. Run `npm run lock:update` after ADDING agents/skills.
 */
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'

const LOCK = 'registry.lock.json'
const agentsSrc = readFileSync('src/config/agents.ts', 'utf8')
const agentsBlock = agentsSrc.slice(agentsSrc.indexOf('export const AGENTS'), agentsSrc.indexOf('export const getAgent'))
const agentIds = [...agentsBlock.matchAll(/\bid:\s*'([^']+)'/g)].map((m) => m[1])
const skillIds = existsSync('skills')
  ? readdirSync('skills', { withFileTypes: true }).filter((d) => d.isDirectory() && existsSync(`skills/${d.name}/SKILL.md`)).map((d) => d.name)
  : []

const dupes = agentIds.filter((id, i) => agentIds.indexOf(id) !== i)
if (dupes.length) {
  console.error(`❌ Duplicate agent ids: ${[...new Set(dupes)].join(', ')}`)
  process.exit(1)
}

const current = { agents: [...agentIds].sort(), skills: [...skillIds].sort() }

if (process.argv.includes('--update')) {
  const old = existsSync(LOCK) ? JSON.parse(readFileSync(LOCK, 'utf8')) : { agents: [], skills: [] }
  const merged = {
    agents: [...new Set([...old.agents, ...current.agents])].sort(),
    skills: [...new Set([...old.skills, ...current.skills])].sort(),
  }
  writeFileSync(LOCK, JSON.stringify(merged, null, 2) + '\n')
  console.log(`✅ ${LOCK} updated (${merged.agents.length} agents, ${merged.skills.length} skills).`)
  process.exit(0)
}

if (!existsSync(LOCK)) {
  console.error(`❌ ${LOCK} is missing. Run: npm run lock:update`)
  process.exit(1)
}

const lock = JSON.parse(readFileSync(LOCK, 'utf8'))
const missingAgents = lock.agents.filter((id) => !current.agents.includes(id))
const missingSkills = lock.skills.filter((id) => !current.skills.includes(id))
const newAgents = current.agents.filter((id) => !lock.agents.includes(id))
const newSkills = current.skills.filter((id) => !lock.skills.includes(id))

if (missingAgents.length || missingSkills.length) {
  console.error('\n❌ Registry safety check failed. Existing IDs were removed or renamed:\n')
  if (missingAgents.length) console.error('  • agents: ' + missingAgents.join(', '))
  if (missingSkills.length) console.error('  • skills: ' + missingSkills.join(', '))
  console.error("\nPast tasks and history still use these IDs. Keep them, and set status: 'planned' to retire an agent.\n")
  process.exit(1)
}
if (newAgents.length || newSkills.length) {
  console.warn(`ℹ️  New ids not yet in ${LOCK}: ${[...newAgents, ...newSkills].join(', ')} → run: npm run lock:update`)
}
console.log(`✅ Registry safety check passed (${current.agents.length} agents, ${current.skills.length} skills, no IDs removed).`)
