# Data safety: how updates never delete your data

The AI Agency system has five layers of protection. Updating agents, skills, code or the database
must never remove client data.

## 1. Code updates never touch data

The app (GitHub → Vercel) and the data (Supabase) are separate. Pushing new code, changing agents
or skills, or redeploying on Vercel **does not change or delete anything in the database**.

- **Agents** live in `src/config/agents.ts`, **skills** in `skills/`. Every version is kept in Git history.
- **Vercel keeps every deployment.** If an update breaks something: Vercel → Project → Deployments →
  pick the last good one → **⋯ → Instant Rollback** (or *Promote to Production*). Takes seconds.

## 2. Automatic safety checks block risky updates

`npm run build` (run by GitHub CI **and** by Vercel before every deploy) first runs:

| Check | Blocks |
|---|---|
| `scripts/check-registry.mjs` | Removing or renaming an agent ID or skill folder. Past tasks and history use these IDs. Change names/descriptions freely; to retire an agent set `status: 'planned'`. |
| `scripts/check-migrations.mjs` | Migrations with `DROP TABLE`, `DROP COLUMN`, `DROP SCHEMA`, `TRUNCATE`, `DELETE FROM`, column type changes, removing triggers, and editing old migration files |

If a check fails, **Vercel does not deploy**: the live site keeps running the previous version.

After **adding** a new agent or skill, run `npm run lock:update` and commit `registry.lock.json`.

## 3. Delete = move to Trash

In the app, deleting a client, project, location or custom agent only sets `deleted_at`. It disappears
from lists but stays in the database. **Trash** (sidebar) shows everything deleted, by whom and when,
with a **Restore** button. Deleting a client does not touch its projects, locations or tasks.

## 4. Database rules

- Team members can **read, add and edit**. Only **admins** can permanently delete rows.
- **Change history:** every edit and delete on business tables is copied to `record_history`
  (old row, new row, who, when). Nobody, not even admins, can edit or delete this history through the app or API.
- **Restore a permanently deleted row** (admin, Supabase SQL Editor):
  ```sql
  -- find it
  select id, table_name, record_id, changed_by, changed_at, old_data
  from record_history where operation = 'DELETE' order by changed_at desc limit 20;
  -- restore it
  select public.restore_deleted_row(<history id>);
  ```
- **Undo an edit** (e.g. psychology points overwritten): find the `UPDATE` row in `record_history` and
  copy the value you need from `old_data`.

## 5. Nightly encrypted backups

Supabase's free plan has no automatic backups, so `.github/workflows/backup.yml` makes an encrypted
backup every night at 03:00 IST and keeps 30 days of them.

**Set up once (GitHub → repo → Settings → Secrets and variables → Actions → New repository secret):**
1. `SUPABASE_DB_URL`: Supabase → **Connect** → **Session pooler** → copy the URI and put your database
   password in it (reset it under Project Settings → Database if you don't know it).
2. `BACKUP_PASSPHRASE`: a long random password. **Save it in your password manager.** Without it,
   backups cannot be opened.
3. Actions tab → *Nightly database backup* → **Run workflow** once to test.

**Restore a backup:**
```bash
# 1. Download the artifact from GitHub Actions and unzip it
# 2. Decrypt
openssl enc -d -aes-256-cbc -pbkdf2 -iter 200000 -in agency-YYYY-MM-DD.dump.enc -out agency.dump -pass pass:'YOUR_PASSPHRASE'
# 3. Restore into a NEW Supabase project first and check it, then switch over
pg_restore --no-owner --no-privileges --dbname "NEW_PROJECT_SESSION_POOLER_URL" agency.dump
```
When the agency grows, upgrade Supabase to **Pro** for automatic daily backups (7 days) and
optionally Point-in-Time Recovery.

## Rules for anyone changing the system

1. Never delete or rename agent IDs or skill folders. Retire them.
2. Database changes go in a **new** file in `supabase/migrations/`. Only add tables/columns. Never edit old files.
3. Never store API keys or passwords in code or tables. Use Supabase secrets / Vercel env vars.
4. Test risky changes on a Vercel preview (push to a branch, open a pull request) before merging to `main`.
5. Turn on GitHub branch protection for `main` (Settings → Branches → Add rule): require the **CI**
   check to pass, block force pushes, block branch deletion.
