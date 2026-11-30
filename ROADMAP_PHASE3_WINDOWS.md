# Roadmap Phase 3 — Windows Run Guide

Phase 3 gives CreativeOS its local AI engine room on this PC:

- **Step 1 ✅ done (30 Nov 2026):** ComfyUI (git install on `D:\ComfyUI-git`,
  SD 1.5) generated the first image in 14.42 s; Ollama pulled
  `llama3.2:3b` and answered a test chat. Smart App Control stayed ON.
- **Step 2 (this guide):** the local worker — it connects the website's
  job queue to ComfyUI and Ollama, so a job created on the website is
  executed by this PC's GPU.

Everything runs locally. The only password you type goes into a file on
this PC (`worker\.env`) — never into chat, never to GitHub (the file is
git-ignored).

---

## Step 0 — quick checks (1 minute)

In PowerShell:

```powershell
ollama list
dir D:\Ollama\models
```

`llama3.2:3b` should be listed, and the D: folder should hold the model
files (that's the proof the model lives on D:, not C:).

## Step 1 — get the new code

```powershell
cd C:\Users\Vincenzo\Desktop\creativeos
git pull
```

This brings in the `worker\` folder and this guide.

## Step 2 — install the worker's Python libraries (one time, ~40 MB)

```powershell
py -3.13 -m venv worker\venv
worker\venv\Scripts\python.exe -m pip install -r worker\requirements.txt
```

## Step 3 — fill in the worker's config (one time)

```powershell
Copy-Item worker\.env.example worker\.env
notepad worker\.env
```

In Notepad, replace the two placeholders:

- `SUPABASE_ANON_KEY` — open `.env.local` in this same folder and copy
  the value after `NEXT_PUBLIC_SUPABASE_ANON_KEY=` (it's the same key).
- `WORKER_PASSWORD` — your CreativeOS website password for
  `raaza8244@gmail.com`. The worker signs in as you, so it can only see
  and change your own jobs — same rule as the website.

Save and close Notepad.

## Step 4 — start the engines

ComfyUI (its own PowerShell window — leave it running):

```powershell
cd D:\ComfyUI-git
D:\ComfyUI-git\venv\Scripts\python.exe main.py
```

Ollama: just make sure its icon is in the system tray (it starts with
Windows). If not, open **Ollama** from the Start menu.

## Step 5 — the end-to-end test

In a new PowerShell window:

```powershell
cd C:\Users\Vincenzo\Desktop\creativeos
worker\venv\Scripts\python.exe worker\worker.py --test-job
```

What you should see, in order:

1. `GPU detected: NVIDIA GeForce RTX 4050 Laptop GPU (6140 MB VRAM)`
2. `signed in as raaza8244@gmail.com`
3. `model registry synced: 2 local model(s)` (SD 1.5 + llama3.2:3b)
4. `test job queued: job-...`
5. The job runs; ComfyUI's window shows the sampling steps.
6. `job job-... succeeded -> CreativeOS_test_00001_.png`

The picture lands in `D:\ComfyUI-git\output`, the job row in Supabase
flips to `succeeded`, and an `assets` row is filed — the same robot
prompt as the first test image, this time driven by the queue.

Leave the worker running and it will pick up any future queued job
within a few seconds. `Ctrl+C` stops it.

## Optional — the local API

```powershell
cd C:\Users\Vincenzo\Desktop\creativeos\worker
venv\Scripts\python.exe -m uvicorn api:app --host 127.0.0.1 --port 8799
```

Then open <http://127.0.0.1:8799/health> in the browser: it reports the
GPU, VRAM and whether ComfyUI and Ollama are reachable. `/gpu`,
`/models/local` and `POST /chat` are the other endpoints.

## Troubleshooting

- **`Missing config: ...`** — `worker\.env` doesn't exist or a value is
  still the placeholder. Redo Step 3.
- **Sign-in fails (401 / invalid credentials)** — the password in
  `worker\.env` doesn't match your CreativeOS login. Fix and rerun.
- **Job ends `failed` with a ConnectionError to port 8188** — ComfyUI
  isn't running. Start it (Step 4) and queue another test job.
- **`py -3.13` not found** — Python 3.13 was installed during the
  ComfyUI setup; open a fresh PowerShell window so PATH refreshes.
- Anything else: paste the worker window's last lines into Muse chat.
