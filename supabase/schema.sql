-- Run this in Supabase Dashboard → SQL Editor before enabling the app.
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null,
  gender text,
  age integer check (age between 13 and 120),
  storage_consent boolean not null default true,
  onboarding_complete boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.usage_events (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  event_type text not null,
  event_data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- With “Automatically expose new tables” OFF, expose only the operations this
-- browser app needs. Anonymous visitors receive no database access.
grant select, insert, update on public.profiles to authenticated;
grant select, insert on public.usage_events to authenticated;

alter table public.profiles enable row level security;
alter table public.usage_events enable row level security;

create policy "Users manage their own profile" on public.profiles
  for all using ((select auth.uid()) = id) with check ((select auth.uid()) = id);
create policy "Users manage their own usage events" on public.usage_events
  for all using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
