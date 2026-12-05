-- Daily sales TEAM report shown on the Home page. One row per report date.
-- The app can only read it; rows are loaded from the daily reports.
create table if not exists public.sales_reports (
  report_date date primary key,
  data        jsonb not null,
  loaded_at   timestamptz not null default now()
);
alter table public.sales_reports enable row level security;
drop policy if exists "signed-in users can read" on public.sales_reports;
create policy "signed-in users can read" on public.sales_reports for select to authenticated using (true);
revoke all on public.sales_reports from anon, authenticated;
grant select on public.sales_reports to authenticated;
