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

## Supabase setup (Phase 4)
1. Create a free project at supabase.com
2. Run `supabase-schema.sql` (repo root) in the Supabase SQL Editor
3. Copy `.env.example` to `.env.local` and fill in your Project URL + publishable key
4. Add the same two variables in Vercel → Project → Settings → Environment Variables
