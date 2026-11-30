# Roadmap Phase 5 — AI Video Studio: install + live test

Phase 5 v1 is built and pushed: the worker can make short video
clips (AnimateDiff) and the Studio has a Video mode. Your PC
needs two ComfyUI add-ons and one model file first. Everything
goes on D:, everything is free.

ComfyUI and the worker should be CLOSED for the install steps
(Ctrl+C / close their windows), then started fresh.

---

## Step 1 — Update your copy

```
cd C:\Users\Vincenzo\Desktop\creativeos
git pull
```

## Step 2 — Install the two add-ons

```
git clone https://github.com/Kosinkadink/ComfyUI-AnimateDiff-Evolved.git D:\ComfyUI-git\custom_nodes\ComfyUI-AnimateDiff-Evolved
git clone https://github.com/Kosinkadink/ComfyUI-VideoHelperSuite.git D:\ComfyUI-git\custom_nodes\ComfyUI-VideoHelperSuite
D:\ComfyUI-git\venv\Scripts\python.exe -m pip install -r D:\ComfyUI-git\custom_nodes\ComfyUI-VideoHelperSuite\requirements.txt
```

The last line installs the video tools (including the FFmpeg
that packs frames into an MP4). Wait for "Successfully installed".

## Step 3 — Download the motion model (1.82 GB)

```
mkdir D:\ComfyUI-git\models\animatediff_models
curl.exe -L -o D:\ComfyUI-git\models\animatediff_models\mm_sd_v15_v2.ckpt https://huggingface.co/guoyww/animatediff/resolve/main/mm_sd_v15_v2.ckpt
```

This is the "motion brain" that makes still frames move.
At the end, check the size is about 1.82 GB:

```
dir D:\ComfyUI-git\models\animatediff_models
```

## Step 4 — Restart ComfyUI

Close the old ComfyUI window if one is open, then:

```
cd D:\ComfyUI-git
D:\ComfyUI-git\venv\Scripts\python.exe main.py
```

In the startup text, look for the import lines of the two new
add-ons. If you see **IMPORT FAILED** next to either name,
stop and paste that section to vincenzo.

## Step 5 — The engine test (worker window)

```
cd C:\Users\Vincenzo\Desktop\creativeos
worker\venv\Scripts\python.exe worker\worker.py --test-video
```

Expected: registry sync now shows **3** local models (the new
motion module registered itself), a test video job is queued,
ComfyUI samples 16 frames (slower than a photo — a few
minutes is normal), VideoHelperSuite packs the MP4, and the
worker prints:

```
[worker] video uploaded to cloud storage
[worker] job job-... succeeded -> CreativeOS_videotest_00001_.mp4
```

Leave the worker running after this (Ctrl+C only when you
want everything stopped).

## Step 6 — The website test

1. Open **creativeos-topaz.vercel.app/studio** (refresh if open).
2. In the Create card, tap the **Video** button.
3. Prompt: `a lighthouse beam sweeping over night waves`
4. Length: Short (16 frames). Enhance ON if you like.
5. **Generate video** → watch Queue & history: queued →
   running → succeeded, then press play in the Gallery.

## Done when

- [ ] `--test-video` job succeeded with an .mp4 name
- [ ] A video created from the website plays in the Gallery

## Troubleshooting

- **`node_errors` mentioning ADE_ or VHS_:** an add-on didn't
  load — ComfyUI must be restarted AFTER the git clones
  (Step 4), and the worker only after that.
- **Error about ffmpeg:** paste the exact line to vincenzo —
  there is a fallback (animated WebP) and a separate FFmpeg
  install if Smart App Control blocks the bundled one.
- **Out of memory / CUDA error:** stay at 512×512 and 16
  frames; close other GPU apps (games, ComfyUI browser
  previews are fine).
- **Video job sits at running for ages:** 16 frames at 20
  steps takes minutes, not seconds — check the ComfyUI
  window's progress bar before worrying.
