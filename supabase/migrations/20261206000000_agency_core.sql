-- =============================================================
-- AI Agency – v3: core agency tables
-- Brand rules, contacts, competitors, data connections, metrics, alerts,
-- keywords, content pipeline, reports, experiments, agent run logs,
-- human feedback (learning loop), skill library, schedules.
-- Every table: row level security, team-only access.
-- =============================================================

-- ---------- Helpers ----------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create or replace function public.is_team_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.team_members
    where lower(email) = lower(coalesce(auth.jwt() ->> 'email', ''))
      and role = 'admin'
  );
$$;
revoke execute on function public.is_team_admin() from public, anon;
grant execute on function public.is_team_admin() to authenticated;

-- Admins can add / change / remove team members from the app.
drop policy if exists "admins manage team" on public.team_members;
create policy "admins manage team" on public.team_members
  for all to authenticated
  using (public.is_team_admin())
  with check (public.is_team_admin());

-- ---------- Extend existing tables ----------
alter table public.clients
  add column if not exists account_manager_email text,
  add column if not exists country text not null default 'India',
  add column if not exists monthly_retainer numeric not null default 0 check (monthly_retainer >= 0),
  add column if not exists notes text not null default '';

alter table public.agent_tasks
  add column if not exists project_id uuid references public.projects(id) on delete set null,
  add column if not exists location_id uuid references public.locations(id) on delete set null,
  add column if not exists executed_at timestamptz,
  add column if not exists result text;
create index if not exists agent_tasks_client_idx on public.agent_tasks(client_id);
create index if not exists agent_tasks_project_idx on public.agent_tasks(project_id);
create index if not exists agent_tasks_location_idx on public.agent_tasks(location_id);

-- ---------- Client knowledge ----------
-- Brand voice and rules every writing agent must follow (one row per client).
create table if not exists public.brand_profiles (
  client_id uuid primary key references public.clients(id) on delete cascade,
  voice text not null default '',               -- e.g. "warm, expert, never pushy"
  usp text not null default '',                 -- what makes the client different
  preferred_words text[] not null default '{}',
  banned_words text[] not null default '{}',
  languages text[] not null default '{English}',
  compliance_notes text not null default '',    -- e.g. medical claims rules
  updated_at timestamptz not null default now()
);

create table if not exists public.client_contacts (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients(id) on delete cascade,
  name text not null,
  role text not null default '',
  email text not null default '',
  phone text not null default '',
  is_primary boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists client_contacts_client_idx on public.client_contacts(client_id);

create table if not exists public.competitors (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients(id) on delete cascade,
  location_id uuid references public.locations(id) on delete set null,
  name text not null,
  website text not null default '',
  notes text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists competitors_client_idx on public.competitors(client_id);
create index if not exists competitors_location_idx on public.competitors(location_id);

-- ---------- Data connections ----------
-- Which account of each data source belongs to which client (GA4 property, Ads customer id, GSC site…).
-- Credentials are NEVER stored here – they live in Supabase secrets / Vault.
create table if not exists public.client_connections (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients(id) on delete cascade,
  location_id uuid references public.locations(id) on delete set null,
  connector_id text not null,          -- matches src/config/connectors.ts (ga4, gsc, google-ads, meta-ads, gbp, crm, website)
  account_ref text not null,           -- e.g. "properties/123456", "123-456-7890", "sc-domain:example.in"
  label text not null default '',
  status text not null default 'pending' check (status in ('pending', 'connected', 'error', 'disconnected')),
  last_synced_at timestamptz,
  last_error text,
  created_at timestamptz not null default now(),
  unique (client_id, connector_id, account_ref)
);
create index if not exists client_connections_location_idx on public.client_connections(location_id);

-- ---------- Performance data ----------
-- One row per client × source × metric × day (× location / dimensions). Feeds dashboards, alerts and reports.
create table if not exists public.metrics_daily (
  id bigint generated always as identity primary key,
  client_id uuid not null references public.clients(id) on delete cascade,
  project_id uuid references public.projects(id) on delete set null,
  location_id uuid references public.locations(id) on delete set null,
  source text not null,                -- ga4, gsc, google-ads, meta-ads, gbp, crm
  metric text not null,                -- sessions, clicks, impressions, cost, conversions, leads, calls…
  date date not null,
  value numeric not null,
  dimensions jsonb not null default '{}'::jsonb,  -- e.g. {"campaign": "Pune search"}
  created_at timestamptz not null default now()
);
create unique index if not exists metrics_daily_unique_idx on public.metrics_daily
  (client_id, source, metric, date, coalesce(location_id, '00000000-0000-0000-0000-000000000000'::uuid), md5(dimensions::text));
create index if not exists metrics_daily_lookup_idx on public.metrics_daily(client_id, date desc);
create index if not exists metrics_daily_project_idx on public.metrics_daily(project_id);
create index if not exists metrics_daily_location_idx on public.metrics_daily(location_id);

create table if not exists public.alerts (
  id uuid primary key default gen_random_uuid(),
  client_id uuid references public.clients(id) on delete cascade,
  project_id uuid references public.projects(id) on delete set null,
  location_id uuid references public.locations(id) on delete set null,
  source text not null default '',
  severity text not null default 'warning' check (severity in ('info', 'warning', 'critical')),
  title text not null,
  detail text not null default '',
  detected_by text,                    -- agent id, e.g. 'analytics'
  status text not null default 'open' check (status in ('open', 'acknowledged', 'resolved')),
  created_at timestamptz not null default now(),
  resolved_at timestamptz,
  resolved_by text
);
create index if not exists alerts_open_idx on public.alerts(status, created_at desc);
create index if not exists alerts_client_idx on public.alerts(client_id);
create index if not exists alerts_project_idx on public.alerts(project_id);
create index if not exists alerts_location_idx on public.alerts(location_id);

-- ---------- SEO ----------
create table if not exists public.keywords (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients(id) on delete cascade,
  project_id uuid references public.projects(id) on delete set null,
  location_id uuid references public.locations(id) on delete set null,
  keyword text not null,
  intent text not null default 'unknown' check (intent in ('informational', 'commercial', 'transactional', 'navigational', 'local', 'unknown')),
  cluster text not null default '',
  target_url text not null default '',
  is_tracked boolean not null default true,
  created_at timestamptz not null default now()
);
create unique index if not exists keywords_unique_idx on public.keywords
  (client_id, lower(keyword), coalesce(location_id, '00000000-0000-0000-0000-000000000000'::uuid));
create index if not exists keywords_project_idx on public.keywords(project_id);
create index if not exists keywords_location_idx on public.keywords(location_id);

create table if not exists public.keyword_rankings (
  id bigint generated always as identity primary key,
  keyword_id uuid not null references public.keywords(id) on delete cascade,
  date date not null,
  position numeric,                    -- null = not ranking
  url text not null default '',
  source text not null default 'gsc',
  unique (keyword_id, date, source)
);

-- ---------- Content pipeline ----------
create table if not exists public.content_items (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients(id) on delete cascade,
  project_id uuid references public.projects(id) on delete set null,
  location_id uuid references public.locations(id) on delete set null,
  keyword_id uuid references public.keywords(id) on delete set null,
  type text not null check (type in ('brief', 'article', 'landing_page', 'ad_copy', 'social_post', 'gbp_post', 'email')),
  title text not null,
  body text not null default '',
  status text not null default 'idea' check (status in ('idea', 'brief', 'drafting', 'review', 'approved', 'published', 'archived')),
  assigned_agent_id text,
  assigned_to text,                    -- team member email
  due_date date,
  published_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists content_items_client_idx on public.content_items(client_id, status);
create index if not exists content_items_project_idx on public.content_items(project_id);
create index if not exists content_items_location_idx on public.content_items(location_id);
create index if not exists content_items_keyword_idx on public.content_items(keyword_id);

-- ---------- Reporting ----------
create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients(id) on delete cascade,
  project_id uuid references public.projects(id) on delete set null,
  type text not null default 'monthly' check (type in ('weekly', 'monthly', 'quarterly', 'custom')),
  period_start date not null,
  period_end date not null,
  summary text not null default '',
  data jsonb not null default '{}'::jsonb,
  status text not null default 'draft' check (status in ('draft', 'reviewed', 'sent')),
  created_by_agent text,
  reviewed_by text,
  sent_at timestamptz,
  created_at timestamptz not null default now(),
  check (period_end >= period_start)
);
create index if not exists reports_client_idx on public.reports(client_id, period_end desc);
create index if not exists reports_project_idx on public.reports(project_id);

-- ---------- Experiments (what works, per industry and location) ----------
create table if not exists public.experiments (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients(id) on delete cascade,
  project_id uuid references public.projects(id) on delete set null,
  location_id uuid references public.locations(id) on delete set null,
  channel text not null,               -- google-ads, meta-ads, landing-page, email…
  hypothesis text not null,            -- e.g. "Answering the cost objection raises CTR"
  psychology_point_id text,            -- id from projects.psychology
  variant_a text not null default '',
  variant_b text not null default '',
  success_metric text not null default '',
  status text not null default 'planned' check (status in ('planned', 'running', 'completed', 'stopped')),
  winner text check (winner in ('a', 'b', 'none')),
  lift_percent numeric,
  learnings text not null default '',
  started_at date,
  ended_at date,
  created_at timestamptz not null default now()
);
create index if not exists experiments_client_idx on public.experiments(client_id);
create index if not exists experiments_project_idx on public.experiments(project_id);
create index if not exists experiments_location_idx on public.experiments(location_id);

-- ---------- Agent operations ----------
-- Every AI call: for cost tracking, debugging and audit.
create table if not exists public.agent_runs (
  id uuid primary key default gen_random_uuid(),
  task_id uuid references public.agent_tasks(id) on delete set null,
  agent_id text not null,
  client_id uuid references public.clients(id) on delete set null,
  project_id uuid references public.projects(id) on delete set null,
  instruction text not null default '',
  model text not null default '',
  input_tokens int not null default 0,
  output_tokens int not null default 0,
  cost_usd numeric(10, 4) not null default 0,
  duration_ms int,
  status text not null default 'running' check (status in ('running', 'success', 'error')),
  error text,
  triggered_by text,                   -- team member email, or 'schedule'
  created_at timestamptz not null default now()
);
create index if not exists agent_runs_created_idx on public.agent_runs(created_at desc);
create index if not exists agent_runs_task_idx on public.agent_runs(task_id);
create index if not exists agent_runs_client_idx on public.agent_runs(client_id);
create index if not exists agent_runs_project_idx on public.agent_runs(project_id);

-- Human edits, comments and ratings on agent output – the learning loop that improves skills.
create table if not exists public.task_feedback (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.agent_tasks(id) on delete cascade,
  author_email text not null,
  kind text not null check (kind in ('edit', 'comment', 'rating')),
  original_text text,
  edited_text text,
  rating int check (rating between 1 and 5),
  note text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists task_feedback_task_idx on public.task_feedback(task_id);

-- Skill library with version history (SKILL.md content).
create table if not exists public.skills (
  id text primary key,                 -- e.g. 'search-terms-review'
  name text not null,
  department text not null default '',
  owner_email text,
  summary text not null default '',
  current_version text not null default '0.1.0',
  status text not null default 'draft' check (status in ('draft', 'live', 'retired')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.skill_versions (
  id uuid primary key default gen_random_uuid(),
  skill_id text not null references public.skills(id) on delete cascade,
  version text not null,
  content text not null,
  change_note text not null default '',
  created_by text,
  approved_by text,
  approved_at timestamptz,
  created_at timestamptz not null default now(),
  unique (skill_id, version)
);

-- Recurring agent jobs (daily alerts, weekly search-term review, monthly reports).
create table if not exists public.schedules (
  id uuid primary key default gen_random_uuid(),
  agent_id text not null,
  client_id uuid references public.clients(id) on delete cascade,
  project_id uuid references public.projects(id) on delete cascade,
  instruction text not null,
  cron text not null,                  -- e.g. '0 8 * * 1' = Mondays 08:00
  timezone text not null default 'Asia/Kolkata',
  enabled boolean not null default true,
  last_run_at timestamptz,
  next_run_at timestamptz,
  created_by text,
  created_at timestamptz not null default now()
);
create index if not exists schedules_due_idx on public.schedules(enabled, next_run_at);
create index if not exists schedules_client_idx on public.schedules(client_id);
create index if not exists schedules_project_idx on public.schedules(project_id);

-- ---------- updated_at triggers ----------
drop trigger if exists brand_profiles_updated_at on public.brand_profiles;
create trigger brand_profiles_updated_at before update on public.brand_profiles
  for each row execute function public.set_updated_at();
drop trigger if exists content_items_updated_at on public.content_items;
create trigger content_items_updated_at before update on public.content_items
  for each row execute function public.set_updated_at();
drop trigger if exists skills_updated_at on public.skills;
create trigger skills_updated_at before update on public.skills
  for each row execute function public.set_updated_at();

-- ---------- Row level security: team only ----------
do $$
declare t text;
begin
  foreach t in array array[
    'brand_profiles', 'client_contacts', 'competitors', 'client_connections', 'metrics_daily',
    'alerts', 'keywords', 'keyword_rankings', 'content_items', 'reports', 'experiments',
    'agent_runs', 'task_feedback', 'skills', 'skill_versions', 'schedules'
  ] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists "team full access" on public.%I', t);
    execute format(
      'create policy "team full access" on public.%I for all to authenticated using (public.is_team_member()) with check (public.is_team_member())',
      t
    );
  end loop;
end $$;

-- ---------- Seed the skill library index ----------
insert into public.skills (id, name, department, summary) values
  ('search-terms-review', 'Search terms review', 'Google Ads', 'Find search terms that spend without converting and propose negative keywords.'),
  ('technical-seo-audit', 'Technical SEO audit', 'AI SEO', 'Check indexing, crawl errors, speed, canonicals and structured data; rank fixes by impact.'),
  ('content-brief', 'Content brief', 'Content', 'Turn a keyword and audience profile into a brief the writer can follow.'),
  ('audience-profile', 'Audience profile', 'Shared', 'Build a per-location audience profile from reviews, queries, calls and CRM notes.'),
  ('policy-check', 'Policy and dark-pattern check', 'Shared', 'Check ads and pages against ad policies and India CCPA dark-pattern guidelines.')
on conflict (id) do nothing;
