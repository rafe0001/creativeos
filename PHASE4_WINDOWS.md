# CreativeOS — Phase 4 on Windows (Accounts + Cloud Sync)

Phase 4 adds real user accounts and a cloud database (Supabase):
sign up / log in, projects + events + profile stored per-account in
the cloud, synced across devices. Data is protected by row-level
security — each account only ever sees its own rows.

## A. One-time Supabase setup (browser)
1. supabase.com -> sign in with GitHub -> New project "creativeos"
   (Free plan, Mumbai region if offered, save the database password).
2. Authentication -> Providers -> Email -> turn OFF "Confirm email" -> Save.
3. SQL Editor -> New query -> paste ALL of `supabase-schema.sql`
   (it's in this folder / the GitHub repo) -> Run. Expect "Success".
4. Project Settings -> API Keys: note the Project URL and the
   publishable key (sb_publishable_...). NEVER share the secret key.

## B. Update your PC copy (PowerShell, in Desktop\creativeos)
```powershell
cd $HOME\Desktop\creativeos
git pull
npm.cmd install
```
(git pull first — GitHub has the newer README commit, and this ZIP's
files replace the rest. If you use the ZIP instead of git: extract
creativeos-phase4.zip over Desktop as before, then still run
npm.cmd install — Phase 4 adds the Supabase packages.)

## C. Local keys file
Create `.env.local` in the project folder with your two values
(template: `.env.example`):
```
NEXT_PUBLIC_SUPABASE_URL=https://YOUR-PROJECT-REF.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=YOUR-PUBLISHABLE-KEY
```

## D. Test locally
```powershell
npm.cmd run lint
npm.cmd run build
npm.cmd run dev
```
Open http://localhost:3000 — it should redirect to /login.
Create an account on /signup, then check:
1. You land on the dashboard with the 4 sample projects (seeded
   into YOUR account in the cloud).
2. Add a project, refresh — still there.
3. Supabase dashboard -> Table Editor -> projects: your rows exist.

## E. Ship it (GitHub -> Vercel auto-deploy)
```powershell
git add .
git commit -m "CreativeOS Phase 4 - accounts and cloud sync"
git push
```
Then in Vercel (creativeos project -> Settings -> Environment
Variables) add BOTH variables from step C (Production), and
redeploy once (Deployments -> ... -> Redeploy) so the live site
picks up the keys. After that, pushes deploy automatically as usual.

## F. The real Phase 4 proof — sync test
1. On the live site, log in and add a project.
2. Open the live site on your phone, log in with the same account.
3. The project you added on the laptop is there. Phase 4 done.
