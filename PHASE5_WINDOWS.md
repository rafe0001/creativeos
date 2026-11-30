# CreativeOS — Phase 5 on Windows (Collaboration)

Phase 5 arrives through GitHub — no ZIP. From PowerShell:

```
cd $HOME\Desktop\creativeos
git pull
npm.cmd install
npm.cmd run dev
```

No new packages in this phase; install just confirms everything is
up to date.

## What's new

- **Share any project by email** — the share (⇗) button on your own
  projects invites a person as **Editor** (can change it) or
  **Viewer** (read-only). They see the project as soon as they log in
  or sign up with that exact email — you can invite someone who has
  no account yet.
- **Shared badges** — projects shared with you show "Shared · Editor"
  or "Shared · Viewer"; your own shared projects show "Shared · n".
- **Viewers can't change anything** — the slider and status are
  disabled for them, and the database rules enforce it too, not just
  the screen.
- **Leave** — a project shared with you has a leave (⇥) button instead
  of delete. Only the owner can delete or re-share a project.

## Database step (one-time)

Phase 5 needs `supabase-phase5.sql` run once in the Supabase SQL
Editor (it creates the `project_members` table and the sharing
security rules). Muse can run it for you in your Chrome — just open
the Supabase tab for the creativeos project.

## Test it

1. Log in on the live site, share one project to a second email as
   Viewer.
2. Open a private/incognito window, sign up with that second email.
3. The shared project is there, badged "Shared · Viewer", and the
   progress slider won't move.
4. Change the role to Editor from your main account — now it can.
