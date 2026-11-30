# CreativeOS — Database Schema

PostgreSQL on Supabase. Every table has **Row Level Security (RLS)
enabled**. IDs for app-created rows are **text primary keys** generated
by the app (the pages' `uid()` helper), except `profiles`, which is
keyed by the Supabase auth user id.

Schema files, in the order they are run in the Supabase SQL editor:

1. `supabase-schema.sql` — project Phase 4 (core tables)
2. `supabase-phase5.sql` — project Phase 5 (collaboration)
3. `supabase-phase6.sql` — project Phase 6 (project tasks)
4. `supabase-roadmap-phase2.sql` — roadmap Phase 2 close-out
   (AI platform tables)

All four files are safe to run more than once.

## Core tables (supabase-schema.sql)

### profiles

One row per user, created on first load.

| Column | Type | Notes |
|---|---|---|
| user_id | uuid PK | FK → `auth.users(id)`, on delete cascade |
| display_name | text | default `'Creator'` |
| workspace | text | default `'CreativeOS'` |

**RLS:** select / insert / update / delete — own row only
(`auth.uid() = user_id`).

### projects

| Column | Type | Notes |
|---|---|---|
| id | text PK | app-generated |
| user_id | uuid | FK → `auth.users(id)`, cascade; the owner |
| name | text | |
| status | text | default `'Planning'` |
| progress | int | default 0 |
| due | date | nullable |
| notes | text | default `''` |
| created_at | timestamptz | default `now()` |

**RLS:** insert — owner only. Select / update / delete — widened by
Phase 5 (see below).

### events

Calendar events shown on the Calendar page.

| Column | Type | Notes |
|---|---|---|
| id | text PK | app-generated |
| user_id | uuid | FK → `auth.users(id)`, cascade |
| title | text | |
| date | date | |
| created_at | timestamptz | default `now()` |

**RLS:** select / insert / update / delete — own rows only.

## Collaboration (supabase-phase5.sql)

### project_members

Project sharing, keyed by **email** so someone can be invited before
they have an account; the share appears when they sign up with that
email.

| Column | Type | Notes |
|---|---|---|
| project_id | text | FK → `projects(id)`, cascade; part of PK |
| member_email | text | part of PK |
| role | text | `'editor'` or `'viewer'` (check constraint), default `'viewer'` |
| created_at | timestamptz | default `now()` |

**Helper:** `public.project_role(pid text)` — a SECURITY DEFINER
function returning the caller's role on a project: `'owner'`,
`'editor'`, `'viewer'` or null. It exists so policies on `projects`
and `project_members` can reference each other without recursion.
It also includes a direct `auth.uid() = user_id` branch so an owner
insert with RETURNING passes the select policy.

**RLS:**
- `projects` select — owner, or `project_role(id)` is not null
- `projects` update — owner or editor
- `projects` delete — owner only
- `project_members` select — anyone with a role on the project
- `project_members` insert / update — owner only (and never yourself)
- `project_members` delete — owner, or the member themselves (leave)

## Project tasks (supabase-phase6.sql)

### tasks

Checklist inside a project; when a project has tasks, its progress
follows the checklist (100% = Done).

| Column | Type | Notes |
|---|---|---|
| id | text PK | app-generated |
| project_id | text | FK → `projects(id)`, cascade |
| title | text | |
| done | boolean | default false |
| created_at | timestamptz | default `now()` |

**RLS:** follows `project_role()` — anyone who can see the project
can see its tasks; owners and editors can insert / update / delete;
viewers are read-only.

## AI platform tables (supabase-roadmap-phase2.sql)

### jobs

One row per AI generation request — this is the generation queue the
local worker (Roadmap Phase 3) will process.

| Column | Type | Notes |
|---|---|---|
| id | text PK | app-generated |
| user_id | uuid | FK → `auth.users(id)`, cascade |
| project_id | text | nullable; FK → `projects(id)`, on delete **set null** |
| type | text | `'image'`, `'video'`, `'audio'`, `'upscale'`, `'workflow'` (check), default `'image'` |
| status | text | `'queued'`, `'running'`, `'succeeded'`, `'failed'`, `'cancelled'` (check), default `'queued'` |
| model | text | model name/id used, default `''` |
| prompt | text | default `''` |
| params | jsonb | generation parameters, default `'{}'` |
| output_url | text | nullable; set when the job succeeds |
| error | text | nullable; set when the job fails |
| created_at | timestamptz | default `now()` |
| updated_at | timestamptz | default `now()` |

**RLS:** select / insert / update / delete — own rows only.

### assets

Files produced by jobs (or uploaded by the user): images, videos,
audio.

| Column | Type | Notes |
|---|---|---|
| id | text PK | app-generated |
| user_id | uuid | FK → `auth.users(id)`, cascade |
| project_id | text | nullable; FK → `projects(id)`, on delete set null |
| job_id | text | nullable; FK → `jobs(id)`, on delete set null |
| kind | text | `'image'`, `'video'`, `'audio'`, `'other'` (check), default `'image'` |
| name | text | default `''` |
| url | text | storage URL, default `''` |
| metadata | jsonb | default `'{}'` |
| created_at | timestamptz | default `now()` |
| updated_at | timestamptz | default `now()` |

**RLS:** select / insert / update / delete — own rows only.

### models

Registry of AI models available for generation. **Shared/global by
design:** `user_id` is nullable — a null `user_id` means a built-in /
global model (e.g. Stable Diffusion 1.5). Every signed-in user can
read the whole registry; users can only create, change or delete
their own rows, so global rows are managed from the Supabase
dashboard / service role only.

| Column | Type | Notes |
|---|---|---|
| id | text PK | app-generated |
| user_id | uuid | **nullable**; FK → `auth.users(id)`, cascade |
| name | text | |
| kind | text | `'image'`, `'video'`, `'llm'`, `'audio'`, `'upscale'`, `'other'` (check), default `'image'` |
| source | text | where the model comes from, default `''` |
| license | text | verified license, default `''` |
| config | jsonb | load/VRAM config, default `'{}'` |
| is_active | boolean | default true |
| created_at | timestamptz | default `now()` |
| updated_at | timestamptz | default `now()` |

**RLS:** select — any signed-in user (`auth.role is not null`).
Insert / update / delete — own rows only (`auth.uid() = user_id`);
inserts must carry the caller's own id, so no one can create a
global row through the API.

### workflows

Saved visual-node workflows (Roadmap Phase 10, React Flow).

| Column | Type | Notes |
|---|---|---|
| id | text PK | app-generated |
| user_id | uuid | FK → `auth.users(id)`, cascade |
| name | text | default `''` |
| definition | jsonb | the node graph, default `'{}'` |
| created_at | timestamptz | default `now()` |
| updated_at | timestamptz | default `now()` |

**RLS:** select / insert / update / delete — own rows only.
