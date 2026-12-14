-- Delivery car trackers (Bouncie). Already applied to the live database.
-- Secrets are NOT in this file: the Bouncie client secret lives in Supabase Edge Function secrets,
-- and the webhook password is a row in bouncie_settings (key = 'webhook_key') that is added by hand.

create table if not exists public.bouncie_settings (key text primary key, value text not null);
create table if not exists public.bouncie_tokens (
  id int primary key default 1 check (id = 1),
  access_token text, refresh_token text, expires_at timestamptz, updated_at timestamptz default now());
create table if not exists public.bouncie_vehicles (
  imei text primary key, nickname text, make text, model text,
  last_lat double precision, last_lng double precision, last_speed numeric,
  last_seen timestamptz, updated_at timestamptz default now());
create table if not exists public.bouncie_events (
  id bigint generated always as identity primary key,
  imei text, event_type text, payload jsonb, received_at timestamptz default now());
create index if not exists bouncie_events_imei_time on public.bouncie_events (imei, received_at desc);

create table if not exists public.bouncie_deliveries (
  id bigint generated always as identity primary key,
  transaction_id text unique,
  imei text not null,
  car_name text,
  customer_id bigint references public.customers(id) on delete cascade,
  arrived_at timestamptz not null,
  departed_at timestamptz,
  lat double precision, lng double precision, distance_m numeric,
  created_at timestamptz default now());
create index if not exists bouncie_deliveries_customer on public.bouncie_deliveries (customer_id, arrived_at desc);
create index if not exists bouncie_deliveries_time on public.bouncie_deliveries (arrived_at desc);

alter table public.bouncie_settings enable row level security;
alter table public.bouncie_tokens enable row level security;
alter table public.bouncie_vehicles enable row level security;
alter table public.bouncie_events enable row level security;
alter table public.bouncie_deliveries enable row level security;
revoke all on public.bouncie_settings, public.bouncie_tokens, public.bouncie_events from anon, authenticated;
revoke all on public.bouncie_vehicles, public.bouncie_deliveries from anon, authenticated;
grant select on public.bouncie_vehicles, public.bouncie_deliveries to authenticated;
create policy "signed in users read vehicles" on public.bouncie_vehicles for select to authenticated using (true);
create policy "signed in users read deliveries" on public.bouncie_deliveries for select to authenticated using (true);

-- Nearest customer with a real map pin within p_radius metres of a point.
-- Ignores customers saved at the app's old store point (placeholder, no real pin), and anything within 150 m of
-- our own parking lot (33.4090, -96.9415, shared with Big Brand Pilot Point): that counts as "at NAPA", not a delivery.
create or replace function public.nearest_customer(p_lat double precision, p_lng double precision, p_radius numeric default 100)
returns table (id bigint, name text, distance_m numeric)
language sql stable
set search_path to 'public'
as $$
  with here as (
    select (6371000 * 2 * asin(sqrt(
      power(sin(radians(33.4090 - p_lat) / 2), 2) +
      cos(radians(p_lat)) * cos(radians(33.4090)) * power(sin(radians(-96.9415 - p_lng) / 2), 2)
    )))::numeric as lot_dist
  )
  select c.id, c.name, d.dist
  from customers c
  cross join here
  cross join lateral (
    select (6371000 * 2 * asin(sqrt(
      power(sin(radians(c.lat - p_lat) / 2), 2) +
      cos(radians(p_lat)) * cos(radians(c.lat)) * power(sin(radians(c.lng - p_lng) / 2), 2)
    )))::numeric as dist
  ) d
  where c.lat is not null and c.lng is not null
    and not (abs(c.lat - 33.3998) < 0.0003 and abs(c.lng + 96.9601) < 0.0003)
    and d.dist <= p_radius
    and here.lot_dist > 150
  order by d.dist
  limit 1;
$$;
revoke all on function public.nearest_customer(double precision, double precision, numeric) from public, anon, authenticated;
