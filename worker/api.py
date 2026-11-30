"""
CreativeOS local API (Roadmap Phase 3, Step 2).

A small FastAPI backend that runs on the owner's PC next to the
worker. It exposes the local AI engines to anything on this machine
(the future studios, debugging tools) without exposing them to the
internet — it binds to 127.0.0.1 only.

Run:
    uvicorn api:app --host 127.0.0.1 --port 8799

Endpoints:
    GET  /health        worker + engine reachability
    GET  /gpu           RTX GPU name and VRAM usage (nvidia-smi)
    GET  /models/local  models actually installed on this PC
    POST /chat          text generation via Ollama  {"prompt": "..."}
"""

from fastapi import FastAPI
from pydantic import BaseModel

import worker as core

cfg = core.load_config()
app = FastAPI(title="CreativeOS Local API", version="1.0.0")


@app.get("/health")
def health():
    return {
        "ok": True,
        "comfyui": bool(core.comfy_checkpoints(cfg)),
        "ollama": bool(core.ollama_models(cfg)),
        "gpu": core.gpu_info(),
    }


@app.get("/gpu")
def gpu():
    return core.gpu_info() or {"error": "nvidia-smi not available"}


@app.get("/models/local")
def models_local():
    return {
        "image": core.comfy_checkpoints(cfg),
        "llm": core.ollama_models(cfg),
    }


class ChatRequest(BaseModel):
    prompt: str
    model: str = "llama3.2:3b"


@app.post("/chat")
def chat(req: ChatRequest):
    text = core.ollama_generate(cfg, req.prompt, req.model)
    return {"model": req.model, "response": text}
