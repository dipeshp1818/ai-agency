-- =============================================================
-- AI Agency – workspace: people + agents working together
-- Tasks (assigned to a person OR an agent), client team, attendance, timesheets,
-- goals, backlinks, social posts, documents. Additive only.
-- =============================================================

-- ---------- Team profile fields ----------
alter table public.team_members
  add column if not exists job_title text not null default '',
  add column if not exists department text not null default '',
  add column if not exists phone text not null default '',
  add column if not exists is_active boolean not null default true,
  add column if not exists joined_on date;

-- Helper: the signed-in person's email (lower case).
create or replace function public.current_email()
returns text
language sql
stable
set search_path = ''
as $$ select lower(coalesce(auth.jwt() ->> 'email', '')) $$;

-- ---------- Clients ----------
alter table public.clients
  add column if not exists contract_type text not null default 'retainer'
    check (contract_type in ('retainer', 'project', 'hourly', 'trial'));

-- People assigned to a client (agents are assigned per project).
create table if not exists public.client_members (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients(id) on delete cascade,
  member_email text not null,
  role text not null default '',
  created_at timestamptz not null default now(),
  deleted_at timestamptz,
  deleted_by text
);
create unique index if not exists client_members_unique_idx on public.client_members(client_id, lower(member_email)) where deleted_at is null;

-- ---------- Tasks: for people AND agents ----------
create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  client_id uuid references public.clients(id) on delete set null,
  project_id uuid references public.projects(id) on delete set null,
  title text not null,
  description text not null default '',
  service text,
  status text not null default 'todo' check (status in ('todo', 'in_progress', 'review', 'done', 'blocked')),
  priority text not null default 'medium' check (priority in ('low', 'medium', 'high', 'urgent')),
  due_date date,
  assignee_type text not null default 'member' check (assignee_type in ('member', 'agent')),
  assignee text,                         -- member email or agent id
  estimate_hours numeric,
  agent_task_id uuid references public.agent_tasks(id) on delete set null,  -- the suggestion an agent produced
  created_by text,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  deleted_by text
);
create index if not exists tasks_client_idx on public.tasks(client_id);
create index if not exists tasks_project_idx on public.tasks(project_id);
create index if not exists tasks_assignee_idx on public.tasks(assignee);
create index if not exists tasks_due_idx on public.tasks(status, due_date);
create index if not exists tasks_agent_task_idx on public.tasks(agent_task_id);

-- ---------- Time and attendance (people) ----------
create table if not exists public.time_entries (
  id uuid primary key default gen_random_uuid(),
  member_email text not null,
  client_id uuid references public.clients(id) on delete set null,
  project_id uuid references public.projects(id) on delete set null,
  task_id uuid references public.tasks(id) on delete set null,
  date date not null default current_date,
  minutes int not null check (minutes > 0 and minutes <= 1440),
  note text not null default '',
  billable boolean not null default true,
  created_at timestamptz not null default now(),
  deleted_at timestamptz,
  deleted_by text
);
create index if not exists time_entries_member_idx on public.time_entries(lower(member_email), date desc);
create index if not exists time_entries_client_idx on public.time_entries(client_id, date desc);
create index if not exists time_entries_project_idx on public.time_entries(project_id);
create index if not exists time_entries_task_idx on public.time_entries(task_id);

create table if not exists public.attendance (
  id uuid primary key default gen_random_uuid(),
  member_email text not null,
  date date not null default current_date,
  status text not null default 'present' check (status in ('present', 'wfh', 'half_day', 'leave', 'holiday')),
  check_in timestamptz,
  check_out timestamptz,
  note text not null default '',
  created_at timestamptz not null default now()
);
create unique index if not exists attendance_unique_idx on public.attendance(lower(member_email), date);

-- ---------- Client work records ----------
create table if not exists public.goals (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients(id) on delete cascade,
  project_id uuid references public.projects(id) on delete set null,
  metric text not null,                 -- e.g. "Leads", "Organic clicks", "Cost per lead"
  target numeric not null,
  current_value numeric not null default 0,
  unit text not null default '',
  direction text not null default 'up' check (direction in ('up', 'down')),  -- down = lower is better (e.g. CPL)
  period text not null default 'monthly',
  created_at timestamptz not null default now(),
  deleted_at timestamptz,
  deleted_by text
);
create index if not exists goals_client_idx on public.goals(client_id);
create index if not exists goals_project_idx on public.goals(project_id);

create table if not exists public.backlinks (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients(id) on delete cascade,
  project_id uuid references public.projects(id) on delete set null,
  source_url text not null,
  target_url text not null default '',
  anchor_text text not null default '',
  domain_authority int,
  link_type text not null default 'dofollow',
  status text not null default 'planned' check (status in ('planned', 'outreach', 'live', 'lost')),
  acquired_on date,
  created_at timestamptz not null default now(),
  deleted_at timestamptz,
  deleted_by text
);
create index if not exists backlinks_client_idx on public.backlinks(client_id);
create index if not exists backlinks_project_idx on public.backlinks(project_id);

create table if not exists public.social_posts (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients(id) on delete cascade,
  project_id uuid references public.projects(id) on delete set null,
  platform text not null default 'instagram',
  content text not null default '',
  scheduled_for timestamptz,
  status text not null default 'draft' check (status in ('draft', 'review', 'approved', 'scheduled', 'published')),
  post_url text not null default '',
  created_by text,
  created_at timestamptz not null default now(),
  deleted_at timestamptz,
  deleted_by text
);
create index if not exists social_posts_client_idx on public.social_posts(client_id);
create index if not exists social_posts_project_idx on public.social_posts(project_id);

create table if not exists public.documents (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients(id) on delete cascade,
  project_id uuid references public.projects(id) on delete set null,
  title text not null,
  url text not null default '',          -- link to Google Drive, Docs, Figma…
  doc_type text not null default 'other',
  notes text not null default '',
  created_by text,
  created_at timestamptz not null default now(),
  deleted_at timestamptz,
  deleted_by text
);
create index if not exists documents_client_idx on public.documents(client_id);
create index if not exists documents_project_idx on public.documents(project_id);

-- ---------- updated_at ----------
drop trigger if exists tasks_updated_at on public.tasks;
create trigger tasks_updated_at before update on public.tasks
  for each row execute function public.set_updated_at();

-- ---------- Security ----------
-- Shared work tables: team reads/adds/edits, admins permanently delete.
do $$
declare t text;
begin
  foreach t in array array['client_members', 'tasks', 'goals', 'backlinks', 'social_posts', 'documents'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists "team read" on public.%I', t);
    execute format('drop policy if exists "team add" on public.%I', t);
    execute format('drop policy if exists "team edit" on public.%I', t);
    execute format('drop policy if exists "admins delete" on public.%I', t);
    execute format('create policy "team read" on public.%I for select to authenticated using (public.is_team_member())', t);
    execute format('create policy "team add" on public.%I for insert to authenticated with check (public.is_team_member())', t);
    execute format('create policy "team edit" on public.%I for update to authenticated using (public.is_team_member()) with check (public.is_team_member())', t);
    execute format('create policy "admins delete" on public.%I for delete to authenticated using (public.is_team_admin())', t);
  end loop;
end $$;

-- Personal tables: everyone on the team can see them; you can only add/edit your OWN rows (admins can edit anyone's).
do $$
declare t text;
begin
  foreach t in array array['time_entries', 'attendance'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists "team read" on public.%I', t);
    execute format('drop policy if exists "own add" on public.%I', t);
    execute format('drop policy if exists "own edit" on public.%I', t);
    execute format('drop policy if exists "admins delete" on public.%I', t);
    execute format('create policy "team read" on public.%I for select to authenticated using (public.is_team_member())', t);
    execute format(
      'create policy "own add" on public.%I for insert to authenticated with check (public.is_team_member() and (lower(member_email) = public.current_email() or public.is_team_admin()))',
      t
    );
    execute format(
      'create policy "own edit" on public.%I for update to authenticated using (public.is_team_member() and (lower(member_email) = public.current_email() or public.is_team_admin())) with check (public.is_team_member() and (lower(member_email) = public.current_email() or public.is_team_admin()))',
      t
    );
    execute format('create policy "admins delete" on public.%I for delete to authenticated using (public.is_team_admin())', t);
  end loop;
end $$;

-- Change history on all new tables
do $$
declare t text;
begin
  foreach t in array array['client_members', 'tasks', 'time_entries', 'attendance', 'goals', 'backlinks', 'social_posts', 'documents'] loop
    execute format('drop trigger if exists %I on public.%I', t || '_history', t);
    execute format(
      'create trigger %I after update or delete on public.%I for each row execute function public.capture_history()',
      t || '_history', t
    );
  end loop;
end $$;
