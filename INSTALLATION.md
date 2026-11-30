# CreativeOS — Installation

How to set CreativeOS up from scratch: locally on Windows, and the cloud
services behind the live site.

**Live site:** https://creativeos-topaz.vercel.app/
**Repo:** https://github.com/rafe0001/creativeos

## 1. Prerequisites

| Tool | Version used | Notes |
|---|---|---|
| Node.js | 26.13.0 | Includes npm |
| npm | 11.20.0 | On Windows PowerShell use `npm.cmd` / `npx.cmd` — the plain `npm` / `npx` commands are blocked by the PowerShell execution policy (see TROUBLESHOOTING.md) |
| Git | 2.56.1 | Must be on the PATH — see TROUBLESHOOTING.md if `git` is "not recognized" |
| VS Code | any recent | Recommended editor |

Cloud accounts (all free tiers):

- **GitHub** — source hosting
- **Vercel** (Hobby plan) — hosting + auto-deploy from GitHub
- **Supabase** (free plan) — Auth + PostgreSQL database

## 2. Get the code

```powershell
cd C:\Users\Vincenzo\Desktop
git clone https://github.com/rafe0001/creativeos.git
cd creativeos
```

Already have a copy? Update it instead:

```powershell
cd C:\Users\Vincenzo\Desktop\creativeos
git pull
```

## 3. Install dependencies

```powershell
npm.cmd install
```

## 4. Configure Supabase

1. Create a project at https://supabase.com (region: Mumbai `ap-south-1`
   is what the live project uses).
2. In **SQL Editor**, run these files from the repo root, **in this
   order** (each is safe to re-run):
   1. `supabase-schema.sql` — profiles, projects, events
   2. `supabase-phase5.sql` — project sharing (project_members)
   3. `supabase-phase6.sql` — project task checklists (tasks)
   4. `supabase-roadmap-phase2.sql` — jobs, assets, models, workflows
3. In **Authentication → Sign In / Providers**, under "User Signups",
   turn **Confirm email OFF** if you want sign-ups to work instantly
   without a confirmation email.
4. In **Authentication → URL Configuration**, add the password-reset
   redirect URLs:
   - `https://creativeos-topaz.vercel.app/reset`
   - `http://localhost:3000/reset`
5. Copy `.env.example` to `.env.local` and fill in your project's values
   (Supabase dashboard → Project Settings → API Keys):

```
NEXT_PUBLIC_SUPABASE_URL=https://YOUR-PROJECT-REF.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=YOUR-PUBLISHABLE-KEY
```

`.env.local` is git-ignored — never commit it. If the env vars are
missing, the app still runs, using in-memory sample data instead of the
database.

## 5. Run it

```powershell
npm.cmd run dev        # development server at http://localhost:3000
npm.cmd run lint       # ESLint
npm.cmd run build      # production build check
npm.cmd run start      # serve the production build
```

## 6. Deploy (Vercel)

1. Import the GitHub repo at https://vercel.com (framework preset:
   Next.js, all defaults).
2. Add the two env vars from step 4 under **Settings → Environment
   Variables** for Production and Preview. Note: `NEXT_PUBLIC_` variables
   must be saved as type **Config**, not Secret — Vercel refuses them as
   secrets, which is expected.
3. Every push to `main` now auto-deploys.

## 7. Local AI worker (Roadmap Phase 3+, not yet installed)

ComfyUI, Ollama and the FastAPI worker will live on the owner's Windows
PC (RTX 4050 6 GB). Setup steps will be added here when Roadmap Phase 3
lands. See AI_MODELS.md for the model plan and ROADMAP.md for status.
