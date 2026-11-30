-- CreativeOS Phase 5 — Collaboration (project sharing)
-- Paste this whole file into Supabase: SQL Editor -> New query -> Run.
-- Run AFTER supabase-schema.sql (Phase 4). Safe to run more than once.
--
-- Model: a project has one owner (projects.user_id) plus any number of
-- invited members in project_members, keyed by email, so you can invite
-- someone before they have an account — the share appears the moment
-- they sign up / log in with that email. Roles: editor (can change the
-- project) and viewer (read-only). Only the owner can share, unshare
-- or delete the project.

create table if not exists public.project_members (
  project_id text not null references public.projects (id) on delete cascade,
  member_email text not null,
  role text not null default 'viewer' check (role in ('editor', 'viewer')),
  created_at timestamptz not null default now(),
  primary key (project_id, member_email)
);

alter table public.project_members enable row level security;

-- Helper: the caller's role on one project ('owner' | 'editor' |
-- 'viewer' | null). SECURITY DEFINER so the policies below can use it
-- without projects <-> project_members policy recursion.
create or replace function public.project_role(pid text)
returns text
language sql
stable
security definer
set search_path = public
as $$
  select case
    when exists (
      select 1 from projects p where p.id = pid and p.user_id = auth.uid()
    ) then 'owner'
    when exists (
      select 1 from project_members m
      where m.project_id = pid
        and m.member_email = lower(auth.jwt() ->> 'email')
        and m.role = 'editor'
    ) then 'editor'
    when exists (
      select 1 from project_members m
      where m.project_id = pid
        and m.member_email = lower(auth.jwt() ->> 'email')
    ) then 'viewer'
    else null
  end;
$$;

-- Projects: visible to owner + invited members; editable by owner +
-- editors; deletable by the owner only. (Replaces the Phase 4
-- own-only select/update/delete policies; insert stays owner-only.)
-- The direct "auth.uid() = user_id" branch matters: a policy that only
-- calls project_role() cannot see a row inserted by the very statement
-- being checked, so owner inserts with RETURNING would be rejected.
drop policy if exists "projects select own" on public.projects;
drop policy if exists "projects select shared" on public.projects;
create policy "projects select shared" on public.projects
  for select using (auth.uid() = user_id or public.project_role(id) is not null);

drop policy if exists "projects update own" on public.projects;
drop policy if exists "projects update shared" on public.projects;
create policy "projects update shared" on public.projects
  for update using (auth.uid() = user_id or public.project_role(id) in ('owner', 'editor'))
  with check (auth.uid() = user_id or public.project_role(id) in ('owner', 'editor'));

drop policy if exists "projects delete own" on public.projects;
drop policy if exists "projects delete shared" on public.projects;
create policy "projects delete shared" on public.projects
  for delete using (auth.uid() = user_id or public.project_role(id) = 'owner');

-- Memberships: anyone with a role on the project can see its member
-- list; only the owner can invite or change roles; the owner or the
-- member themselves can remove a membership (leave).
drop policy if exists "members select" on public.project_members;
create policy "members select" on public.project_members
  for select using (public.project_role(project_id) is not null);

drop policy if exists "members insert" on public.project_members;
create policy "members insert" on public.project_members
  for insert with check (
    public.project_role(project_id) = 'owner'
    and member_email <> lower(auth.jwt() ->> 'email')
  );

drop policy if exists "members update" on public.project_members;
create policy "members update" on public.project_members
  for update using (public.project_role(project_id) = 'owner')
  with check (public.project_role(project_id) = 'owner');

drop policy if exists "members delete" on public.project_members;
create policy "members delete" on public.project_members
  for delete using (
    public.project_role(project_id) = 'owner'
    or member_email = lower(auth.jwt() ->> 'email')
  );
