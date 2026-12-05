-- =============================================================
-- AI Agency – v2: richer projects + custom agents
-- Run in Supabase SQL Editor AFTER 20261205000000_init.sql
-- =============================================================

alter table public.projects
  add column if not exists start_date date,
  add column if not exists kpi text not null default '',
  add column if not exists target_audience text not null default '',
  add column if not exists target_location_ids uuid[] not null default '{}',
  add column if not exists agent_ids text[] not null default '{}',
  -- [{ "id": "...", "category": "pain|desire|fear|objection|trust|trigger", "text": "...", "source": "..." }]
  add column if not exists psychology jsonb not null default '[]'::jsonb;

create table if not exists public.custom_agents (
  id text primary key,
  display_name text not null,
  role_title text not null,
  department text not null default 'shared',
  reports_to text,
  description text not null default '',
  autonomy int not null default 2 check (autonomy between 1 and 4),
  created_at timestamptz not null default now()
);

alter table public.custom_agents enable row level security;

drop policy if exists "team full access" on public.custom_agents;
create policy "team full access" on public.custom_agents
  for all to authenticated
  using (public.is_team_member())
  with check (public.is_team_member());
