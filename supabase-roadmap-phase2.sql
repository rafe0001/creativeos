-- CreativeOS Roadmap Phase 2 — AI platform tables (jobs, assets,
-- models, workflows)
-- Paste this whole file into Supabase: SQL Editor -> New query -> Run.
-- Run once, AFTER supabase-schema.sql (Phase 4), supabase-phase5.sql
-- and supabase-phase6.sql. Safe to run more than once.
--
-- These four tables are the data foundation for the AI generation
-- platform (Roadmap Phases 3+): every image/video/voice generation
-- becomes a row in jobs, its outputs land in assets, the AI models
-- installed on the local worker are registered in models, and saved
-- node workflows live in workflows.
--
-- Access model (same style as the existing tables):
-- - jobs, assets, workflows are owned by one user (user_id) and only
--   that user can see or change their rows. project_id is nullable:
--   a job or asset can exist outside a project, and when the project
--   is deleted the row is kept with project_id set to null.
-- - models is the exception: the model registry is shared/global.
--   user_id is NULLABLE — null means a built-in/global model (e.g.
--   Stable Diffusion 1.5 registered by the platform). Everyone signed
--   in can READ all models; a user can only create, change or delete
--   models they own (user_id = their id). Global rows can therefore
--   only be managed from the Supabase dashboard / service role.

create table if not exists public.jobs (
  id text primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  project_id text references public.projects (id) on delete set null,
  type text not null default 'image'
    check (type in ('image', 'video', 'audio', 'upscale', 'workflow')),
  status text not null default 'queued'
    check (status in ('queued', 'running', 'succeeded', 'failed', 'cancelled')),
  model text not null default '',
  prompt text not null default '',
  params jsonb not null default '{}'::jsonb,
  output_url text,
  error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.assets (
  id text primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  project_id text references public.projects (id) on delete set null,
  job_id text references public.jobs (id) on delete set null,
  kind text not null default 'image'
    check (kind in ('image', 'video', 'audio', 'other')),
  name text not null default '',
  url text not null default '',
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.models (
  id text primary key,
  user_id uuid references auth.users (id) on delete cascade,
  name text not null,
  kind text not null default 'image'
    check (kind in ('image', 'video', 'llm', 'audio', 'upscale', 'other')),
  source text not null default '',
  license text not null default '',
  config jsonb not null default '{}'::jsonb,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.workflows (
  id text primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null default '',
  definition jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.jobs enable row level security;
alter table public.assets enable row level security;
alter table public.models enable row level security;
alter table public.workflows enable row level security;

-- Jobs: owner only.
drop policy if exists "jobs select own" on public.jobs;
create policy "jobs select own" on public.jobs for select using (auth.uid() = user_id);
drop policy if exists "jobs insert own" on public.jobs;
create policy "jobs insert own" on public.jobs for insert with check (auth.uid() = user_id);
drop policy if exists "jobs update own" on public.jobs;
create policy "jobs update own" on public.jobs for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "jobs delete own" on public.jobs;
create policy "jobs delete own" on public.jobs for delete using (auth.uid() = user_id);

-- Assets: owner only.
drop policy if exists "assets select own" on public.assets;
create policy "assets select own" on public.assets for select using (auth.uid() = user_id);
drop policy if exists "assets insert own" on public.assets;
create policy "assets insert own" on public.assets for insert with check (auth.uid() = user_id);
drop policy if exists "assets update own" on public.assets;
create policy "assets update own" on public.assets for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "assets delete own" on public.assets;
create policy "assets delete own" on public.assets for delete using (auth.uid() = user_id);

-- Models: readable by every signed-in user (shared registry, includes
-- global rows where user_id is null); writable only by the owner.
-- An insert must always carry the caller's own user_id, so nobody can
-- create or claim a global row through the API.
drop policy if exists "models select all" on public.models;
create policy "models select all" on public.models for select using (auth.uid() is not null);
drop policy if exists "models insert own" on public.models;
create policy "models insert own" on public.models for insert with check (auth.uid() = user_id);
drop policy if exists "models update own" on public.models;
create policy "models update own" on public.models for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "models delete own" on public.models;
create policy "models delete own" on public.models for delete using (auth.uid() = user_id);

-- Workflows: owner only.
drop policy if exists "workflows select own" on public.workflows;
create policy "workflows select own" on public.workflows for select using (auth.uid() = user_id);
drop policy if exists "workflows insert own" on public.workflows;
create policy "workflows insert own" on public.workflows for insert with check (auth.uid() = user_id);
drop policy if exists "workflows update own" on public.workflows;
create policy "workflows update own" on public.workflows for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "workflows delete own" on public.workflows;
create policy "workflows delete own" on public.workflows for delete using (auth.uid() = user_id);
