-- Run this in Supabase Dashboard → SQL Editor before enabling the app.

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null,
  gender text,
  age integer check (age between 13 and 120),
  storage_consent boolean not null default true,
  onboarding_complete boolean not null default false,
  avatar_url text,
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

create index if not exists usage_events_user_created_idx
  on public.usage_events (user_id, created_at desc);

create table if not exists public.family_invites (
  id uuid primary key default gen_random_uuid(),
  inviter_id uuid not null references auth.users(id) on delete cascade,
  contact text not null,
  contact_type text not null check (contact_type in ('email', 'phone')),
  relationship text,
  token text not null unique,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'revoked')),
  created_at timestamptz not null default now()
);

create index if not exists family_invites_inviter_idx
  on public.family_invites (inviter_id, created_at desc);

-- Keep profiles.updated_at honest.
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists profiles_set_updated_at on public.profiles;
create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- With "Automatically expose new tables" OFF, expose only the operations this
-- browser app needs. Anonymous visitors receive no database access.
grant select, insert, update, delete on public.profiles to authenticated;
grant select, insert, delete on public.usage_events to authenticated;
grant select, insert, update, delete on public.family_invites to authenticated;

alter table public.profiles enable row level security;
alter table public.usage_events enable row level security;
alter table public.family_invites enable row level security;

drop policy if exists "Users manage their own profile" on public.profiles;
create policy "Users manage their own profile" on public.profiles
  for all using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

drop policy if exists "Users manage their own usage events" on public.usage_events;
create policy "Users manage their own usage events" on public.usage_events
  for all using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

drop policy if exists "Users manage their own family invites" on public.family_invites;
create policy "Users manage their own family invites" on public.family_invites
  for all using ((select auth.uid()) = inviter_id) with check ((select auth.uid()) = inviter_id);

-- 24-hour retention for usage events. Requires pg_cron (Database → Extensions).
-- The app promises check history is removed automatically after 24 hours; this
-- job is what actually delivers that promise.
create extension if not exists pg_cron;
select cron.schedule(
  'raksha-purge-usage-events',
  '17 * * * *',
  $$delete from public.usage_events where created_at < now() - interval '24 hours'$$
);
