# CreativeOS — Phase 6 on Windows (Pro features)

Phase 6 arrives through GitHub — no ZIP. From PowerShell:

```
cd $HOME\Desktop\creativeos
git pull
npm.cmd install
npm.cmd run dev
```

No new packages in this phase; install just confirms everything is
up to date.

## What's new

- **Task checklists inside projects** — the list icon on any project
  card opens its checklist: add tasks, tick them off, delete them.
  When a project has a checklist, its **progress follows the tasks**
  (2 of 4 done = 50%) and ticking the last one marks it Done.
  Sharing rules apply: editors can change tasks, viewers only see
  them.
- **Due-date awareness** — overdue projects get a red **Overdue**
  badge and red due text on the Projects page, and the Dashboard
  shows an overdue warning card at the top. Projects due within
  3 days say "due soon".
- **Password reset** — "Forgot password?" on the login page sends a
  reset email; the link opens a set-new-password page. Links expire
  in about an hour. (Supabase's free email sending is rate-limited —
  fine for personal use.)

## Database step (one-time)

Phase 6 needs `supabase-phase6.sql` run once in the Supabase SQL
Editor (it creates the `tasks` table with role-based rules), plus two
password-reset redirect URLs added under Authentication -> URL
Configuration. Muse can do both in your Chrome — just open the
Supabase tab.

## Test it

1. Open a project, add 2 tasks, tick 1 — progress shows 50%.
2. Log out, click "Forgot password?", request a link for your email,
   open it from your inbox and set a new password.
