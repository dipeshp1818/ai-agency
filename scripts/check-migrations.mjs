#!/usr/bin/env node
/**
 * SAFETY CHECK: database migrations may only ADD things.
 *
 * Fails the build if any migration file:
 *  - drops a table, column or schema, truncates, or deletes rows
 *  - changes a column's type (can destroy data)
 *  - edits or removes an older migration that may already be applied (when git history is available)
 *
 * Rare, deliberate exceptions: put this line in the file, with a reason, and get an admin to approve:
 *   -- safety: allow-destructive <reason>
 */
import { execSync } from 'node:child_process'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

const DIR = 'supabase/migrations'
const RULES = [
  [/\bdrop\s+table\b/i, 'DROP TABLE deletes a whole table and its data'],
  [/\bdrop\s+column\b/i, 'DROP COLUMN deletes data in that column'],
  [/\bdrop\s+schema\b/i, 'DROP SCHEMA deletes everything inside it'],
  [/(^|;)\s*truncate\b/im, 'TRUNCATE deletes all rows'],
  [/\bdelete\s+from\b/i, 'DELETE FROM removes rows'],
  [/\balter\s+column\s+\w+\s+(set\s+data\s+)?type\b/i, 'changing a column type can destroy data'],
]
// Dropping a trigger is only allowed when the same file re-creates triggers (drop-and-replace pattern).
const TRIGGER_RULE = [/\bdrop\s+trigger\b/i, /\bcreate\s+trigger\b/i, 'dropping a trigger without re-creating it may switch off change history']

const stripComments = (sql) => sql.replace(/--[^\n]*/g, '').replace(/\/\*[\s\S]*?\*\//g, '')
const problems = []

for (const file of readdirSync(DIR).filter((f) => f.endsWith('.sql')).sort()) {
  const raw = readFileSync(join(DIR, file), 'utf8')
  if (/--\s*safety:\s*allow-destructive\s+\S+/i.test(raw)) {
    console.warn(`⚠️  ${file}: destructive changes explicitly allowed (${raw.match(/allow-destructive\s+([^\n]*)/i)[1].trim()})`)
    continue
  }
  const sql = stripComments(raw)
  for (const [re, why] of RULES) {
    if (re.test(sql)) problems.push(`${file}: ${why} (matched "${sql.match(re)[0].trim()}")`)
  }
  if (TRIGGER_RULE[0].test(sql) && !TRIGGER_RULE[1].test(sql)) problems.push(`${file}: ${TRIGGER_RULE[2]}`)
}

// Already-applied migrations must never be edited or deleted: add a new file instead.
try {
  const changed = execSync(`git diff --name-status HEAD~1 HEAD -- ${DIR}`, { stdio: ['ignore', 'pipe', 'ignore'] })
    .toString()
    .trim()
    .split('\n')
    .filter(Boolean)
  for (const line of changed) {
    const [status, file] = line.split(/\s+/)
    if (status.startsWith('M') || status.startsWith('D') || status.startsWith('R')) {
      problems.push(`${file}: existing migrations must not be edited or deleted. Create a new migration file instead.`)
    }
  }
} catch {
  // No git history available (e.g. shallow clone). The SQL rules above still apply.
}

if (problems.length) {
  console.error('\n❌ Migration safety check failed. These changes could delete data:\n')
  for (const p of problems) console.error('  • ' + p)
  console.error('\nUse additive changes (add tables/columns), or soft-delete (deleted_at) instead of deleting.\n')
  process.exit(1)
}
console.log('✅ Migration safety check passed: migrations only add, never delete.')
