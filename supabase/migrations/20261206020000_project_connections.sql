-- =============================================================
-- AI Agency – project-level data connections + agent assignment mode
-- Additive only: no data is removed.
-- =============================================================

-- Connections (GA4, Search Console, Google Business Profile, Google Ads, Meta, CRM, website)
-- now belong to a PROJECT. client_id stays for fast filtering.
alter table public.client_connections
  add column if not exists project_id uuid references public.projects(id) on delete set null,
  add column if not exists notes text not null default '';
create index if not exists client_connections_project_idx on public.client_connections(project_id);

-- The same GA4 property / Ads account may be used by several projects of one client,
-- so uniqueness is now per project, and ignores items in Trash.
alter table public.client_connections drop constraint if exists client_connections_client_id_connector_id_account_ref_key;
create unique index if not exists client_connections_project_unique_idx on public.client_connections
  (coalesce(project_id, '00000000-0000-0000-0000-000000000000'::uuid), client_id, connector_id, lower(account_ref))
  where deleted_at is null;

-- How agents are assigned to a project:
--   auto   = ticking a service adds its agents (you can still add/remove agents by hand)
--   manual = services never change the agent list
alter table public.projects
  add column if not exists agent_mode text not null default 'auto' check (agent_mode in ('auto', 'manual'));
