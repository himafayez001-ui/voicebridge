-- create tasks table
-- VoiceBridge optional sync: one row per task, owned by the signed-in user.
-- Sync is OFF by default in the app; rows exist only for users who opt in
-- and sign in. RLS makes every row visible/writable only to its owner.

create table public.tasks (
  id          bigint generated always as identity primary key,
  owner_id    text not null default auth.uid() references auth."user"(id) on delete cascade,
  client_id   text not null,               -- the app's local task id, stable across devices
  title       text not null,
  raw         text,
  done        boolean not null default false,
  priority    text not null default 'medium' check (priority in ('high', 'medium', 'low')),
  category    text not null default 'general',
  date_label  text,                        -- e.g. 'بكرة' as the app displays it
  time_label  text,                        -- e.g. '3:30 العصر'
  due_at      timestamptz,
  amount      numeric,                     -- first extracted amount, for querying/totals
  currency    text,                        -- its currency, e.g. 'EGP'
  amounts     jsonb not null default '[]'::jsonb,  -- all extracted amounts [{value, currency, label}]
  people      jsonb not null default '[]'::jsonb,  -- extracted people ["أحمد", ...]
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (owner_id, client_id)
);

create index tasks_owner_idx on public.tasks (owner_id);
create index tasks_owner_due_idx on public.tasks (owner_id, due_at);

-- New tables get RLS automatically; state it anyway, so the migration
-- doesn't depend on that default. Never disable it.
alter table public.tasks enable row level security;

create policy "tasks_select_own" on public.tasks for select
  to authenticated using ((select auth.uid()) = owner_id);
create policy "tasks_insert_own" on public.tasks for insert
  to authenticated with check ((select auth.uid()) = owner_id);
create policy "tasks_update_own" on public.tasks for update
  to authenticated using ((select auth.uid()) = owner_id)
  with check ((select auth.uid()) = owner_id);
create policy "tasks_delete_own" on public.tasks for delete
  to authenticated using ((select auth.uid()) = owner_id);

-- The Data API reaches a table only after a grant; RLS then filters rows.
-- No anon grant: signed-out callers cannot reach tasks at all.
grant select, insert, update, delete on public.tasks to authenticated;
