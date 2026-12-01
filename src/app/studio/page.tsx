"use client";
import * as React from "react";
import { WandSparkles, RefreshCw, ImagePlus, AlertTriangle, ExternalLink, Film, Image as ImageIcon } from "lucide-react";
import { useData, EXTERNAL_ENGINES } from "@/components/data-provider";
import { GenJob } from "@/lib/data";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";

const SIZES = [
  { id: "512x512", label: "Square — 512 × 512", width: 512, height: 512 },
  { id: "512x768", label: "Portrait — 512 × 768", width: 512, height: 768 },
  { id: "768x512", label: "Landscape — 768 × 512", width: 768, height: 512 },
] as const;

const WAN_SIZES = [
  { id: "832x480", label: "Landscape — 832 × 480", width: 832, height: 480 },
  { id: "480x832", label: "Portrait (Shorts) — 480 × 832", width: 480, height: 832 },
] as const;

// AI Hub: external engines are owner-only — the option is rendered
// only for the owner's own sign-in, and nobody invited to a project
// ever sees it. Fulfilment happens in that service's app (or with
// Muse in chat); the Studio queues the request and takes the file.
const OWNER_EMAIL = "raaza8244@gmail.com";
type ExternalEngine = (typeof EXTERNAL_ENGINES)[number];
const EXTERNAL_LABELS: Record<ExternalEngine, string> = {
  muse: "Muse — private (best stills, via chat)",
  gemini: "Gemini — private (Veo video, your Pro app)",
  chatgpt: "ChatGPT — private (Sora video, app)",
};
const EXTERNAL_STEPS: Record<ExternalEngine, string> = {
  muse: "Ask Muse in chat with this prompt, then attach the file Muse sends you.",
  gemini: "Generate it in your Gemini app (Veo), download the clip, then attach it here.",
  chatgpt: "Generate it in the ChatGPT app (Sora), download the clip, then attach it here.",
};

const STATUS_STYLE: Record<GenJob["status"], string> = {
  queued: "bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30",
  running: "bg-blue-500/15 text-blue-600 dark:text-blue-400 border-blue-500/30",
  succeeded: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30",
  failed: "bg-red-500/15 text-red-600 dark:text-red-400 border-red-500/30",
  cancelled: "bg-muted text-muted-foreground border-border",
};

function StatusChip({ status }: { status: GenJob["status"] }) {
  return <Badge variant="outline" className={STATUS_STYLE[status]}>{status}</Badge>;
}

export default function StudioPage() {
  const { jobs, assets, createImageJob, createVideoJob, refreshStudio, userEmail, attachJobResult, cancelJob } = useData();
  const [mode, setMode] = React.useState<"image" | "video">("image");
  const [engine, setEngine] = React.useState<"animatediff" | "wan" | ExternalEngine>("animatediff");
  const [imageEngine, setImageEngine] = React.useState<"local" | ExternalEngine>("local");
  const [attachingId, setAttachingId] = React.useState<string | null>(null);
  const [attachError, setAttachError] = React.useState<string | null>(null);
  const [frames, setFrames] = React.useState(16);
  const [wanFrames, setWanFrames] = React.useState(81);
  const [wanSizeId, setWanSizeId] = React.useState<(typeof WAN_SIZES)[number]["id"]>("832x480");
  const [upscale, setUpscale] = React.useState(true);
  const [prompt, setPrompt] = React.useState("");
  const [negative, setNegative] = React.useState("");
  const [sizeId, setSizeId] = React.useState<(typeof SIZES)[number]["id"]>("512x512");
  const [steps, setSteps] = React.useState(20);
  const [seed, setSeed] = React.useState("");
  const [enhance, setEnhance] = React.useState(true);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  // Live status: re-read jobs + assets every 4 seconds while the
  // page is open, so a job flips queued -> running -> succeeded
  // on its own as the local worker processes it.
  const refreshRef = React.useRef(refreshStudio);
  React.useEffect(() => { refreshRef.current = refreshStudio; }, [refreshStudio]);
  React.useEffect(() => {
    const t = setInterval(() => { void refreshRef.current(); }, 4000);
    return () => clearInterval(t);
  }, []);

  const media = assets.filter(a => a.kind === "image" || a.kind === "video");
  const hasQueued = jobs.some(j => j.status === "queued");
  const wanActive = mode === "video" && engine === "wan";
  const isOwner = (userEmail ?? "").toLowerCase() === OWNER_EMAIL;
  const isExternalJob = (j: GenJob) => (EXTERNAL_ENGINES as readonly string[]).includes(j.model);
  const activeExternal: ExternalEngine | null =
    mode === "video"
      ? (engine === "muse" || engine === "gemini" || engine === "chatgpt" ? engine : null)
      : (imageEngine !== "local" ? imageEngine : null);

  const pickEngine = (e: "animatediff" | "wan" | ExternalEngine) => {
    setEngine(e);
    if (e === "wan") setSteps(30);
    else if (e === "animatediff") setSteps(20);
  };

  const onAttach = async (job: GenJob, file: File | undefined) => {
    if (!file) return;
    setAttachError(null);
    setAttachingId(job.id);
    const err = await attachJobResult(job, file);
    setAttachingId(null);
    if (err) setAttachError(err);
  };

  const generate = async () => {
    setError(null);
    const size = wanActive
      ? WAN_SIZES.find(s => s.id === wanSizeId) ?? WAN_SIZES[0]
      : SIZES.find(s => s.id === sizeId) ?? SIZES[0];
    const seedNum = seed.trim() === "" ? undefined : Number(seed.trim());
    if (seedNum !== undefined && !Number.isFinite(seedNum)) { setError("Seed must be a number (or left blank)."); return; }
    setBusy(true);
    const base = {
      prompt, negative, width: size.width, height: size.height,
      steps, seed: seedNum, enhance,
    };
    const err = mode === "video"
      ? await createVideoJob({
          ...base,
          frames: wanActive ? wanFrames : frames,
          fps: wanActive ? 16 : 8,
          engine,
          upscale: wanActive ? upscale : undefined,
        })
      : await createImageJob({ ...base, engine: imageEngine !== "local" ? imageEngine : undefined });
    setBusy(false);
    if (err) setError(err);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold flex items-center gap-2"><WandSparkles className="h-5 w-5" /> AI Studio</h2>
          <p className="text-sm text-muted-foreground mt-1">Describe an image or a short video — your PC&apos;s GPU creates it. Free, local, unlimited.</p>
        </div>
        <Button variant="outline" size="sm" onClick={() => void refreshStudio()}><RefreshCw className="h-4 w-4 mr-2" /> Refresh</Button>
      </div>

      <div className="grid gap-6 lg:grid-cols-5">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Create</CardTitle>
            <CardDescription>Local engines run on your laptop&apos;s worker. AI Hub engines are your private request queue — generate in the app, attach the file, done.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-2" role="tablist" aria-label="What to create">
              <Button type="button" variant={mode === "image" ? "default" : "outline"} onClick={() => setMode("image")}>
                <ImageIcon className="h-4 w-4 mr-2" /> Image
              </Button>
              <Button type="button" variant={mode === "video" ? "default" : "outline"} onClick={() => setMode("video")}>
                <Film className="h-4 w-4 mr-2" /> Video
              </Button>
            </div>
            {mode === "image" && isOwner && (
              <div className="space-y-2">
                <Label htmlFor="imageEngine">Engine</Label>
                <select id="imageEngine" value={imageEngine} onChange={e => setImageEngine(e.target.value as "local" | ExternalEngine)}
                  className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm">
                  <option value="local">Local — SD 1.5 / DreamShaper (your GPU)</option>
                  {EXTERNAL_ENGINES.map(e => <option key={e} value={e}>{EXTERNAL_LABELS[e]}</option>)}
                </select>
              </div>
            )}
            <div className="space-y-2">
              <Label htmlFor="prompt">Prompt</Label>
              <Textarea id="prompt" rows={3} value={prompt} onChange={e => setPrompt(e.target.value)}
                placeholder={mode === "video"
                  ? "a red sports car driving through a neon city at night, rain reflections"
                  : "a lighthouse on a cliff at sunset, waves crashing, dramatic sky"} />
            </div>
            {mode === "video" && (
              <div className="space-y-2">
                <Label htmlFor="engine">Engine</Label>
                <select id="engine" value={engine} onChange={e => pickEngine(e.target.value as "animatediff" | "wan" | ExternalEngine)}
                  className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm">
                  <option value="animatediff">AnimateDiff — fast (SD 1.5, ~2 min)</option>
                  <option value="wan">Wan 2.1 — quality (real motion, slower)</option>
                  {isOwner && EXTERNAL_ENGINES.map(e => <option key={e} value={e}>{EXTERNAL_LABELS[e]}</option>)}
                </select>
              </div>
            )}
            {mode === "video" && (
              <div className="space-y-2">
                <Label htmlFor="frames">Clip length</Label>
                <select id="frames" value={wanActive ? wanFrames : frames}
                  onChange={e => { if (wanActive) setWanFrames(Number(e.target.value)); else setFrames(Number(e.target.value)); }}
                  className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm">
                  {engine === "wan" ? (
                    <>
                      <option value={33}>Short — 33 frames ≈ 2 seconds</option>
                      <option value={49}>Medium — 49 frames ≈ 3 seconds</option>
                      <option value={81}>Full — 81 frames ≈ 5 seconds</option>
                    </>
                  ) : (
                    <>
                      <option value={16}>Short — 16 frames ≈ 2 seconds</option>
                      <option value={24}>Longer — 24 frames ≈ 3 seconds</option>
                    </>
                  )}
                </select>
                <p className="text-xs text-muted-foreground">
                  {engine === "wan"
                    ? "Wan renders real motion at 16 fps. A 5-second clip can take 10+ minutes on your GPU — it keeps working in the queue."
                    : "Short clips are what a 6 GB GPU does well — longer videos get assembled from clips in later phases."}
                </p>
              </div>
            )}
            {wanActive && (
              <label className="flex items-start gap-3 rounded-lg border p-3 cursor-pointer">
                <input type="checkbox" checked={upscale} onChange={e => setUpscale(e.target.checked)} className="mt-0.5 accent-primary" />
                <span className="text-sm">
                  <span className="font-medium">HD upscale</span>
                  <span className="block text-muted-foreground">RealESRGAN ×2 after rendering — 832 × 480 becomes 1664 × 960. Adds a few minutes.</span>
                </span>
              </label>
            )}
            <div className="space-y-2">
              <Label htmlFor="negative">Negative prompt <span className="text-muted-foreground">(what to avoid)</span></Label>
              <Input id="negative" value={negative} onChange={e => setNegative(e.target.value)}
                placeholder="blurry, low quality, deformed, watermark" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label htmlFor="size">Size</Label>
                <select id="size" value={wanActive ? wanSizeId : sizeId}
                  onChange={e => {
                    if (wanActive) setWanSizeId(e.target.value as (typeof WAN_SIZES)[number]["id"]);
                    else setSizeId(e.target.value as (typeof SIZES)[number]["id"]);
                  }}
                  className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm">
                  {(wanActive ? WAN_SIZES : SIZES).map(s => <option key={s.id} value={s.id}>{s.label}</option>)}
                </select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="seed">Seed <span className="text-muted-foreground">(blank = random)</span></Label>
                <Input id="seed" value={seed} onChange={e => setSeed(e.target.value)} placeholder="42" inputMode="numeric" />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="steps">Steps: {steps} <span className="text-muted-foreground">(more = slower, finer)</span></Label>
              <input id="steps" type="range" min={10} max={40} step={1} value={steps}
                onChange={e => setSteps(Number(e.target.value))} className="w-full accent-primary" />
            </div>
            <label className="flex items-start gap-3 rounded-lg border p-3 cursor-pointer">
              <input type="checkbox" checked={enhance} onChange={e => setEnhance(e.target.checked)} className="mt-0.5 accent-primary" />
              <span className="text-sm">
                <span className="font-medium">Enhance prompt with AI</span>
                <span className="block text-muted-foreground">Your local Llama expands a rough idea into a detailed prompt before painting. Adds a few seconds.</span>
              </span>
            </label>
            {activeExternal && (
              <p className="text-xs text-muted-foreground rounded-lg bg-muted p-3">
                AI Hub request — only the prompt is used; size and steps don&apos;t apply. Queue it, then: {EXTERNAL_STEPS[activeExternal]}
              </p>
            )}
            {error && <p className="text-sm text-red-500 flex items-center gap-2"><AlertTriangle className="h-4 w-4" /> {error}</p>}
            <Button className="w-full" onClick={generate} disabled={busy || !prompt.trim()}>
              {mode === "video" ? <Film className="h-4 w-4 mr-2" /> : <ImagePlus className="h-4 w-4 mr-2" />}
              {busy ? "Queuing…" : activeExternal ? "Queue request" : mode === "video" ? "Generate video" : "Generate image"}
            </Button>
            {hasQueued && (
              <p className="text-xs text-muted-foreground rounded-lg bg-muted p-3">
                A job is waiting in the queue. It starts as soon as the worker is running on your PC —
                ComfyUI open plus <code>worker\venv\Scripts\python.exe worker\worker.py</code> (see ROADMAP_PHASE3_WINDOWS.md).
              </p>
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-3">
          <CardHeader>
            <CardTitle>Queue &amp; history</CardTitle>
            <CardDescription>Newest first. Status updates automatically every few seconds.</CardDescription>
          </CardHeader>
          <CardContent>
            {attachError && <p className="text-sm text-red-500 mb-3 flex items-center gap-2"><AlertTriangle className="h-4 w-4" /> {attachError}</p>}
            {jobs.length === 0 ? (
              <p className="text-sm text-muted-foreground">No generations yet — write a prompt and hit Generate.</p>
            ) : (
              <ul className="space-y-3">
                {jobs.map(j => (
                  <li key={j.id} className="flex items-start justify-between gap-3 rounded-lg border p-3">
                    <div className="min-w-0">
                      <p className="text-sm font-medium truncate">{j.prompt || "(no prompt)"}</p>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        {new Date(j.createdAt).toLocaleString()} • {j.type}
                        {isExternalJob(j) && <> • AI Hub: {j.model}</>}
                      </p>
                      {j.status === "failed" && j.error && (
                        <p className="text-xs text-red-500 mt-1 break-words">{j.error}</p>
                      )}
                      {isExternalJob(j) && j.status === "queued" && (
                        <div className="flex flex-wrap items-center gap-2 mt-2">
                          <label className="inline-flex items-center h-8 rounded-md bg-primary px-3 text-xs font-medium text-primary-foreground cursor-pointer hover:bg-primary/90">
                            {attachingId === j.id ? "Uploading…" : "Attach result file"}
                            <input type="file" accept={j.type === "video" ? "video/*" : "image/*"} className="hidden"
                              onChange={e => { void onAttach(j, e.target.files?.[0]); e.target.value = ""; }} />
                          </label>
                          <Button type="button" variant="ghost" size="sm" onClick={() => void cancelJob(j.id)}>Cancel</Button>
                          <span className="text-xs text-muted-foreground">{EXTERNAL_STEPS[j.model as ExternalEngine]}</span>
                        </div>
                      )}
                    </div>
                    <StatusChip status={j.status} />
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Gallery</CardTitle>
          <CardDescription>
            Your generated images and videos, stored in your cloud gallery — they display
            and play on any device, phone included.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {media.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nothing here yet — your finished generations will appear here.</p>
          ) : (
            <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-4">
              {media.map(a => (
                <figure key={a.id} className="space-y-2">
                  {a.kind === "video" ? (
                    <video src={a.url} controls preload="metadata" playsInline
                      className="aspect-square w-full rounded-lg border object-cover bg-muted" />
                  ) : (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img src={a.url} alt={a.prompt || a.name} loading="lazy"
                      className="aspect-square w-full rounded-lg border object-cover bg-muted" />
                  )}
                  <figcaption className="space-y-1">
                    <p className="text-xs text-muted-foreground line-clamp-2">{a.prompt || a.name}</p>
                    <a href={a.url} target="_blank" rel="noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline">
                      <ExternalLink className="h-3 w-3" /> Open / save
                    </a>
                  </figcaption>
                </figure>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
