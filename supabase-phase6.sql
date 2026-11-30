-- CreativeOS Phase 6 — Pro features (project task checklists)
-- Paste this whole file into Supabase: SQL Editor -> New query -> Run.
-- Run AFTER supabase-schema.sql (Phase 4) and supabase-phase5.sql.
-- Safe to run more than once.
--
-- Tasks belong to a project. Access follows the project role from
-- Phase 5 (public.project_role): anyone who can see the project can
-- see its tasks; owners and editors can add / tick / delete tasks;
-- viewers are read-only.

create table if not exists public.tasks (
  id text primary key,
  project_id text not null references public.projects (id) on delete cascade,
  title text not null,
  done boolean not null default false,
  created_at timestamptz not null default now()
);

alter table public.tasks enable row level security;

drop policy if exists "tasks select" on public.tasks;
create policy "tasks select" on public.tasks
  for select using (public.project_role(project_id) is not null);

drop policy if exists "tasks insert" on public.tasks;
create policy "tasks insert" on public.tasks
  for insert with check (public.project_role(project_id) in ('owner', 'editor'));

drop policy if exists "tasks update" on public.tasks;
create policy "tasks update" on public.tasks
  for update using (public.project_role(project_id) in ('owner', 'editor'))
  with check (public.project_role(project_id) in ('owner', 'editor'));

drop policy if exists "tasks delete" on public.tasks;
create policy "tasks delete" on public.tasks
  for delete using (public.project_role(project_id) in ('owner', 'editor'));
