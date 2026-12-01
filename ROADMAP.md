# CreativeOS — Master Roadmap

CreativeOS is being built into a complete, **free-AI** creative platform:
image generation, video generation, AI UGC, AI influencers, marketing
automation, AI agents and workflow automation — running on open-source
models on the owner's own PC, with **no paid AI APIs or subscriptions**.

**End goal:** a website with free AI that builds videos for the owner's
YouTube channel (Jason Wasted) — plus the image, UGC, influencer and
marketing studios around it.

**Live site:** https://creativeos-topaz.vercel.app/
**Repo:** https://github.com/rafe0001/creativeos

## Hardware target

| | |
|---|---|
| GPU | NVIDIA RTX 4050, **6 GB VRAM** |
| RAM | 16 GB |
| Storage | 512 GB SSD |
| OS | Windows 11 |
| Dev | VS Code, local development |

Rules that follow from this hardware:

- Optimise everything for **limited GPU memory**: quantized models,
  FP16 where supported, low-VRAM workflows, CPU offloading, and model
  unloading between jobs.
- Do **not** assume large AI video models can run efficiently here.
- Start from Stable Diffusion 1.5; SDXL is experimental only.
- Every model's license must be verified before it is used.

## Roadmap phases

### Phase 1 — Project Foundation ✅ Complete

Next.js + TypeScript + Tailwind CSS + shadcn/ui, dark-mode responsive
dashboard, sidebar navigation, reusable components, module navigation,
GitHub repository.

### Phase 2 — Authentication and Database ✅ Complete

Supabase Auth (register, login, logout, password recovery), user
profiles, PostgreSQL with Row Level Security and per-user permissions,
and the platform tables: **projects, jobs, assets, models, workflows**
(plus events, project sharing and project tasks — see the mapping
table below). Complete once `supabase-roadmap-phase2.sql` has been run
in the Supabase SQL editor.

### Phase 3 — Local AI Infrastructure ✅ Complete

ComfyUI install and configuration, Ollama integration, FastAPI
backend, RTX 4050 GPU detection, AI model registry, local worker,
generation queue, model loading/unloading, GPU memory monitoring,
generation status tracking.

- **Step 1 ✅ complete (30 Nov 2026):** ComfyUI (git install on
  `D:\ComfyUI-git`, Python 3.13 venv, PyTorch CUDA 13) + SD 1.5 —
  first image generated via the ComfyUI API in 14.42 s on the
  RTX 4050. Ollama 0.40.19 + `llama3.2:3b` (models on
  `D:\Ollama\models`) answered a test chat. Smart App Control
  stayed ON (the portable build is blocked by it; the git install
  is not).
- **Step 2 — built and queue-tested (30 Nov 2026):** `worker/`
  contains the local worker (Supabase sign-in, jobs-queue polling,
  ComfyUI execution, status/asset write-back, VRAM unload after
  each job, model-registry sync, nvidia-smi GPU detection) and a
  FastAPI backend (`/health`, `/gpu`, `/models/local`, `/chat`).
  Queue mechanics verified end-to-end against the live database
  with a test account (queue → claim → run → write-back), and the
  live happy-path run on the owner's PC completed 1 Dec 2026:
  the worker signed in as the owner, detected the RTX 4050,
  synced both local models into the registry (rows verified in
  Supabase), and generated the queued test job through ComfyUI.
  See `ROADMAP_PHASE3_WINDOWS.md`.

### Phase 4 — AI Image Studio ✅ Complete (v1)

Full scope: text-to-image, image-to-image, editing, prompt
enhancement, background removal, upscaling, variations,
resolution/aspect controls, generation history, asset management,
downloads. Starts with Stable Diffusion 1.5.

- **v1 (built 1 Dec 2026):** `/studio` page — prompt + negative
  prompt, size presets (512×512 / 512×768 / 768×512), steps slider,
  optional seed, **prompt enhancement toggle** (the worker asks
  Ollama to expand the prompt; any Ollama failure falls back to the
  original prompt). Generate inserts a `jobs` row; the page polls
  every 4 s so status flips queued → running → succeeded live;
  finished images appear in a gallery from the `assets` table with
  open/save links. DataProvider gained jobs/assets state,
  `createImageJob` and `refreshStudio`.
- Verified here: lint clean, production build passes (`/studio`
  route present); a Studio-shaped job inserted through the REST
  API was claimed by the worker, exercised the enhancement
  fallback, and its failure was written back correctly.
- Result images: the first PC test exposed a real bug — asset
  URLs pointed at ComfyUI's `/view` (localhost), which refuses
  cross-site loads from the https site (403), so the gallery
  showed empty boxes. Fixed the same night by pulling the
  storage core of Phase 12 forward: a public Supabase Storage
  bucket `assets` (owner-folder RLS), the worker uploads each
  finished PNG and stores the public URL, and a `--backfill`
  pass repairs the pre-fix assets. Upload path, public fetch
  and duplicate-safety all verified against the live bucket.
- Live test on the owner's PC PASSED 1 Dec 2026: a Studio job
  ("generate dr doom image") ran end-to-end from the website —
  enhanced prompt, generation, succeeded status — and after the
  storage fix + `--backfill`, the gallery renders the images
  from their public cloud URLs (independently re-fetched and
  verified). Later iterations: image-to-image, editing,
  background removal, upscaling, variations.

### Phase 5 — AI Video Studio ✅ Complete (v1, 1 Dec 2026)

Full scope: text-to-video where supported, image-to-video, AI
animation, model selection, resolution/duration controls,
low-VRAM generation, background jobs with progress, video
preview, FFmpeg processing and export, generation history.
Quantized, hardware-compatible models only.

- **v1 (built 1 Dec 2026):** AnimateDiff-Evolved + the SD 1.5
  motion module `mm_sd_v15_v2.ckpt` (1.82 GB) + VideoHelperSuite
  (frames → H.264 MP4). The worker handles `video` jobs
  (AnimateDiff workflow, batch = frames, VHS combine at 8 fps,
  MP4 uploaded to the cloud bucket as a `video` asset, motion
  modules registered in `models`); `--test-video` queues a
  sample clip. The Studio gained an Image/Video mode toggle,
  clip-length presets (16 ≈ 2 s, 24 ≈ 3 s) and a gallery that
  plays videos inline.
- Verified here: workflow graph shape-checked, lint + build
  pass, and a video job inserted via the REST API was claimed
  by the worker and its failure written back cleanly (engines
  are unreachable from the build machine by design).
- **PC live test PASSED 1 Dec 2026 (~04:03 IST):** both
  custom-node packs installed, the motion module downloaded,
  and the `--test-video` clip (red sports car, neon city)
  rendered on the RTX 4050, uploaded to cloud storage and
  played inline in the Studio gallery (2 s, 16 frames @ 8 fps).
  Debugging notes from that night, all fixed in the worker:
  this AnimateDiff-Evolved build has no `ADE_AnimateDiffLoader`
  — the workflow uses `ADE_AnimateDiffLoaderGen1` (the Gen2
  apply node's M_MODELS output needs the
  `ADE_UseEvolvedSampling` bridge before a plain KSampler);
  the motion-module list lives in the loader's `model_name`
  COMBO field; ComfyUI submit timeout raised to 180 s and
  history polling now tolerates slow replies mid-render.
- Later iterations: image-to-video, longer/context-windowed
  clips, FFmpeg export tools, a clip generated from the web
  Studio's own Generate button as the final end-user check.
- **Web end-user check PASSED 1 Dec 2026 (18:57 IST):** a clip
  generated from the Studio's own Generate button (worker in
  watch mode) succeeded and landed in the gallery.
- **Iteration 2 — Wan 2.1 engine (1 Dec 2026):** Wan 2.1 T2V
  1.3B FP16 + UMT5-XXL FP8 encoder + Wan VAE installed on the
  PC (~9.3 GB) and wired in as a second engine: the worker
  routes `engine: "wan"` jobs to a native-node Wan workflow
  (shift 8.0, cfg 6.0, uni_pc/simple, 30 steps) with an
  optional RealESRGAN x2 upscale stage; the Studio has an
  engine picker, Wan lengths (33/49/81 frames at 16 fps) and
  Landscape/Portrait (Shorts) sizes. `--test-wan` queues the
  sample job. Native 720p (14B) was evaluated and rejected
  for this GPU — the pipeline route (generate 480p ->
  interpolate -> upscale) is the sanctioned path to HD-class
  files. **PC live test PASSED 1 Dec 2026 (~20:26 IST):** the
  test clip rendered on the RTX 4050 with upscale on, uploaded
  to cloud storage and verified in the gallery — 5 s, the
  first full-length Wan clip. Still to add: the RIFE frame-
  interpolation stage (32/64 fps) — needs the
  ComfyUI-Frame-Interpolation add-on + a node probe, then a
  small worker/Studio patch. See ROADMAP_PHASE5_WAN_WINDOWS.md.
- **AI Hub (1 Dec 2026):** Muse / Gemini / ChatGPT added to
  the Studio as owner-only *request* engines — subscriptions
  work in their own apps, not inside websites, so a Hub job is
  queued in the Studio, generated where it lives (Muse chat,
  the Gemini app on the owner's Pro account, the ChatGPT app),
  and completed by attaching the file; the result lands in the
  gallery labelled by engine. The worker scans past Hub jobs
  and never claims them. See ROADMAP_AI_HUB_WINDOWS.md.
- **Team mode v1 (1 Dec 2026):** one task in the Studio's
  Team tab becomes three linked Hub stages — Muse hero
  image, Gemini (Veo) main clip, ChatGPT (Sora) alternate
  clip — grouped under a parent job that completes itself
  when the stages are attached. Each AI does the stage it
  is best at; assembly/voice/subtitles stages come later.
- **Local stack removed from the owner's PC (1 Dec 2026,
  owner's decision):** ComfyUI + all models, Ollama and the
  worker were uninstalled/deleted (verified: D: back to
  75.5 GB free). The worker code stays in this repo and the
  local engines can be reinstalled from the phase guides,
  but until then the Studio's local engines have nothing to
  run on — generation flows through the AI Hub. The RIFE
  iteration is shelved with the local stack.

### Phase 6 — AI UGC Creator ⬜ Not started

Product image + description in; AI ad script (Hindi, English,
Hinglish), AI presenter, text-to-speech, talking avatar, lip-sync,
subtitles, product demo scenes, vertical ad export out.

### Phase 7 — AI Influencer Studio ⬜ Not started

AI character creation, reference library, character consistency,
portraits, fashion photography, social content, talking characters,
influencer profiles, exports.

### Phase 8 — AI Marketing Studio ⬜ Not started

Product URL/image input, product info extraction, ad concepts and
scripts, product creatives, presenter + video + voiceover generation,
ad templates, campaign export.

### Phase 9 — AI Agent Assistant ⬜ Not started

Ollama-powered conversational assistant: prompt enhancement, model
recommendations, task and workflow planning, creative tool integration,
authorized tool execution with status and error handling. The
assistant must verify results before claiming success.

### Phase 10 — Visual Nodes Builder ⬜ Not started

React Flow drag-and-drop builder: text/image/video input nodes, AI
image and video generation nodes, voice and editing nodes, export
nodes, connections, validation, execution, save/reuse, history.

### Phase 11 — Audio and Photo Studio ⬜ Not started

Audio: TTS, speech-to-text, voice selection, processing, voiceovers,
sync. Photo: resize, crop, background removal, colour adjustment,
enhancement, format conversion.

### Phase 12 — Cloud Deployment ⬜ Not started

Vercel + Supabase in the cloud, connected to the local worker. The
local worker initiates **authenticated outbound connections only** —
ComfyUI and private backend ports are never exposed publicly. Cloud
job queue, asset storage, output sync, remote generation requests,
job status sync.

### Phase 13 — Testing and Optimization ⬜ Not started

Frontend, backend, auth, database-permission, image/video generation,
assistant, upload, worker-reliability, GPU-memory, performance,
security and error-recovery testing.

### Phase 14 — Advanced Features and Expansion ⬜ Not started

Multiple GPU workers, optional external GPU providers, creator
marketplace, team collaboration, advanced workflow templates, usage
analytics, optional subscriptions/billing, advanced automation,
community features, more model integrations.

## How the project's own phases map to this roadmap

CreativeOS was already at "Phase 6" in its own numbering when this
roadmap was adopted. Nothing was rebuilt — the finished work counts
toward the roadmap like this:

| Project phase (own numbering) | What it delivered | Counts toward |
|---|---|---|
| Phase 1 | Next.js dashboard, 5 routes, dark mode | Roadmap Phase 1 |
| Phase 2 | All 5 pages functional (projects, calendar, analytics, settings) | Roadmap Phase 1 |
| Phase 3 | GitHub backup + Vercel live deploy + auto-deploy | Roadmap Phase 1 |
| Phase 4 | Supabase accounts + cloud sync (profiles, projects, events, RLS) | Roadmap Phase 2 |
| Phase 5 | Collaboration — share projects by email, editor/viewer roles | Roadmap Phase 2 |
| Phase 6 | Pro features — project task checklists, due-date flags, forgot-password flow | Roadmap Phase 2 |
| Roadmap Phase 2 close-out | jobs / assets / models / workflows tables (`supabase-roadmap-phase2.sql`) + ROADMAP.md, ARCHITECTURE.md, DATABASE_SCHEMA.md | Roadmap Phase 2 |

## Development rules

1. Complete phases sequentially; never skip testing.
2. Do not rebuild working features; preserve existing functionality.
3. No fake AI outputs, and no placeholder features presented as complete.
4. Every button must do what it says.
5. Modular architecture; optimise for the RTX 4050 6 GB.
6. No required paid AI APIs; verify model licenses.
7. Secure API keys and user data.
8. Update this ROADMAP.md after every completed phase.
9. Never claim a phase is done without testing it.
