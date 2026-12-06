-- KPI owners: a goal (KPI) can be owned by an AI agent or a team member.
-- Additive only: two new nullable columns and an index. Existing goals keep working with no owner.

alter table public.goals add column if not exists owner_type text
  check (owner_type is null or owner_type in ('member', 'agent'));
alter table public.goals add column if not exists owner text;  -- agent id or member email
alter table public.goals add column if not exists notes text not null default '';

create index if not exists goals_owner_idx on public.goals(owner_type, owner) where deleted_at is null;
