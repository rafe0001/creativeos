# Roadmap Phase 5, iteration 2 — Wan 2.1 engine (Windows guide)

Goal: a second, higher-quality video engine in the Studio.
Wan 2.1 (Alibaba, Apache-2.0) generates real motion at 480p / 16 fps;
a finishing pipeline then smooths and upscales the clip:

    Wan 2.1 T2V 1.3B (480p, 16 fps)
      -> RIFE frame interpolation (x2 = 32 fps, x4 = 64 fps)
      -> RealESRGAN x2 upscale (832x480 -> 1664x960, ~1080p class)
      -> MP4 in the Studio gallery, same as every other clip

Native 720p generation (the Wan 14B models) is NOT used: on this
PC (RTX 4050 Laptop, 6 GB VRAM, 16 GB RAM) one 5 s clip would take
close to an hour and risks running out of memory. The pipeline
above reaches 720p/1080p-class files in roughly 5-8 minutes a clip.

## Model files (download once, ~10 GB, all to D:)

| File | Folder | Size |
| --- | --- | --- |
| umt5_xxl_fp8_e4m3fn_scaled.safetensors | D:\ComfyUI-git\models\text_encoders | ~6.7 GB |
| wan2.1_t2v_1.3B_fp16.safetensors | D:\ComfyUI-git\models\diffusion_models | ~2.8 GB |
| wan_2.1_vae.safetensors | D:\ComfyUI-git\models\vae | ~0.25 GB |
| RealESRGAN_x2plus.pth | D:\ComfyUI-git\models\upscale_models | ~64 MB |

Source: the official Comfy-Org/Wan_2.1_ComfyUI_repackaged repo on
Hugging Face (split_files layout) + the official Real-ESRGAN
GitHub release v0.2.1. Exact curl commands are in the chat session
that set this up (2026-12-01).

## Frame interpolation add-on (install once)

    cd D:\ComfyUI-git\custom_nodes
    git clone https://github.com/Fannovel16/ComfyUI-Frame-Interpolation

Then restart ComfyUI. The RIFE model files download automatically
the first time an interpolation job runs. After the restart, the
work
...[truncated 1869 chars]