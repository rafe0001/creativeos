# CreativeOS — API Documentation

CreativeOS has **no custom backend server yet**. The Next.js app talks
directly to Supabase (Auth + PostgREST) from the browser, and Row Level
Security in PostgreSQL is what enforces every permission. The FastAPI
worker API arrives with Roadmap Phase 3 and will be documented here when
it exists.

## 1. App data API — the DataProvider context

All pages read and write data through one React context,
`src/components/data-provider.tsx`. This is the contract the UI is built
on; the provider keeps local state in sync with Supabase writes.

```ts
// Session
userEmail: string | null
signOut(): void
resetData(): void            // delete all of the signed-in user's data

// Projects (Project: id, title, description, status, progress, due, color)
projects: Project[]
addProject(p: Project): void
updateProject(id: string, patch: Partial<Project>): void
deleteProject(id: string): void        // owner only

// Sharing (roles: "editor" can change, "viewer" is read-only)
members: ProjectMember[]
shareProject(projectId, email, role): Promise<string | null>  // error text or null
unshareProject(projectId, email): void
setMemberRole(projectId, email, role): void
leaveProject(projectId): void          // a member removing themselves

// Task checklists — ticking tasks drives the project's progress %;
// 100% done sets the project status to Done
tasks: Task[]
addTask(projectId, title): void
toggleTask(taskId): void
deleteTask(taskId): void

// Calendar
events: CalEvent[]
addEvent(e: CalEvent): void
deleteEvent(id: string): void
```

Behaviour notes:

- Writes update the UI immediately, then persist to Supabase in the
  background; failures are logged to the console.
- If the Supabase env vars are missing, the provider falls back to
  in-memory sample data (no persistence, no auth wall).

## 2. Supabase REST (PostgREST)

Base URL: `NEXT_PUBLIC_SUPABASE_URL` + `/rest/v1/<table>`

Every request carries:

- `apikey: <publishable key>`
- `Authorization: Bearer <publishable key>` when signed out, or
  `Bearer <user access token>` when signed in.

Tables (columns and rules: see DATABASE_SCHEMA.md):

| Table | Access summary |
|---|---|
| profiles | own row only |
| projects | owner full access; shared members per role via `project_role()` |
| events | own rows only |
| project_members | owner manages; members can read and leave |
| tasks | any project role can read; owner + editor can write |
| jobs | own rows only (generation queue, Roadmap Phase 3+) |
| assets | own rows only |
| models | readable by any signed-in user; writable only by the row's owner; global rows (user_id null) are dashboard-managed |
| workflows | own rows only |

## 3. Supabase Auth

Base URL: `NEXT_PUBLIC_SUPABASE_URL` + `/auth/v1/...`

Flows used by the app:

- **Sign up** — `POST /auth/v1/signup` (email + password). With Confirm
  email OFF, the response includes a session immediately.
- **Sign in** — `POST /auth/v1/token?grant_type=password`
- **Sign out** — `POST /auth/v1/logout`
- **Password reset request** — `POST /auth/v1/recover` with
  `redirectTo = <origin>/reset`; the email link lands on `/reset`
  carrying a recovery session.
- **Set new password** — `updateUser({ password })` from the `/reset`
  page.

Session cookies for the Next.js app are managed server-side by
`@supabase/ssr` through `src/proxy.ts` (Next.js 16's renamed middleware),
which also redirects signed-out visitors to `/login`.

## 4. Worker API (planned — Roadmap Phase 3)

The local FastAPI worker will poll the `jobs` table for `queued` rows,
run them against ComfyUI/Ollama on the owner's PC, and write back
`status`, `output_url` / `error`, plus a row in `assets` for each output.
The worker connects **outbound only** — no local ports are exposed
publicly (see SECURITY.md). Endpoints and payloads will be documented
here when built.
