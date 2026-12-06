# Database guide

All tables live in Supabase (`public` schema). **Every table has row level security**: only
signed-in users whose email is in `team_members` can read or write. Admins (`role = 'admin'`)
can also add, edit and remove team members.

Run the files in `supabase/migrations/` in order (oldest first) on a new project.

## Team and access

| Table | Purpose |
|---|---|
| `team_members` | Who can use the system. `role`: admin, manager, member |

## Clients

| Table | Purpose |
|---|---|
| `clients` | Client company, industry, website, status, account manager, retainer, notes |
| `projects` | Per-client work: services, budget, goal, KPI, audience, target locations, assigned agents, audience psychology (JSON) |
| `locations` | Cities/branches per client, with Google Business Profile name |
| `brand_profiles` | One per client: voice, USP, preferred and banned words, languages, compliance notes. Every writing agent reads this |
| `client_contacts` | People at the client (name, role, email, phone, primary) |
| `competitors` | Competitors per client, optionally per location |

## Data and performance

| Table | Purpose |
|---|---|
| `client_connections` | Which GA4 property / GSC site / Ads account / Meta account / GBP / CRM belongs to which client and location. **No passwords or tokens here**: credentials go in Supabase secrets/Vault |
| `metrics_daily` | One row per client × source × metric × day (× location, dimensions). Feeds dashboards, alerts and reports |
| `alerts` | Anomalies found by agents or rules (spend spike, conversions drop, tracking broken), with severity and status |
| `keywords` | Tracked keywords per client/project/location with intent, cluster and target page |
| `keyword_rankings` | Daily position per keyword |

## Work and output

| Table | Purpose |
|---|---|
| `agent_tasks` | Agent suggestions waiting for approval, with risk, decision, project, location and result |
| `content_items` | Content pipeline: idea → brief → drafting → review → approved → published (articles, landing pages, ad copy, social, GBP posts, email) |
| `reports` | Weekly/monthly client reports with summary, data and review/sent status |
| `experiments` | A/B tests: hypothesis (often a psychology point), variants, winner, lift, learnings. Builds your "what works" memory per industry and city |

## Agents and learning

| Table | Purpose |
|---|---|
| `custom_agents` | Agents your team adds in the dashboard |
| `agent_runs` | Log of every AI call: agent, model, tokens, cost, duration, errors, who triggered it |
| `task_feedback` | Human edits, comments and 1–5 ratings on agent output, used to improve skills |
| `skills` / `skill_versions` | Skill library (SOPs) with version history and approvals |
| `schedules` | Recurring agent jobs (cron + timezone, default Asia/Kolkata) |
| `activity_log` | Human-readable activity feed |

## Rules of thumb

- Never store API keys, passwords or OAuth tokens in any table.
- Store customer personal data (names, phone numbers from calls) only where needed, and delete it when
  no longer needed (India DPDP Act).
- New table? Copy the `team full access` policy pattern from `20261206000000_agency_core.sql`.
