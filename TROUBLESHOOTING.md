# CreativeOS — Troubleshooting

Real problems hit while building CreativeOS, and their fixes. Windows
entries are from the owner's PC (Windows 11, PowerShell 5.1).

## Windows / PowerShell

### `npm` or `npx` fails with "running scripts is disabled"

PowerShell's execution policy blocks the `npm.ps1` / `npx.ps1` shims.
**Fix:** always use the `.cmd` versions — `npm.cmd install`,
`npx.cmd ...`. Do not change the execution policy.

### `git` is "not recognized as the name of a cmdlet"

Git may be installed but missing from the PATH (this happened here even
though the installer had run). **Fix:** add
`C:\Program Files\Git\cmd` to the User PATH environment variable, then
open a fresh PowerShell and check `git --version`.

### LF → CRLF warnings on commit/push

Harmless line-ending notices on Windows. Ignore them.

## Supabase

### SQL Editor adds a stray `)` and the script errors

The SQL Editor's auto-close bracket can append a stray `)` at the end of
a pasted script. **Fix:** before running, check the very end of the
pasted text and delete any character that is not part of the script.

### A query returns 0 rows for data that exists

Almost always Row Level Security: the request is signed out (no
`Authorization: Bearer <user token>` header), or the row belongs to a
different user. RLS hides rows silently instead of erroring — check the
signed-in user first.

### INSERT ... RETURNING fails on a brand-new project row

A select policy that depends on a helper reading other tables (like
`project_role()`) cannot see the row the same statement is inserting.
**Fix (already applied in `supabase-phase5.sql`):** keep a direct
`auth.uid() = user_id` branch in the projects policies alongside the
helper-based one.

### Sign-ups have no session / users must confirm email

Authentication → Sign In / Providers → "User Signups" → **Confirm email
OFF** gives instant sessions on sign-up. (The toggle lives there, not
inside the Email provider panel.)

### The live site suddenly asks everyone to log in / data is empty

The free Supabase project pauses after about a week of inactivity.
**Fix:** open the Supabase dashboard and click to restore the project;
data is kept.

### Password-reset link lands on an error page

The redirect URL must be allow-listed: Authentication → URL
Configuration must include `https://creativeos-topaz.vercel.app/reset`
(and `http://localhost:3000/reset` for local testing).

## Vercel

### Vercel refuses a `NEXT_PUBLIC_` env var as "Secret"

Expected. Save `NEXT_PUBLIC_SUPABASE_URL` and
`NEXT_PUBLIC_SUPABASE_ANON_KEY` as type **Config** — they are public by
design; the database's RLS is the protection (see SECURITY.md).

### Push to GitHub didn't deploy

Check the Vercel dashboard → Deployments. Auto-deploy is tied to the
`main` branch; a commit to any other branch creates a Preview only.

## App behaviour that looks like a bug (but isn't)

- **Signed-in users visiting /forgot get bounced to the dashboard.**
  By design — login, signup and forgot pages redirect away when a
  session exists. `/reset` is deliberately exempt, because the email
  recovery link lands there carrying a session.
- **The app loads with sample data and no login wall.** That is the
  fallback when the Supabase env vars are missing (e.g. a fresh clone
  without `.env.local`).
- **Progress changed after ticking a task.** By design — a project's
  progress is the % of its checklist done; 100% marks it Done, and
  un-ticking a task moves it back to In Progress.
