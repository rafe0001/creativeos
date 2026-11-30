# CreativeOS Local Worker

The bridge between the CreativeOS website and the AI engines running
on the owner's PC (Roadmap Phase 3, Step 2).

```
Website (Vercel) ──► Supabase jobs table ──► worker.py (this PC)
                                                  │
                          ┌───────────────────────┼──────────────────┐
                          ▼                       ▼                  ▼
                      ComfyUI :8188          Ollama :11434     nvidia-smi
                      (images, SD 1.5)       (text, Llama 3.2) (GPU/VRAM)
```

## Pieces

| File | What it does |
|---|---|
| `worker.py` | Queue worker: signs in to Supabase as the owner, polls `jobs` for `queued` rows, runs image jobs on ComfyUI, writes status / `output_url` back, files outputs in `assets`, unloads the model from VRAM after each job, and syncs the local model registry into the `models` table at startup. |
| `api.py` | FastAPI backend on `127.0.0.1:8799`: `/health`, `/gpu`, `/models/local`, `/chat` (Ollama). Localhost only — never exposed to the internet. |
| `.env` | Your config (Supabase URL + publishable key + your CreativeOS login). Git-ignored; never share it. Start from `.env.example`. |
| `requirements.txt` | `requests`, `fastapi`, `uvicorn` — that's all. |

## How a job flows

1. A row appears in `jobs` with `status = 'queued'` (today: via
   `worker.py --test-job` or the Supabase dashboard; from Roadmap
   Phase 4: via the Image Studio in the web app).
2. The worker claims it (`status = 'running'`), builds the SD 1.5
   workflow from the job's `prompt` + `params`, and sends it to
   ComfyUI's `/prompt` API — the same door used for the first
   test image in Step 1.
3. On completion the worker records an `assets` row, sets the job to
   `succeeded` with the image's local view URL, and asks ComfyUI to
   unload the model so the 6 GB of VRAM starts clean next time.
4. Any failure lands in the job's `error` column with `status =
   'failed'`; the worker keeps running.

Video, audio and upscale jobs are deliberately left `queued` — their
engines arrive in Roadmap Phases 5, 6 and 11.

## Security notes

- The worker signs in as a normal user; Supabase Row Level Security
  limits it to that user's own rows. No service-role key is used.
- All connections are outbound from the PC. ComfyUI, Ollama and this
  API listen on localhost only.
- The account password lives only in `worker/.env` on this PC.

See `../ROADMAP_PHASE3_WINDOWS.md` for the step-by-step Windows run
guide and `../SECURITY.md` for the platform-wide rules.
