-- CreativeOS Phase 4 — Supabase schema
-- Paste this whole file into Supabase: SQL Editor -> New query -> Run.
-- Safe to run more than once.

create table if not exists public.profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default 'Creator',
  workspace text not null default 'CreativeOS'
);

create table if not exists public.projects (
  id text primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null,
  status text not null default 'Planning',
  progress int not null default 0,
  due date,
  notes text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists public.events (
  id text primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null,
  date date not null,
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
alter table public.projects enable row level security;
alter table public.events enable row level security;

-- Each user can only see and change their own rows.
drop policy if exists "profiles select own" on public.profiles;
create policy "profiles select own" on public.profiles for select using (auth.uid() = user_id);
drop policy if exists "profiles insert own" on public.profiles;
create policy "profiles insert own" on public.profiles for insert with check (auth.uid() = user_id);
drop policy if exists "profiles update own" on public.profiles;
create policy "profiles update own" on public.profiles for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "profiles delete own" on public.profiles;
create policy "profiles delete own" on public.profiles for delete using (auth.uid() = user_id);

drop policy if exists "projects select own" on public.projects;
create policy "projects select own" on public.projects for select using (auth.uid() = user_id);
drop policy if exists "projects insert own" on public.projects;
create policy "projects insert own" on public.projects for insert with check (auth.uid() = user_id);
drop policy if exists "projects update own" on public.projects;
create policy "projects update own" on public.projects for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "projects delete own" on public.projects;
create policy "projects delete own" on public.projects for delete using (auth.uid() = user_id);

drop policy if exists "events select own" on public.events;
create policy "events select own" on public.events for select using (auth.uid() = user_id);
drop policy if exists "events insert own" on public.events;
create policy "events insert own" on public.events for insert with check (auth.uid() = user_id);
drop policy if exists "events update own" on public.events;
create policy "events update own" on public.events for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "events delete own" on public.events;
create policy "events delete own" on public.events for delete using (auth.uid() = user_id);
