-- Team members for the "Who's using it?" picker.
-- Names are NOT stored in this file (the repository is public); they are added directly in Supabase.
create table if not exists public.team_members (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  color       text not null default '#0A0094',
  role        text not null default 'sales' check (role in ('sales','driver','counter','manager')),
  active      boolean not null default true,
  sort_order  integer not null default 0
);
alter table public.team_members enable row level security;
drop policy if exists "signed-in users can read" on public.team_members;
create policy "signed-in users can read" on public.team_members for select to authenticated using (true);
revoke all on public.team_members from anon, authenticated;
grant select on public.team_members to authenticated;
