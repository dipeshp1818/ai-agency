-- =============================================================
-- AI Agency – initial database schema
-- Run this once in Supabase: Dashboard -> SQL Editor -> New query -> paste -> Run
-- =============================================================

-- ---------- Team access ----------
-- Only emails in this table can read or write agency data,
-- even if someone else manages to create an account.
create table if not exists public.team_members (
  email text primary key,
  full_name text default '',
  role text not null default 'member' check (role in ('admin', 'manager', 'member')),
  created_at timestamptz not null default now()
);

create or replace function public.is_team_member()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.team_members
    where lower(email) = lower(coalesce(auth.jwt() ->> 'email', ''))
  );
$$;

-- ---------- Clients, projects, locations ----------
create table if not exists public.clients (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  industry text not null default '',
  website text not null default '',
  status text not null default 'onboarding' check (status in ('onboarding', 'active', 'paused')),
  created_at timestamptz not null default now()
);

create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients(id) on delete cascade,
  name text not null,
  services text[] not null default '{}',
  goal text not null default '',
  monthly_budget numeric not null default 0 check (monthly_budget >= 0),
  status text not null default 'active' check (status in ('active', 'paused', 'completed')),
  created_at timestamptz not null default now()
);
create index if not exists projects_client_idx on public.projects(client_id);

create table if not exists public.locations (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients(id) on delete cascade,
  city text not null,
  region text not null default '',
  gbp_profile text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists locations_client_idx on public.locations(client_id);

-- ---------- Agent work ----------
create table if not exists public.agent_tasks (
  id uuid primary key default gen_random_uuid(),
  client_id uuid references public.clients(id) on delete cascade,
  agent_id text not null,
  title text not null,
  detail text not null default '',
  risk text not null default 'low' check (risk in ('low', 'medium', 'high')),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected', 'done')),
  created_at timestamptz not null default now(),
  decided_at timestamptz,
  decided_by text
);
create index if not exists agent_tasks_status_idx on public.agent_tasks(status, created_at desc);

create table if not exists public.activity_log (
  id uuid primary key default gen_random_uuid(),
  actor text not null,
  action text not null,
  created_at timestamptz not null default now()
);

-- ---------- Row level security ----------
alter table public.team_members enable row level security;
alter table public.clients enable row level security;
alter table public.projects enable row level security;
alter table public.locations enable row level security;
alter table public.agent_tasks enable row level security;
alter table public.activity_log enable row level security;

-- Team members can see the team list; only manage it from the SQL editor / dashboard.
drop policy if exists "team can read team" on public.team_members;
create policy "team can read team" on public.team_members
  for select to authenticated using (public.is_team_member());

do $$
declare t text;
begin
  foreach t in array array['clients', 'projects', 'locations', 'agent_tasks', 'activity_log'] loop
    execute format('drop policy if exists "team full access" on public.%I', t);
    execute format(
      'create policy "team full access" on public.%I for all to authenticated using (public.is_team_member()) with check (public.is_team_member())',
      t
    );
  end loop;
end $$;

-- ---------- Add yourself ----------
-- Replace with your real email(s), then run:
-- insert into public.team_members (email, full_name, role) values ('you@youragency.com', 'Your Name', 'admin');
