"use client";
import * as React from "react";
import { WandSparkles, RefreshCw, ImagePlus, AlertTriangle, ExternalLink, Film, Image as ImageIcon } from "lucide-react";
import { useData, EXTERNAL_ENGINES } from "@/components/data-provider";
import { GenJob } from "@/lib/data";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";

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
  const [engine, setEngine] = React.useState<ExternalEngine>("gemini");
  const [imageEngine, setImageEngine] = React.useState<ExternalEngine>("muse");
  const [attachingId, setAttachingId] = React.useState<string | null>(null);
  const [attachError, setAttachError] = React.useState<string | null>(null);
  const [prompt, setPrompt] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  // Live status: re-read jobs + assets every 4 seconds while the
  // page is open, so a job flips to succeeded on its own as soon
  // as its result file is attached.
  const refreshRef = React.useRef(refreshStudio);
  React.useEffect(() => { refreshRef.current = refreshStudio; }, [refreshStudio]);
  React.useEffect(() => {
    const t = setInterval(() => { void refreshRef.current(); }, 4000);
    return () => clearInterval(t);
  }, []);

  const media = assets.filter(a => a.kind === "image" || a.kind === "video");
  const hasQueued = jobs.some(j => j.status === "queued");
  const isOwner = (userEmail ?? "").toLowerCase() === OWNER_EMAIL;
  const isExternalJob = (j: GenJob) => (EXTERNAL_ENGINES as readonly string[]).includes(j.model);
  // Every engine is an AI Hub engine now — the local GPU engines
  // were removed from the owner's PC (1 Dec 2026), so the Studio
  // offers Hub engines only.
  const activeExternal: ExternalEngine = mode === "video" ? engine : imageEngine;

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
    setBusy(true);
    // Hub requests carry the prompt only; the size/steps fields
    // exist for the job record's shape and are ignored externally.
    const base = { prompt, negative: "", width: 512, height: 512, steps: 20, seed: undefined, enhance: false };
    const err = mode === "video"
      ? await createVideoJob({ ...base, frames: 16, fps: 8, engine })
      : await createImageJob({ ...base, engine: imageEngine });
    setBusy(false);
    if (err) setError(err);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold flex items-center gap-2"><WandSparkles className="h-5 w-5" /> AI Studio</h2>
          <p className="text-sm text-muted-foreground mt-1">Your private AI Hub — queue a request here, generate it with Muse, Gemini or ChatGPT, attach the file, done.</p>
        </div>
        <Button variant="outline" size="sm" onClick={() => void refreshStudio()}><RefreshCw className="h-4 w-4 mr-2" /> Refresh</Button>
      </div>

      <div className="grid gap-6 lg:grid-cols-5">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Create</CardTitle>
            <CardDescription>AI Hub engines only — the local GPU engines were removed from your PC. Queue a request, generate in the app, attach the file.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {!isOwner ? (
              <p className="text-sm text-muted-foreground rounded-lg bg-muted p-3">
                Generation is owner-only for now — the AI Hub runs on the owner&apos;s private
                AI subscriptions, and the local GPU engines were removed. Your gallery and
                history are below.
              </p>
            ) : (
            <>
            <div className="grid grid-cols-2 gap-2" role="tablist" aria-label="What to create">
              <Button type="button" variant={mode === "image" ? "default" : "outline"} onClick={() => setMode("image")}>
                <ImageIcon className="h-4 w-4 mr-2" /> Image
              </Button>
              <Button type="button" variant={mode === "video" ? "default" : "outline"} onClick={() => setMode("video")}>
                <Film className="h-4 w-4 mr-2" /> Video
              </Button>
            </div>
            {mode === "image" && (
              <div className="space-y-2">
                <Label htmlFor="imageEngine">Engine</Label>
                <select id="imageEngine" value={imageEngine} onChange={e => setImageEngine(e.target.value as ExternalEngine)}
                  className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm">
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
                <select id="engine" value={engine} onChange={e => setEngine(e.target.value as ExternalEngine)}
                  className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm">
                  {EXTERNAL_ENGINES.map(e => <option key={e} value={e}>{EXTERNAL_LABELS[e]}</option>)}
                </select>
              </div>
            )}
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
                A request is waiting in the queue. AI Hub jobs finish when you attach the
                result file on the job — see the steps under the engine name.
              </p>
            )}
            </>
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
                      {!isExternalJob(j) && j.status === "queued" && (
                        <div className="flex flex-wrap items-center gap-2 mt-2">
                          <Button type="button" variant="ghost" size="sm" onClick={() => void cancelJob(j.id)}>Cancel</Button>
                          <span className="text-xs text-muted-foreground">Local job — the local engines were removed from the PC, so this can&apos;t run anymore.</span>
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
