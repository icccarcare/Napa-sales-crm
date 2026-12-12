-- To-do tasks: assigned to a team member, optionally tied to a customer, with a due date.
create table if not exists public.tasks (
  id           uuid primary key default gen_random_uuid(),
  title        text not null,
  notes        text,
  customer_id  bigint references public.customers(id) on delete set null,
  assigned_to  uuid references public.team_members(id) on delete set null,
  due_date     date,
  done         boolean not null default false,
  done_at      timestamptz,
  created_by   text,
  created_at   timestamptz not null default now()
);
create index if not exists tasks_open on public.tasks (done, due_date);
alter table public.tasks enable row level security;
drop policy if exists "signed-in users full access" on public.tasks;
create policy "signed-in users full access" on public.tasks for all to authenticated using (true) with check (true);
grant select, insert, update, delete on public.tasks to authenticated;
