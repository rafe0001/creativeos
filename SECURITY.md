# CreativeOS — Security

How CreativeOS protects user data, and the rules contributors must keep.

## The core idea

The browser holds only a **publishable (anon) key**, which is public by
design. It grants nothing by itself: every table has **Row Level
Security (RLS)** enabled, and PostgreSQL enforces per-user policies on
every query. A user can only ever receive rows the policies allow —
verified by API tests at every phase (anonymous requests return 0 rows;
other users' rows are invisible and unwritable).

## Access model

| Area | Rule |
|---|---|
| profiles, events | own row(s) only |
| projects | owner: full access. Shared members: `editor` can change, `viewer` read-only. Only the owner can share, unshare or delete |
| project_members | managed by the project owner; a member can remove themselves (leave) |
| tasks | read: any project role. Write: owner + editor |
| jobs, assets, workflows | own rows only |
| models | read: any signed-in user (shared registry). Write: only the row's owner. Global rows (`user_id` null) can only be created from the Supabase dashboard / service role — the API refuses to forge them |

Project roles are resolved by a `SECURITY DEFINER` helper,
`public.project_role(pid)`, which avoids policy recursion between the
projects and project_members tables.

## Keys and secrets

- `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`
  (publishable key) live in `.env.local` locally and in Vercel env vars.
  They are safe to expose in the browser **because RLS is the wall**.
- The **secret / service_role key bypasses RLS entirely.** It must never
  appear in the repo, in client code, or in chat. CreativeOS's app code
  does not use it anywhere.
- `.env.local` is git-ignored. Never commit it, and never paste real
  keys into issues, docs or commits.
- The Supabase database password is known only to the owner and is
  never needed by the app.

## Authentication

- Email + password via Supabase Auth; passwords are hashed by Supabase
  and never touch app code.
- Password reset uses Supabase's emailed recovery link with an
  allow-listed redirect (`/reset`); the page requires the recovery
  session before accepting a new password (minimum 6 characters, must
  match confirmation).
- Route protection is enforced in `src/proxy.ts`: signed-out visitors
  are redirected to `/login` for all app pages.
- Sign-up email confirmation is currently **OFF** (instant accounts) —
  a deliberate trade-off for a personal project. Turn it ON in Supabase
  before any public launch with strangers.

## Local worker (Roadmap Phases 3 + 12)

- The AI worker on the owner's PC connects **outbound only** (it polls
  Supabase for jobs). No ComfyUI, FastAPI or other local port is ever
  exposed to the internet.
- If remote access is ever needed, it goes through an authenticated
  tunnel (e.g. Cloudflare Tunnel) — never a raw port forward.

## Housekeeping

- Throwaway test accounts created during phase testing
  (`phase4.e2e.test@`, `phase5.*.test@`, `rp2.*.test@` in Supabase
  Authentication → Users) hold no real data and can be deleted anytime.
- Report a suspected leak by rotating keys in the Supabase dashboard
  (Project Settings → API Keys) and updating `.env.local` + Vercel.
