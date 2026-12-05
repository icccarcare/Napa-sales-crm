-- NAPA CRM: Route Planner + Visits
-- Adds NEW tables only. Does not change or delete anything in "customers".
-- Safe to run more than once.

-- Weekly schedule: which days each customer is visited, and their stop order
create table if not exists public.route_customers (
  customer_id  bigint primary key references public.customers(id) on delete cascade,
  visit_days   text[] not null default '{}',
  day_order    jsonb  not null default '{}'::jsonb,
  geo_source   text
);

-- One-date changes: add an extra stop, or skip a scheduled one
create table if not exists public.route_changes (
  route_date   date    not null,
  customer_id  bigint  not null references public.customers(id) on delete cascade,
  included     boolean not null,
  primary key (route_date, customer_id)
);

-- One row per visit
create table if not exists public.visits (
  id               uuid primary key default gen_random_uuid(),
  customer_id      bigint not null references public.customers(id) on delete cascade,
  visit_date       date not null,
  status           text not null default 'counting'
                   check (status in ('counting','picking','completed')),
  started_at       timestamptz not null default now(),
  completed_at     timestamptz,
  duration_minutes integer,
  notes            text,
  rep_name         text
);
create index if not exists visits_date on public.visits (visit_date desc, started_at desc);
create index if not exists visits_customer on public.visits (customer_id);

-- What was counted / needed / pulled on each visit
create table if not exists public.visit_items (
  visit_id     uuid not null references public.visits(id) on delete cascade,
  item_id      text not null,
  part_num     text,
  description  text,
  category     text,
  pos          integer,
  min_stock    integer,
  on_hand      integer,
  need         integer not null default 0 check (need >= 0),
  picked       boolean not null default false,
  primary key (visit_id, item_id)
);

-- Security: only signed-in users can read or change these
alter table public.route_customers enable row level security;
alter table public.route_changes   enable row level security;
alter table public.visits          enable row level security;
alter table public.visit_items     enable row level security;

drop policy if exists "signed-in users full access" on public.route_customers;
drop policy if exists "signed-in users full access" on public.route_changes;
drop policy if exists "signed-in users full access" on public.visits;
drop policy if exists "signed-in users full access" on public.visit_items;
create policy "signed-in users full access" on public.route_customers for all to authenticated using (true) with check (true);
create policy "signed-in users full access" on public.route_changes   for all to authenticated using (true) with check (true);
create policy "signed-in users full access" on public.visits          for all to authenticated using (true) with check (true);
create policy "signed-in users full access" on public.visit_items     for all to authenticated using (true) with check (true);

grant select, insert, update, delete on public.route_customers, public.route_changes, public.visits, public.visit_items to authenticated;
