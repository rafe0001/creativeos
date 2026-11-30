# CreativeOS

A personal creative workspace — projects, calendar, and analytics in one responsive, dark-mode dashboard.

Built by **Rafe Ajaz**.

**Live demo:** https://creativeos-topaz.vercel.app

## Features
- **Dashboard** — live stats from your real projects and events
- **Projects** — add, search, filter, set status, drag progress, delete (saved on-device)
- **Calendar** — month view with event / due-date markers, add & delete events
- **Analytics** — live totals, average progress, projects by status
- **Settings** — display name, workspace name, Dark / Light / System theme (saved)
- Dark mode by default, fully responsive with a mobile menu

## Tech Stack
- Next.js 16 (App Router, Turbopack) + TypeScript
- Tailwind CSS v4
- shadcn/ui + lucide-react + next-themes
- Accounts & data (Phase 4): Supabase (Postgres + Auth) with row-level security — data syncs across devices
- Collaboration (Phase 5): share any project by email with editor or viewer roles — invitees see it the moment they log in with that email; security rules enforce who can view, edit, share or delete
- Pro features (Phase 6): task checklists inside projects (progress follows the checklist), overdue / due-soon flags on Projects and Dashboard, and a full forgot-password reset flow

## Run locally
```bash
npm install
npm run dev
# open http://localhost:3000
```
Production check:
```bash
npm run lint
npm run build
npm run start
```

## Build history
- **Phase 1** — foundation: Next.js + TypeScript + Tailwind + shadcn/ui, dark dashboard, functional navigation (5 routes)
- **Phase 2** — all pages functional with on-device saved data
- **Phase 3** — GitHub backup + live deploy (Vercel)
- **Phase 4** — user accounts (email + password), cloud database, cross-device sync
- **Phase 5** — project sharing & collaboration (email invites, editor/viewer roles)
- **Phase 6** — task checklists, due-date awareness, password reset

## Supabase setup (Phases 4–5)
1. Create a free project at supabase.com
2. Run `supabase-schema.sql`, then `supabase-phase5.sql`, then `supabase-phase6.sql` (all at the repo root) in the Supabase SQL Editor. For password reset, also add `<your-site-url>/reset` under Authentication -> URL Configuration -> Redirect URLs
3. Copy `.env.example` to `.env.local` and fill in your Project URL + publishable key
4. Add the same two variables in Vercel → Project → Settings → Environment Variables
