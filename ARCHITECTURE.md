# CreativeOS — Architecture

## Current architecture (live today)

CreativeOS today is a single Next.js web app backed by Supabase.
There is no separate backend server yet — Supabase (Auth + Postgres)
is the backend, and Row Level Security is what keeps each user's
data private.

```
Browser
  │
  ▼
Next.js 16 app  ────────────────  Vercel (hosting, auto-deploy from GitHub main)
  │  src/proxy.ts — session refresh + route guards on every request
  │  src/components/data-provider.tsx — all data flows through one provider
  ▼
Supabase
  ├─ Auth (email + password, instant signup, password recovery)
  ├─ Postgres (profiles, projects, events, project_members, tasks,
  │            jobs, assets, models, workflows — RLS on every table)
  └─ (Storage: not used yet — planned for generated assets)
```

### Frontend

- **Next.js 16.4.6** (App Router) + **React** + **TypeScript**
- **Tailwind CSS v4** + **shadcn/ui** components, Lucide icons
- Dark mode by default (`next-themes`), responsive layout, sidebar
  app shell (`src/components/app-shell.tsx`)
- Routes: `/` dashboard, `/projects`, `/calendar`, `/analytics`,
  `/settings`, plus `/login`, `/signup`, `/forgot`, `/reset`
- Next 16 note: middleware is renamed — session handling lives in
  **`src/proxy.ts`**, backed by `src/lib/supabase/proxy.ts` and
  `src/lib/supabase/client.ts` (`@supabase/ssr` + `@supabase/supabase-js`)

### Data layer — the DataProvider pattern

All pages read and write through one React context,
`src/components/data-provider.tsx`. It:

- loads the signed-in user's profile, projects and events from
  Supabase and keeps the same context API the pages were built
  against in the local-storage era, so pages barely changed when the
  app moved to the cloud;
- inserts seed rows on a new account's first load (detected via
  profile existence);
- exposes `userEmail`, `signOut()` and `resetData()` alongside the
  project/event data;
- degrades gracefully when the Supabase env vars are absent (the app
  still builds and renders).

### Security model

- Every table has **Row Level Security enabled**; policies key on
  `auth.uid() = user_id`, so a user can only ever see their own rows.
- Project sharing (Phase 5) widens project access through the
  `public.project_role()` SECURITY DEFINER helper — owner / editor /
  viewer — without policy recursion.
- Only the Supabase **publishable (anon) key** is used in the browser
  and in Vercel env vars. The secret key and database password are
  never in the repo, the app, or chat.
- Env vars: `NEXT_PUBLIC_SUPABASE_URL`,
  `NEXT_PUBLIC_SUPABASE_ANON_KEY` (in `.env.local` locally — gitignored —
  and in Vercel for production/preview).

### Deployment

- GitHub `rafe0001/creativeos` (public, `main`) → Vercel auto-deploys
  every push; production is https://creativeos-topaz.vercel.app/
- Supabase project: `creativeos`, region ap-south-1 (Mumbai), free tier

## Future architecture (Roadmap Phases 3 + 12)

The AI generation itself cannot run on Vercel — it runs on the
owner's Windows PC (RTX 4050 6 GB). The cloud app stays the control
panel; a local worker does the heavy lifting.

```
Cloud (Vercel + Supabase)                     Owner's PC (Windows 11)
┌──────────────────────────┐                  ┌────────────────────────────┐
│ CreativeOS web app       │                  │ Local worker (FastAPI)     │
│  - user clicks Generate  │                  │  - polls Supabase for jobs │
│  - writes a jobs row     │ ◄── outbound ─── │  - loads model in ComfyUI  │
│  - shows live status     │    HTTPS only    │  - generates, unloads model│
│ Supabase                 │                  │  - uploads result, updates │
│  - jobs queue + status   │                  │    the jobs row + assets   │
│  - assets (Storage)      │                  │ ComfyUI · Ollama · FFmpeg  │
└──────────────────────────┘                  │ SD 1.5 (SDXL experimental) │
                                              │ Whisper · Piper            │
                                              └────────────────────────────┘
```

Key principles:

- **Outbound-only connectivity.** The worker initiates authenticated
  outbound connections (polling / tunnel such as Cloudflare Tunnel).
  ComfyUI and private backend ports are **never** exposed publicly.
- **The jobs table is the queue.** A generation request is a `jobs`
  row (type, model, prompt, params); the worker claims it, updates
  `status` as it runs, and writes `output_url` or `error` when done.
  Outputs are registered in `assets`; installed models are registered
  in `models`; saved node graphs live in `workflows`.
- **Low-VRAM discipline.** Quantized models, FP16 where supported,
  CPU offloading, one model loaded at a time, unload after each job,
  GPU memory monitored by the worker.
- **No paid AI APIs.** Everything generates locally with open-source
  models whose licenses have been verified.
