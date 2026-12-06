-- =============================================================
-- AI Agency – data safety
-- 1. record_history: every UPDATE and DELETE on business tables is copied here
--    (old row, new row, who, when). Append-only: nobody can edit or delete it through the API.
-- 2. Soft delete: deleted_at / deleted_by columns. The app "deletes" by setting these,
--    so items go to Trash and can be restored.
-- 3. Permanent DELETE is allowed for admins only. Even then, the deleted row is kept in record_history
--    and can be restored with public.restore_deleted_row(history_id).
-- =============================================================

-- ---------- 1. Change history ----------
create table if not exists public.record_history (
  id bigint generated always as identity primary key,
  table_name text not null,
  record_id text,
  operation text not null check (operation in ('UPDATE', 'DELETE')),
  old_data jsonb not null,
  new_data jsonb,
  changed_by text,
  changed_at timestamptz not null default now()
);
create index if not exists record_history_lookup_idx on public.record_history(table_name, record_id, changed_at desc);
create index if not exists record_history_time_idx on public.record_history(changed_at desc);

alter table public.record_history enable row level security;
drop policy if exists "team can read history" on public.record_history;
create policy "team can read history" on public.record_history
  for select to authenticated using (public.is_team_member());
-- No insert/update/delete policies: only the trigger below can write, and nobody can change history.
revoke insert, update, delete, truncate on public.record_history from anon, authenticated;

create or replace function public.capture_history()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  old_row jsonb := to_jsonb(old);
  new_row jsonb := case when tg_op = 'UPDATE' then to_jsonb(new) else null end;
begin
  if tg_op = 'UPDATE' and old_row = new_row then
    return new;
  end if;
  insert into public.record_history (table_name, record_id, operation, old_data, new_data, changed_by)
  values (
    tg_table_name,
    coalesce(old_row ->> 'id', old_row ->> 'client_id', old_row ->> 'email'),
    tg_op,
    old_row,
    new_row,
    coalesce(auth.jwt() ->> 'email', current_user)
  );
  return coalesce(new, old);
end;
$$;
revoke execute on function public.capture_history() from public, anon, authenticated;

do $$
declare t text;
begin
  foreach t in array array[
    'clients', 'projects', 'locations', 'agent_tasks', 'custom_agents', 'team_members',
    'brand_profiles', 'client_contacts', 'competitors', 'client_connections', 'alerts',
    'keywords', 'content_items', 'reports', 'experiments', 'skills', 'skill_versions', 'schedules'
  ] loop
    execute format('drop trigger if exists %I on public.%I', t || '_history', t);
    execute format(
      'create trigger %I after update or delete on public.%I for each row execute function public.capture_history()',
      t || '_history', t
    );
  end loop;
end $$;

-- ---------- 2. Soft delete columns ----------
do $$
declare t text;
begin
  foreach t in array array[
    'clients', 'projects', 'locations', 'custom_agents', 'client_contacts', 'competitors',
    'client_connections', 'keywords', 'content_items', 'reports', 'experiments', 'schedules'
  ] loop
    execute format('alter table public.%I add column if not exists deleted_at timestamptz', t);
    execute format('alter table public.%I add column if not exists deleted_by text', t);
  end loop;
end $$;

-- ---------- 3. Only admins can permanently delete ----------
-- Replace each "team full access" policy with: team can read/add/edit, admins can delete.
do $$
declare t text;
begin
  foreach t in array array[
    'clients', 'projects', 'locations', 'agent_tasks', 'activity_log', 'custom_agents',
    'brand_profiles', 'client_contacts', 'competitors', 'client_connections', 'metrics_daily',
    'alerts', 'keywords', 'keyword_rankings', 'content_items', 'reports', 'experiments',
    'agent_runs', 'task_feedback', 'skills', 'skill_versions', 'schedules'
  ] loop
    execute format('drop policy if exists "team full access" on public.%I', t);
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

-- The activity feed is append-only: nobody edits past activity.
drop policy if exists "team edit" on public.activity_log;

-- ---------- 4. Restore a permanently deleted row (admins) ----------
create or replace function public.restore_deleted_row(history_id bigint)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  h public.record_history;
begin
  if not public.is_team_admin() then
    raise exception 'Only admins can restore deleted rows';
  end if;
  select * into h from public.record_history where id = history_id and operation = 'DELETE';
  if not found then
    raise exception 'No deleted row with history id %', history_id;
  end if;
  execute format(
    'insert into public.%I select * from jsonb_populate_record(null::public.%I, $1) on conflict do nothing',
    h.table_name, h.table_name
  ) using h.old_data;
  return format('Restored %s %s', h.table_name, coalesce(h.record_id, ''));
end;
$$;
revoke execute on function public.restore_deleted_row(bigint) from public, anon;
grant execute on function public.restore_deleted_row(bigint) to authenticated;
