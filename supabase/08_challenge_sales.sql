-- Sell-out challenge items tapped "sold" in the app, so counts stay right between daily reports.
create table if not exists public.challenge_sales (
  id             uuid primary key default gen_random_uuid(),
  sold_on        date not null,
  challenge_ends date not null,
  part           text not null,
  name           text,
  spiff          numeric(8,2) not null default 0,
  team_member_id uuid references public.team_members(id) on delete set null,
  created_at     timestamptz not null default now()
);
create index if not exists challenge_sales_ends on public.challenge_sales (challenge_ends, sold_on);
alter table public.challenge_sales enable row level security;
drop policy if exists "signed-in users full access" on public.challenge_sales;
create policy "signed-in users full access" on public.challenge_sales for all to authenticated using (true) with check (true);
grant select, insert, update, delete on public.challenge_sales to authenticated;
