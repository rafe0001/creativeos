"""
CreativeOS local worker (Roadmap Phase 3, Step 2).

Runs on the owner's PC. It signs in to Supabase with the owner's own
CreativeOS account (so Row Level Security applies exactly as it does
in the web app), watches the `jobs` table for queued work, and runs
each job on the local AI engines:

  - image jobs  -> ComfyUI  (Stable Diffusion on the RTX 4050)
  - (video / audio / upscale jobs are left queued for later phases)

Results are written back to Supabase: the job's status and output URL,
plus one row in `assets` per generated file. The worker only makes
outbound connections; nothing on the PC is exposed to the internet.

Usage:
    python worker.py              # run the queue loop
    python worker.py --test-job   # queue one sample image job, then run

Configuration lives in worker/.env (see .env.example).
"""

import json
import os
import random
import subprocess
import sys
import time
import uuid
from datetime import datetime, timezone

import requests

HERE = os.path.dirname(os.path.abspath(__file__))

DEFAULTS = {
    "COMFYUI_URL": "http://127.0.0.1:8188",
    "OLLAMA_URL": "http://127.0.0.1:11434",
    "POLL_SECONDS": "5",
    "DEFAULT_CKPT": "v1-5-pruned-emaonly-fp16.safetensors",
}


# ---------------------------------------------------------------- config

def load_config():
    """Read worker/.env (simple KEY=VALUE lines) plus real env vars."""
    cfg = dict(DEFAULTS)
    env_path = os.path.join(HERE, ".env")
    if os.path.exists(env_path):
        with open(env_path, encoding="utf-8") as fh:
            for line in fh:
                line = line.strip()
                if not line or line.startswith("#") or "=" not in line:
                    continue
                key, value = line.split("=", 1)
                cfg[key.strip()] = value.strip()
    for key in list(cfg) + ["SUPABASE_URL", "SUPABASE_ANON_KEY",
                            "WORKER_EMAIL", "WORKER_PASSWORD"]:
        if os.environ.get(key):
            cfg[key] = os.environ[key]
    missing = [k for k in ("SUPABASE_URL", "SUPABASE_ANON_KEY",
                           "WORKER_EMAIL", "WORKER_PASSWORD") if not cfg.get(k)]
    if missing:
        raise SystemExit(
            "Missing config: " + ", ".join(missing) +
            " — copy worker/.env.example to worker/.env and fill it in."
        )
    return cfg


def now_iso():
    return datetime.now(timezone.utc).isoformat()


# ---------------------------------------------------------------- supabase

class Supabase:
    """Minimal Supabase Auth + REST client scoped to one signed-in user."""

    def __init__(self, cfg):
        self.url = cfg["SUPABASE_URL"].rstrip("/")
        self.key = cfg["SUPABASE_ANON_KEY"]
        self.email = cfg["WORKER_EMAIL"]
        self.password = cfg["WORKER_PASSWORD"]
        self.token = None
        self.user_id = None
        self.sign_in()

    def sign_in(self):
        resp = requests.post(
            f"{self.url}/auth/v1/token",
            params={"grant_type": "password"},
            headers={"apikey": self.key, "Content-Type": "application/json"},
            json={"email": self.email, "password": self.password},
            timeout=30,
        )
        if resp.status_code != 200:
            raise SystemExit(
                f"Sign-in failed ({resp.status_code}): {resp.text.strip()} — "
                "check WORKER_EMAIL / WORKER_PASSWORD in worker/.env"
            )
        data = resp.json()
        self.token = data["access_token"]
        self.user_id = data["user"]["id"]
        print(f"[worker] signed in as {self.email} (user {self.user_id})")

    def _headers(self, extra=None):
        headers = {
            "apikey": self.key,
            "Authorization": f"Bearer {self.token}",
            "Content-Type": "application/json",
        }
        if extra:
            headers.update(extra)
        return headers

    def request(self, method, path, **kwargs):
        """REST call with one automatic re-login on an expired token."""
        resp = requests.request(
            method, f"{self.url}/rest/v1/{path}",
            headers=self._headers(kwargs.pop("headers", None)),
            timeout=kwargs.pop("timeout", 30), **kwargs,
        )
        if resp.status_code == 401:
            self.sign_in()
            resp = requests.request(
                method, f"{self.url}/rest/v1/{path}",
                headers=self._headers(), timeout=30, **kwargs,
            )
        resp.raise_for_status()
        return resp.json() if resp.content else None

    def next_queued_job(self):
        rows = self.request(
            "GET", "jobs",
            params={"status": "eq.queued", "order": "created_at.asc", "limit": "1"},
        )
        return rows[0] if rows else None

    def update_job(self, job_id, **fields):
        fields["updated_at"] = now_iso()
        return self.request(
            "PATCH", "jobs", params={"id": f"eq.{job_id}"}, json=fields,
        )

    def insert(self, table, row):
        return self.request(
            "POST", table, json=row,
            headers={"Prefer": "return=representation"},
        )

    def upsert(self, table, row):
        return self.request(
            "POST", table, json=row,
            params={"on_conflict": "id"},
            headers={"Prefer": "resolution=merge-duplicates,return=representation"},
        )

    def get(self, table, params):
        return self.request("GET", table, params=params)

    def patch(self, table, row_id, **fields):
        fields["updated_at"] = now_iso()
        return self.request(
            "PATCH", table, params={"id": f"eq.{row_id}"}, json=fields,
        )

    def upload_public(self, object_path, data, content_type="image/png"):
        """Upload bytes to the public `assets` storage bucket and
        return the public URL. The first path segment is the
        caller's user id (enforced by the bucket's RLS policies).
        No x-upsert: the upsert flow needs a SELECT policy the
        bucket deliberately does not grant — object paths are
        unique per job, and an "already exists" reply is treated
        as success so re-runs stay harmless."""
        resp = requests.post(
            f"{self.url}/storage/v1/object/assets/{object_path}",
            headers={"apikey": self.key,
                     "Authorization": f"Bearer {self.token}",
                     "Content-Type": content_type},
            data=data, timeout=120,
        )
        if resp.status_code == 200:
            pass
        elif '"Duplicate"' in resp.text or '"statusCode":"409"' in resp.text:
            pass  # this exact object is already uploaded
        else:
            resp.raise_for_status()
        return f"{self.url}/storage/v1/object/public/assets/{object_path}"


# ---------------------------------------------------------------- gpu

def gpu_info():
    """RTX GPU name + VRAM via nvidia-smi; None when unavailable."""
    try:
        out = subprocess.run(
            ["nvidia-smi",
             "--query-gpu=name,memory.total,memory.used",
             "--format=csv,noheader,nounits"],
            capture_output=True, text=True, timeout=10,
        )
        if out.returncode != 0:
            return None
        name, total, used = [p.strip() for p in out.stdout.strip().split(",")]
        return {"name": name, "vram_total_mb": int(total), "vram_used_mb": int(used)}
    except Exception:
        return None


# ---------------------------------------------------------------- comfyui

def build_image_workflow(prompt, params, ckpt):
    """The same SD 1.5 graph proven in the Phase 3 Step 1 API test."""
    return {
        "3": {"class_type": "KSampler", "inputs": {
            "seed": int(params.get("seed", random.randint(1, 2**31 - 1))),
            "steps": int(params.get("steps", 20)),
            "cfg": float(params.get("cfg", 8.0)),
            "sampler_name": "euler", "scheduler": "normal", "denoise": 1.0,
            "model": ["4", 0], "positive": ["6", 0], "negative": ["7", 0],
            "latent_image": ["5", 0]}},
        "4": {"class_type": "CheckpointLoaderSimple", "inputs": {"ckpt_name": ckpt}},
        "5": {"class_type": "EmptyLatentImage", "inputs": {
            "width": int(params.get("width", 512)),
            "height": int(params.get("height", 512)), "batch_size": 1}},
        "6": {"class_type": "CLIPTextEncode", "inputs": {
            "text": prompt, "clip": ["4", 1]}},
        "7": {"class_type": "CLIPTextEncode", "inputs": {
            "text": params.get(
                "negative", "blurry, low quality, deformed, watermark"),
            "clip": ["4", 1]}},
        "8": {"class_type": "VAEDecode", "inputs": {
            "samples": ["3", 0], "vae": ["4", 2]}},
        "9": {"class_type": "SaveImage", "inputs": {
            "filename_prefix": params.get("filename_prefix", "CreativeOS"),
            "images": ["8", 0]}},
    }


MOTION_MODULE = "mm_sd_v15_v2.ckpt"


def build_video_workflow(prompt, params, ckpt):
    """AnimateDiff (Evolved) text-to-video: SD 1.5 + the v15 v2
    motion module generates a batch of frames; VideoHelperSuite
    combines them into an MP4. Short clips only — 6 GB VRAM."""
    frames = int(params.get("frames", 16))
    # Node names verified against the live object_info dump from the
    # user's PC (2026-12-01): this AnimateDiff-Evolved build has no
    # ADE_AnimateDiffLoader. Its Gen2 apply node outputs M_MODELS,
    # which a plain KSampler cannot consume (it needs the
    # ADE_UseEvolvedSampling bridge). ADE_AnimateDiffLoaderGen1 is
    # the all-in-one loader that takes MODEL + model_name +
    # beta_schedule and returns a plain MODEL — used here.
    return {
        "1": {"class_type": "CheckpointLoaderSimple",
              "inputs": {"ckpt_name": ckpt}},
        "2": {"class_type": "ADE_AnimateDiffLoaderGen1", "inputs": {
            "model": ["1", 0], "model_name": MOTION_MODULE,
            "beta_schedule": "sqrt_linear (AnimateDiff)"}},
        "3": {"class_type": "CLIPTextEncode", "inputs": {
            "text": prompt, "clip": ["1", 1]}},
        "4": {"class_type": "CLIPTextEncode", "inputs": {
            "text": params.get(
                "negative", "blurry, low quality, deformed, watermark"),
            "clip": ["1", 1]}},
        "5": {"class_type": "EmptyLatentImage", "inputs": {
            "width": int(params.get("width", 512)),
            "height": int(params.get("height", 512)),
            "batch_size": frames}},
        "6": {"class_type": "KSampler", "inputs": {
            "seed": int(params.get("seed", random.randint(1, 2**31 - 1))),
            "steps": int(params.get("steps", 25)),
            "cfg": float(params.get("cfg", 8.0)),
            "sampler_name": "euler", "scheduler": "normal", "denoise": 1.0,
            "model": ["2", 0], "positive": ["3", 0], "negative": ["4", 0],
            "latent_image": ["5", 0]}},
        "7": {"class_type": "VAEDecode", "inputs": {
            "samples": ["6", 0], "vae": ["1", 2]}},
        "8": {"class_type": "VHS_VideoCombine", "inputs": {
            "images": ["7", 0],
            "frame_rate": int(params.get("fps", 8)),
            "loop_count": 0,
            "filename_prefix": params.get("filename_prefix", "video"),
            "format": "video/h264-mp4", "pingpong": False,
            "save_output": True}},
    }


def run_video_job(cfg, job):
    """Send one video job to ComfyUI and wait for the combined file."""
    params = job.get("params") or {}
    ckpt = job.get("model") or cfg["DEFAULT_CKPT"]
    if not job.get("model"):
        # Polish pass: DreamShaper 8 draws far better frames than the
        # stock SD 1.5 checkpoint — prefer it for video when installed.
        for name in comfy_checkpoints(cfg):
            if "dreamshaper" in name.lower():
                ckpt = name
                break
    workflow = build_video_workflow(job.get("prompt", ""), params, ckpt)
    resp = requests.post(f"{cfg['COMFYUI_URL']}/prompt",
                         json={"prompt": workflow}, timeout=180)
    try:
        data = resp.json()
    except ValueError:
        data = {}
    if data.get("node_errors"):
        raise RuntimeError(f"ComfyUI rejected the workflow: {data['node_errors']}")
    resp.raise_for_status()
    prompt_id = data["prompt_id"]
    print(f"[worker] ComfyUI video job {prompt_id} started")

    deadline = time.time() + int(params.get("timeout", 900))
    while time.time() < deadline:
        time.sleep(3)
        try:
            hist = requests.get(f"{cfg['COMFYUI_URL']}/history/{prompt_id}",
                                timeout=30)
            hist.raise_for_status()
            entry = hist.json().get(prompt_id)
        except requests.RequestException:
            continue  # ComfyUI busy mid-render; keep waiting
        if not entry:
            continue
        status = entry.get("status", {})
        if status.get("status_str") == "error":
            raise RuntimeError(f"ComfyUI execution error: {status}")
        if status.get("completed"):
            return entry["outputs"]["8"]["gifs"][0]
    raise TimeoutError("ComfyUI did not finish within the job timeout")


def comfy_checkpoints(cfg):
    try:
        resp = requests.get(
            f"{cfg['COMFYUI_URL']}/object_info/CheckpointLoaderSimple", timeout=10)
        resp.raise_for_status()
        info = resp.json()["CheckpointLoaderSimple"]["input"]["required"]
        return info["ckpt_name"][0]
    except Exception:
        return []


def comfy_motion_modules(cfg):
    # AnimateDiff-Evolved has renamed its loader node across versions.
    # The Gen2 node verified on the user's PC (2026-12-01) is
    # ADE_LoadAnimateDiffModel with a COMBO field named "model_name";
    # older nodes used a "motion_module" field. Accept either shape.
    candidates = (("ADE_AnimateDiffLoaderGen1", "model_name"),
                  ("ADE_LoadAnimateDiffModel", "model_name"),
                  ("ADE_AnimateDiffLoader", "motion_module"),
                  ("ADE_AnimateDiffLoaderWithSettings", "motion_module"))
    for cls, field in candidates:
        try:
            resp = requests.get(
                f"{cfg['COMFYUI_URL']}/object_info/{cls}", timeout=20)
            resp.raise_for_status()
            node = resp.json().get(cls)
            if not node:
                continue
            inputs = node.get("input", {})
            for section in ("required", "optional"):
                fields = inputs.get(section, {})
                if field not in fields:
                    continue
                spec = fields[field]
                if isinstance(spec, list) and spec:
                    if spec[0] == "COMBO" and len(spec) > 1 \
                            and isinstance(spec[1], dict):
                        return spec[1].get("options", [])
                    return spec[0]
        except Exception:
            continue
    return []


def run_image_job(cfg, job):
    """Send one image job to ComfyUI and wait for its output file."""
    params = job.get("params") or {}
    ckpt = job.get("model") or cfg["DEFAULT_CKPT"]
    workflow = build_image_workflow(job.get("prompt", ""), params, ckpt)
    resp = requests.post(f"{cfg['COMFYUI_URL']}/prompt",
                         json={"prompt": workflow}, timeout=180)
    try:
        data = resp.json()
    except ValueError:
        data = {}
    if data.get("node_errors"):
        raise RuntimeError(f"ComfyUI rejected the workflow: {data['node_errors']}")
    resp.raise_for_status()
    prompt_id = data["prompt_id"]
    print(f"[worker] ComfyUI job {prompt_id} started")

    deadline = time.time() + int(params.get("timeout", 600))
    while time.time() < deadline:
        time.sleep(2)
        try:
            hist = requests.get(f"{cfg['COMFYUI_URL']}/history/{prompt_id}",
                                timeout=30)
            hist.raise_for_status()
            entry = hist.json().get(prompt_id)
        except requests.RequestException:
            continue  # ComfyUI busy mid-render; keep waiting
        if not entry:
            continue
        status = entry.get("status", {})
        if status.get("status_str") == "error":
            raise RuntimeError(f"ComfyUI execution error: {status}")
        if status.get("completed"):
            images = entry["outputs"]["9"]["images"]
            return images[0]  # {filename, subfolder, type}
    raise TimeoutError("ComfyUI did not finish within the job timeout")


def comfy_unload(cfg):
    """Free the GPU after a job so the next model starts clean (6 GB rule)."""
    try:
        requests.post(f"{cfg['COMFYUI_URL']}/free",
                      json={"unload_models": True, "free_memory": True},
                      timeout=15)
    except Exception:
        pass


def comfy_view_url(cfg, image):
    from urllib.parse import urlencode
    query = urlencode({"filename": image["filename"],
                       "subfolder": image.get("subfolder", ""),
                       "type": image.get("type", "output")})
    return f"{cfg['COMFYUI_URL']}/view?{query}"


# ---------------------------------------------------------------- ollama

def ollama_models(cfg):
    try:
        resp = requests.get(f"{cfg['OLLAMA_URL']}/api/tags", timeout=10)
        resp.raise_for_status()
        return [m["name"] for m in resp.json().get("models", [])]
    except Exception:
        return []


def ollama_generate(cfg, prompt, model="llama3.2:3b"):
    resp = requests.post(
        f"{cfg['OLLAMA_URL']}/api/generate",
        json={"model": model, "prompt": prompt, "stream": False},
        timeout=300,
    )
    resp.raise_for_status()
    return resp.json()["response"]


def enhance_prompt(cfg, prompt):
    """Ask the local LLM to expand a rough idea into a detailed
    text-to-image prompt. Any failure returns the original prompt —
    enhancement must never break a generation."""
    instruction = (
        "Rewrite this short image idea into ONE detailed text-to-image "
        "prompt for Stable Diffusion: subject, setting, lighting, style, "
        "composition, rich visual detail. Reply with ONLY the prompt "
        f"text, no explanation, no quotes.\n\nIdea: {prompt}"
    )
    try:
        text = ollama_generate(cfg, instruction)
        text = " ".join(text.strip().strip('"').split())[:600].strip()
        if len(text) < 10:
            raise ValueError("enhancer returned an unusable prompt")
        print(f"[worker] prompt enhanced: {text[:80]}...")
        return text
    except Exception as exc:
        print(f"[worker] prompt enhancement unavailable ({exc}) — "
              "using the original prompt")
        return prompt


# ---------------------------------------------------------------- registry

def sync_model_registry(cfg, sb):
    """Register the locally installed models in the Supabase `models` table."""
    prefix = f"local-{sb.user_id[:8]}"
    rows = []
    for name in comfy_checkpoints(cfg):
        rows.append({
            "id": f"{prefix}-img-{name}", "user_id": sb.user_id,
            "name": name, "kind": "image", "source": "ComfyUI (local)",
            "license": "see AI_MODELS.md", "config": {"engine": "comfyui"},
            "is_active": True, "updated_at": now_iso(),
        })
    for name in ollama_models(cfg):
        rows.append({
            "id": f"{prefix}-llm-{name}", "user_id": sb.user_id,
            "name": name, "kind": "llm", "source": "Ollama (local)",
            "license": "see AI_MODELS.md", "config": {"engine": "ollama"},
            "is_active": True, "updated_at": now_iso(),
        })
    for name in comfy_motion_modules(cfg):
        rows.append({
            "id": f"{prefix}-vid-{name}", "user_id": sb.user_id,
            "name": name, "kind": "video", "source": "AnimateDiff (local)",
            "license": "see AI_MODELS.md", "config": {"engine": "animatediff"},
            "is_active": True, "updated_at": now_iso(),
        })
    for row in rows:
        sb.upsert("models", row)
    print(f"[worker] model registry synced: {len(rows)} local model(s)")
    return rows


# ---------------------------------------------------------------- jobs

def process_job(cfg, sb, job):
    job_id = job["id"]
    print(f"[worker] job {job_id} ({job['type']}): {job.get('prompt', '')[:60]}")
    sb.update_job(job_id, status="running", error=None)
    gpu = gpu_info()
    if gpu:
        print(f"[worker] GPU {gpu['name']}: "
              f"{gpu['vram_used_mb']}/{gpu['vram_total_mb']} MB VRAM used")
    try:
        if job["type"] == "image":
            params = job.get("params") or {}
            original_prompt = job.get("prompt", "")
            if params.get("enhance"):
                job = dict(job)
                job["prompt"] = enhance_prompt(cfg, original_prompt)
            image = run_image_job(cfg, job)
            local_url = comfy_view_url(cfg, image)
            url = local_url
            try:
                # Serve the picture from cloud storage, not from
                # ComfyUI's /view: the website is on https and
                # ComfyUI refuses cross-site image loads (403), so
                # localhost URLs never render in the gallery.
                img_resp = requests.get(local_url, timeout=60)
                img_resp.raise_for_status()
                url = sb.upload_public(
                    f"{sb.user_id}/{job_id}-{image['filename']}",
                    img_resp.content)
                print("[worker] image uploaded to cloud storage")
            except Exception as exc:
                print(f"[worker] cloud upload failed ({exc}) — "
                      "falling back to the local ComfyUI URL")
            sb.insert("assets", {
                "id": f"asset-{uuid.uuid4().hex[:16]}",
                "user_id": sb.user_id,
                "project_id": job.get("project_id"),
                "job_id": job_id,
                "kind": "image",
                "name": image["filename"],
                "url": url,
                "metadata": {"engine": "comfyui",
                             "model": job.get("model") or cfg["DEFAULT_CKPT"],
                             "prompt": job.get("prompt", ""),
                             "original_prompt": original_prompt,
                             "local_url": local_url},
                "updated_at": now_iso(),
            })
            sb.update_job(job_id, status="succeeded", output_url=url)
            comfy_unload(cfg)
            print(f"[worker] job {job_id} succeeded -> {image['filename']}")
        elif job["type"] == "video":
            params = job.get("params") or {}
            original_prompt = job.get("prompt", "")
            if params.get("enhance"):
                job = dict(job)
                job["prompt"] = enhance_prompt(cfg, original_prompt)
            video = run_video_job(cfg, job)
            local_url = comfy_view_url(cfg, video)
            url = local_url
            try:
                vid_resp = requests.get(local_url, timeout=300)
                vid_resp.raise_for_status()
                url = sb.upload_public(
                    f"{sb.user_id}/{job_id}-{video['filename']}",
                    vid_resp.content, content_type="video/mp4")
                print("[worker] video uploaded to cloud storage")
            except Exception as exc:
                print(f"[worker] cloud upload failed ({exc}) — "
                      "falling back to the local ComfyUI URL")
            sb.insert("assets", {
                "id": f"asset-{uuid.uuid4().hex[:16]}",
                "user_id": sb.user_id,
                "project_id": job.get("project_id"),
                "job_id": job_id,
                "kind": "video",
                "name": video["filename"],
                "url": url,
                "metadata": {"engine": "animatediff",
                             "model": job.get("model") or cfg["DEFAULT_CKPT"],
                             "motion_module": MOTION_MODULE,
                             "prompt": job.get("prompt", ""),
                             "original_prompt": original_prompt,
                             "frames": int(params.get("frames", 16)),
                             "fps": int(params.get("fps", 8)),
                             "local_url": local_url},
                "updated_at": now_iso(),
            })
            sb.update_job(job_id, status="succeeded", output_url=url)
            comfy_unload(cfg)
            print(f"[worker] job {job_id} succeeded -> {video['filename']}")
        else:
            # Audio / upscale handlers arrive in later phases.
            # Put the job back so nothing is lost, and say so in the log.
            sb.update_job(job_id, status="queued")
            print(f"[worker] job type '{job['type']}' not handled yet — "
                  "left queued for a later phase")
            time.sleep(2)
    except Exception as exc:  # keep the loop alive on any single-job failure
        message = f"{type(exc).__name__}: {exc}"[:500]
        print(f"[worker] job {job_id} FAILED: {message}")
        try:
            sb.update_job(job_id, status="failed", error=message)
        except Exception:
            pass
        comfy_unload(cfg)


def backfill_assets(cfg, sb):
    """One-time repair: assets created before cloud storage still
    point at ComfyUI localhost URLs, which browsers refuse to load
    from the https website. Fetch each file from ComfyUI (a
    server-side request — no browser headers, so no 403), upload
    it to the bucket, and rewrite the asset + job URLs."""
    rows = sb.get("assets", {
        "url": "like.%127.0.0.1%", "select": "id,job_id,name,url",
        "order": "created_at.asc",
    }) or []
    if not rows:
        print("[worker] backfill: no local-URL assets found")
        return
    for row in rows:
        try:
            resp = requests.get(row["url"], timeout=60)
            resp.raise_for_status()
            public = sb.upload_public(
                f"{sb.user_id}/{row.get('job_id') or row['id']}-{row['name']}",
                resp.content)
            sb.patch("assets", row["id"], url=public)
            if row.get("job_id"):
                sb.update_job(row["job_id"], output_url=public)
            print(f"[worker] backfill: {row['name']} -> cloud storage")
        except Exception as exc:
            print(f"[worker] backfill FAILED for {row['name']}: {exc}")
    print(f"[worker] backfill done: {len(rows)} asset(s) processed")


def queue_test_video_job(sb):
    job_id = f"job-{uuid.uuid4().hex[:16]}"
    sb.insert("jobs", {
        "id": job_id, "user_id": sb.user_id, "project_id": None,
        "type": "video", "status": "queued", "model": "",
        "prompt": "a red sports car driving through a neon city street "
                  "at night, rain reflections, cinematic motion",
        "params": {"seed": 42, "steps": 20, "frames": 16, "fps": 8,
                   "filename_prefix": "CreativeOS_videotest"},
        "updated_at": now_iso(),
    })
    print(f"[worker] test video job queued: {job_id}")
    return job_id


def queue_test_job(sb):
    job_id = f"job-{uuid.uuid4().hex[:16]}"
    sb.insert("jobs", {
        "id": job_id, "user_id": sb.user_id, "project_id": None,
        "type": "image", "status": "queued", "model": "",
        "prompt": "a friendly robot drinking chai at a Delhi tea stall, "
                  "monsoon evening, cinematic light, detailed digital painting",
        "params": {"seed": 42, "steps": 20, "filename_prefix": "CreativeOS_test"},
        "updated_at": now_iso(),
    })
    print(f"[worker] test job queued: {job_id}")
    return job_id


def main():
    cfg = load_config()
    gpu = gpu_info()
    if gpu:
        print(f"[worker] GPU detected: {gpu['name']} "
              f"({gpu['vram_total_mb']} MB VRAM)")
    else:
        print("[worker] WARNING: nvidia-smi not found — GPU monitoring off")
    sb = Supabase(cfg)
    try:
        sync_model_registry(cfg, sb)
    except Exception as exc:
        print(f"[worker] registry sync skipped: {exc}")
    if "--backfill" in sys.argv:
        backfill_assets(cfg, sb)
        return
    if "--test-job" in sys.argv:
        queue_test_job(sb)
    if "--test-video" in sys.argv:
        queue_test_video_job(sb)
    poll = int(cfg["POLL_SECONDS"])
    print(f"[worker] watching the jobs queue every {poll}s — Ctrl+C to stop")
    while True:
        try:
            job = sb.next_queued_job()
            if job:
                process_job(cfg, sb, job)
            else:
                time.sleep(poll)
        except KeyboardInterrupt:
            print("\n[worker] stopped")
            return
        except Exception as exc:
            print(f"[worker] loop error: {exc} — retrying in {poll}s")
            time.sleep(poll)


if __name__ == "__main__":
    main()
