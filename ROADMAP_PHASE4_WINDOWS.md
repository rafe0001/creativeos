# Roadmap Phase 4 — AI Image Studio: your 5-minute live test

Phase 4 v1 is built and pushed: the website now has an **AI Studio**
page. You type a prompt in the browser, your laptop paints it.
This test proves the whole loop from the real website.

You need TWO PowerShell windows plus the browser. Nothing to
install — the worker change (prompt enhancement) arrives by
`git pull`.

---

## Step 1 — Update your copy

In a PowerShell window:

```
cd C:\Users\Vincenzo\Desktop\creativeos
git pull
```

You should see `src/app/studio/page.tsx` and `worker/worker.py`
in the list of updated files.

## Step 1b — Repair the two existing pictures (one time)

The first images (the robot and Dr Doom) were saved with
localhost addresses, which browsers refuse to load from the
https website — that's why the gallery showed empty boxes.
The worker now uploads every picture to cloud storage instead.
Fix the old two once, with ComfyUI running (Step 2) — order
doesn't matter, the command just needs ComfyUI up:

```
worker\venv\Scripts\python.exe worker\worker.py --backfill
```

It prints one `backfill: ... -> cloud storage` line per image
and exits by itself. Refresh the Studio page afterwards —
both pictures appear, on your phone too.

## Step 2 — Window 1: start ComfyUI

```
cd D:\ComfyUI-git
D:\ComfyUI-git\venv\Scripts\python.exe main.py
```

Wait for `To see the GUI go to: http://127.0.0.1:8188`.
Leave this window open.

## Step 3 — Window 2: start the worker (normal mode)

```
cd C:\Users\Vincenzo\Desktop\creativeos
worker\venv\Scripts\python.exe worker\worker.py
```

No `--test-job` this time — the website will send the jobs.
Expected lines: GPU detected → signed in as you → registry
synced → "watching the jobs queue". Leave it running.
(Ollama runs in the background already — it powers the
Enhance toggle.)

## Step 4 — Generate from the website

1. Open **https://creativeos-topaz.vercel.app/studio**
   (or tap **AI Studio** in the sidebar) and sign in if asked.
2. In **Prompt**, type something fun, e.g.:
   `a red sports car in Vice City at night, neon lights`
3. Leave **Enhance prompt with AI** ON.
4. Click **Generate image**.

## Step 5 — Watch it work

- The job appears under **Queue & history** as `queued`.
- Within seconds the worker window prints the job, then
  `prompt enhanced: ...`, then ComfyUI starts sampling
  (watch Window 1).
- The page updates by itself every few seconds:
  `queued` → `running` → `succeeded`.
- The picture appears in the **Gallery** at the bottom.
  Click **Open / save** for the full-size image.

Try a second one with Enhance **off** and a Portrait size to
feel the difference.

## Done when

- [ ] A job created from the website reached `succeeded`
- [ ] The image shows in the Gallery
- [ ] Worker log shows the enhanced prompt line (Enhance on)

## Troubleshooting

- **Job stays `queued`:** the worker (Step 3) or ComfyUI
  (Step 2) is not running. Start them; the job runs by itself.
- **Job `failed` with a long red error on its card:** read the
  first words — `ConnectionError ... port 8188` means ComfyUI
  was off; anything else, paste the line to vincenzo.
- **Gallery image box is empty/broken on your phone:**
  expected for now — images are served by ComfyUI on your PC,
  so they display in your laptop's browser. (Cloud storage for
  images is Roadmap Phase 12.)
- **Enhance didn't change anything:** if Ollama is not
  running, the worker quietly uses your original prompt —
  the job still succeeds. Start Ollama from the Start menu
  and try again to see the `prompt enhanced:` line.
