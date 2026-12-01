# CreativeOS — AI Models

The model plan for CreativeOS. Everything runs **locally and free** on
the owner's PC — no paid AI APIs, no subscriptions.

**Hardware budget:** NVIDIA RTX 4050, **6 GB VRAM**, 16 GB RAM,
512 GB SSD, Windows 11. Every choice below is made for that budget:
small or quantized models, FP16 where supported, CPU offloading, and
unloading one model before loading the next.

**Status:** no models are installed yet. The `models` database table
(the registry every studio will read) is live since Roadmap Phase 2;
installations start in Roadmap Phase 3. Licenses must be re-verified at
download time — this file records what to check, not a legal guarantee.

## Registry

Installed/available models are registered as rows in the `models` table:

- `user_id` **null** = a global/built-in model, managed from the
  Supabase dashboard
- `user_id` set = a user's own registered model
- `kind`: image / video / llm / audio / upscale / other
- `license` records the model's license so nothing unusable ships

## Planned models, by studio

### Images (Roadmap Phase 4 — start here)

| Model | Use | VRAM notes | License to verify |
|---|---|---|---|
| Stable Diffusion 1.5 | text-to-image, img2img | ~4 GB at 512×512 FP16 — the safe default on 6 GB | CreativeML Open RAIL-M |
| SDXL (quantized / low-VRAM workflow) | higher-quality images | experimental on 6 GB; needs offloading, expect slow | Stability AI Community License |
| Real-ESRGAN (ncnn / small weights) | upscaling | light | BSD-3 (code); check weights |

### Video (Roadmap Phase 5 — experimental)

| Model | Use | VRAM notes | License to verify |
|---|---|---|---|
| AnimateDiff (with SD 1.5) | image-to-video / animation | the realistic route on 6 GB at short lengths + low resolution | Open RAIL-M (base) + repo license |
| SVD (img2vid, quantized) | image-to-video | heavy for 6 GB; try only with offloading | Stability AI license (research/non-commercial terms — verify before any commercial use) |
| Wan 2.1 T2V 1.3B (FP16) + UMT5-XXL FP8 encoder + Wan VAE | text-to-video, 480p / 16 fps | installed 2026-12-01 (Phase 5 iteration 2); runs on 6 GB via ComfyUI dynamic VRAM/offloading | Apache-2.0 |
| Real-ESRGAN x2plus | frame upscaling in the video pipeline (480p -> ~1080p class) | light, per-frame | BSD-3 |
| RIFE (via ComfyUI-Frame-Interpolation) | frame interpolation 16 -> 32/64 fps | light | MIT (code); check model weights |

Large text-to-video models are **out of scope** for this hardware; the
roadmap says so explicitly. The 14B Wan models stay out of scope for
the same reason; the 1.3B + interpolate + upscale pipeline is the
sanctioned route to HD-class files on this PC.

### Language (Roadmap Phases 3 + 9)

| Model | Use | Notes | License to verify |
|---|---|---|---|
| Ollama + a small instruct LLM (3–8B, Q4 quantized) | agent assistant, prompt enhancement, scripts (Hindi / English / Hinglish) | Q4 7–8B fits in 6 GB; 3B is faster | per-model (e.g. Llama / Qwen terms) |

### Audio (Roadmap Phases 6 + 11)

| Model | Use | Notes | License to verify |
|---|---|---|---|
| Whisper (small / base, quantized) | speech-to-text, subtitles | runs fine on 6 GB or CPU | MIT |
| Piper | text-to-speech voiceovers | CPU-friendly, many voices | MIT (code); check individual voices |

## Rules

1. **Free and legally usable only** — verify the license of every model
   *and its weights* before downloading; record it in the registry.
2. **One model at a time** — the worker unloads before loading another.
3. **Quantized first** — prefer Q4/FP16 builds sized for 6 GB.
4. **No fake outputs** — a studio shows real generations or an honest
   error, never placeholders presented as results.
