-- Separate admin write policies on team_members (avoids two SELECT policies).
drop policy if exists "admins manage team" on public.team_members;
create policy "admins add team" on public.team_members
  for insert to authenticated with check (public.is_team_admin());
create policy "admins edit team" on public.team_members
  for update to authenticated using (public.is_team_admin()) with check (public.is_team_admin());
create policy "admins remove team" on public.team_members
  for delete to authenticated using (public.is_team_admin());
