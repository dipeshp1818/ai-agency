-- Only signed-in users need to call is_team_member() (it powers the row level security rules).
revoke execute on function public.is_team_member() from public, anon;
grant execute on function public.is_team_member() to authenticated;
