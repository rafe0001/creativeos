"use client";
import * as React from "react";
import { Project, CalEvent, ProjectMember, Task, GenJob, GenAsset, uid, SEED_PROJECTS, SEED_EVENTS, SEED_TASKS } from "@/lib/data";
import { getSupabase } from "@/lib/supabase/client";

interface DataCtx {
  ready: boolean;
  userEmail: string | null;
  signOut: () => void;
  resetData: () => void;
  projects: Project[]; addProject: (p: Project) => void; updateProject: (id: string, patch: Partial<Project>) => void; deleteProject: (id: string) => void;
  members: ProjectMember[];
  shareProject: (projectId: string, email: string, role: "editor" | "viewer") => Promise<string | null>;
  unshareProject: (projectId: string, email: string) => void;
  setMemberRole: (projectId: string, email: string, role: "editor" | "viewer") => void;
  leaveProject: (projectId: string) => void;
  tasks: Task[];
  addTask: (projectId: string, title: string) => void;
  toggleTask: (taskId: string) => void;
  deleteTask: (taskId: string) => void;
  events: CalEvent[]; addEvent: (e: CalEvent) => void; deleteEvent: (id: string) => void;
  jobs: GenJob[];
  assets: GenAsset[];
  createImageJob: (input: { prompt: string; negative: string; width: number; height: number; steps: number; seed?: number; enhance: boolean; engine?: string }) => Promise<string | null>;
  createVideoJob: (input: { prompt: string; negative: string; width: number; height: number; steps: number; seed?: number; enhance: boolean; frames: number; fps: number; engine?: string; upscale?: boolean }) => Promise<string | null>;
  attachJobResult: (job: GenJob, file: File) => Promise<string | null>;
  createTeamJob: (task: string) => Promise<string | null>;
  cancelJob: (jobId: string) => Promise<void>;
  refreshStudio: () => Promise<void>;
  displayName: string; setDisplayName: (v: string) => void;
  workspace: string; setWorkspace: (v: string) => void;
}
const Ctx = React.createContext<DataCtx | null>(null);

// AI Hub engines: requests the owner fulfils outside the local
// worker (in that service's app, or with Muse in chat) and then
// completes by attaching the file in the Studio. The worker skips
// these jobs; see ROADMAP_AI_HUB_WINDOWS.md.
export const EXTERNAL_ENGINES = ["muse", "gemini", "chatgpt"] as const;
const isExternalEngine = (e?: string): boolean =>
  !!e && (EXTERNAL_ENGINES as readonly string[]).includes(e);

type ProjectRow = Project & { user_id: string };
type EventRow = CalEvent & { user_id: string };
type MemberRow = { project_id: string; member_email: string; role: "editor" | "viewer" };
type TaskRow = { id: string; project_id: string; title: string; done: boolean };
type JobRow = { id: string; type: string; status: GenJob["status"]; prompt: string; model: string; output_url: string | null; error: string | null; created_at: string; params: { team_id?: string; stage?: number } | null };
type AssetRow = { id: string; job_id: string | null; kind: string; name: string; url: string; metadata: { prompt?: string } | null; created_at: string };
const mapJob = (r: JobRow): GenJob => ({ id: r.id, type: r.type, status: r.status, prompt: r.prompt, model: r.model, outputUrl: r.output_url, error: r.error, createdAt: r.created_at, teamId: r.params?.team_id ?? null, stage: r.params?.stage ?? null });
const mapAsset = (r: AssetRow): GenAsset => ({ id: r.id, jobId: r.job_id, kind: r.kind, name: r.name, url: r.url, prompt: r.metadata?.prompt ?? "", createdAt: r.created_at });

export function DataProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = React.useState(false);
  const [userEmail, setUserEmail] = React.useState<string | null>(null);
  const [projects, setProjects] = React.useState<Project[]>(SEED_PROJECTS);
  const [members, setMembers] = React.useState<ProjectMember[]>([]);
  const [tasks, setTasks] = React.useState<Task[]>(SEED_TASKS);
  const [events, setEvents] = React.useState<CalEvent[]>(SEED_EVENTS);
  const [jobs, setJobs] = React.useState<GenJob[]>([]);
  const [assets, setAssets] = React.useState<GenAsset[]>([]);
  const [displayName, setDisplayNameState] = React.useState("Creator");
  const [workspace, setWorkspaceState] = React.useState("CreativeOS");

  const userIdRef = React.useRef<string | null>(null);
  const emailRef = React.useRef<string | null>(null);
  const profileRef = React.useRef({ displayName: "Creator", workspace: "CreativeOS" });
  React.useEffect(() => { profileRef.current = { displayName, workspace }; }, [displayName, workspace]);

  const loadAll = React.useCallback(async (uid: string, email: string | null) => {
    const sb = getSupabase();
    if (!sb) return;
    const myEmail = (email ?? "").toLowerCase();
    const [profileRes, projectsRes, eventsRes, membersRes, tasksRes, jobsRes, assetsRes] = await Promise.all([
      sb.from("profiles").select("display_name, workspace").eq("user_id", uid).maybeSingle(),
      // RLS returns my own projects plus any shared with me.
      sb.from("projects").select("id, name, status, progress, due, notes, user_id").order("created_at", { ascending: false }),
      sb.from("events").select("id, title, date").eq("user_id", uid).order("date", { ascending: true }),
      // RLS returns member lists for every project I have a role on.
      // Tolerates the Phase 5 table not existing yet (error -> []).
      sb.from("project_members").select("project_id, member_email, role"),
      // RLS returns tasks for every project I have a role on.
      // Tolerates the Phase 6 table not existing yet (error -> []).
      sb.from("tasks").select("id, project_id, title, done").order("created_at", { ascending: true }),
      // Roadmap Phase 4: my generation jobs and assets (owner-only RLS).
      // Tolerates the tables being absent (error -> []).
      sb.from("jobs").select("id, type, status, prompt, model, output_url, error, created_at, params").eq("user_id", uid).order("created_at", { ascending: false }).limit(50),
      sb.from("assets").select("id, job_id, kind, name, url, metadata, created_at").eq("user_id", uid).order("created_at", { ascending: false }).limit(60),
    ]);
    if (!profileRes.data) {
      // First ever load for this account: create the profile and seed
      // the sample projects/events as this user's starter data.
      await sb.from("profiles").insert({ user_id: uid, display_name: "Creator", workspace: "CreativeOS" });
      await sb.from("projects").insert(SEED_PROJECTS.map(p => ({ ...p, user_id: uid })));
      await sb.from("events").insert(SEED_EVENTS.map(e => ({ ...e, user_id: uid })));
      await sb.from("tasks").insert(SEED_TASKS.map(t => ({ id: t.id, project_id: t.projectId, title: t.title, done: t.done })));
      setDisplayNameState("Creator");
      setWorkspaceState("CreativeOS");
      setProjects(SEED_PROJECTS.map(p => ({ ...p, role: "owner" as const })));
      setEvents(SEED_EVENTS);
      setMembers([]);
      setTasks(SEED_TASKS);
      return;
    }
    setDisplayNameState(profileRes.data.display_name || "Creator");
    setWorkspaceState(profileRes.data.workspace || "CreativeOS");
    const memberRows = ((membersRes.data ?? []) as MemberRow[]).map(m => ({ projectId: m.project_id, email: m.member_email, role: m.role }));
    setMembers(memberRows);
    const myRole = new Map(memberRows.filter(m => m.email === myEmail).map(m => [m.projectId, m.role]));
    setProjects(((projectsRes.data ?? []) as ProjectRow[]).map(r => ({
      id: r.id, name: r.name, status: r.status, progress: r.progress, due: r.due, notes: r.notes,
      role: r.user_id === uid ? "owner" as const : (myRole.get(r.id) ?? "viewer" as const),
    })));
    setEvents((eventsRes.data ?? []) as CalEvent[]);
    setTasks(((tasksRes.data ?? []) as TaskRow[]).map(t => ({ id: t.id, projectId: t.project_id, title: t.title, done: t.done })));
    setJobs(((jobsRes.data ?? []) as JobRow[]).map(mapJob));
    setAssets(((assetsRes.data ?? []) as AssetRow[]).map(mapAsset));
  }, []);

  const refreshStudio = React.useCallback(async () => {
    const sb = getSupabase();
    const uid = userIdRef.current;
    if (!sb || !uid) return;
    const [jobsRes, assetsRes] = await Promise.all([
      sb.from("jobs").select("id, type, status, prompt, model, output_url, error, created_at, params").eq("user_id", uid).order("created_at", { ascending: false }).limit(50),
      sb.from("assets").select("id, job_id, kind, name, url, metadata, created_at").eq("user_id", uid).order("created_at", { ascending: false }).limit(60),
    ]);
    if (jobsRes.data) {
      const mapped = (jobsRes.data as JobRow[]).map(mapJob);
      // Team sync: a team parent finishes when all of its stage
      // jobs are done — succeeded if at least one stage delivered.
      for (const parent of mapped) {
        if (parent.model !== "team" || parent.status === "succeeded" || parent.status === "failed" || parent.status === "cancelled") continue;
        const kids = mapped.filter(j => j.teamId === parent.id);
        if (kids.length === 0) continue;
        const terminal = kids.every(k => k.status === "succeeded" || k.status === "failed" || k.status === "cancelled");
        if (!terminal) continue;
        const next = kids.some(k => k.status === "succeeded") ? "succeeded" as const : "failed" as const;
        parent.status = next;
        void sb.from("jobs").update({ status: next }).eq("id", parent.id);
      }
      setJobs(mapped);
    }
    if (assetsRes.data) setAssets((assetsRes.data as AssetRow[]).map(mapAsset));
  }, []);

  // Loading the signed-in user and their cloud data on mount
  /* eslint-disable react-hooks/set-state-in-effect */
  React.useEffect(() => {
    const sb = getSupabase();
    if (!sb) { setReady(true); return; } // env not set — local sample-data mode
    let active = true;
    (async () => {
      const { data: { user } } = await sb.auth.getUser();
      if (!active) return;
      if (user) {
        userIdRef.current = user.id;
        emailRef.current = user.email ?? null;
        setUserEmail(user.email ?? null);
        await loadAll(user.id, user.email ?? null);
      }
      if (active) setReady(true);
    })();
    const { data: sub } = sb.auth.onAuthStateChange((_event, session) => {
      if (!session) {
        userIdRef.current = null;
        emailRef.current = null;
        setUserEmail(null);
      }
    });
    return () => { active = false; sub.subscription.unsubscribe(); };
  }, [loadAll]);
  /* eslint-enable react-hooks/set-state-in-effect */

  // When a project has a checklist, its progress follows the checklist:
  // ticking tasks moves the bar, 100% marks the project Done.
  const syncChecklistProgress = (projectId: string, list: Task[]) => {
    const mine = list.filter(t => t.projectId === projectId);
    if (mine.length === 0) return;
    const progress = Math.round((mine.filter(t => t.done).length / mine.length) * 100);
    const current = projects.find(x => x.id === projectId);
    const status = progress === 100 ? "Done" as const
      : current?.status === "Done" ? "In Progress" as const
      : current?.status;
    setProjects(prev => prev.map(x => x.id === projectId
      ? { ...x, progress, ...(status ? { status } : {}) }
      : x));
    const sb = getSupabase();
    if (sb && userIdRef.current) {
      const patch: { progress: number; status?: string } = { progress };
      if (status) patch.status = status;
      sb.from("projects").update(patch).eq("id", projectId).then(({ error }) => { if (error) console.error("syncChecklistProgress", error.message); });
    }
  };

  const value: DataCtx = {
    ready, userEmail,
    projects, events, displayName, workspace, members, tasks, jobs, assets,
    refreshStudio,
    createImageJob: async (input) => {
      const prompt = input.prompt.trim();
      if (!prompt) return "Describe the image first.";
      const sb = getSupabase(); const ownerId = userIdRef.current;
      if (!sb || !ownerId) return "Cloud is not configured.";
      const id = "job-" + uid();
      const external = isExternalEngine(input.engine);
      const params: Record<string, unknown> = {
        width: input.width, height: input.height, steps: input.steps,
        negative: input.negative.trim() || "blurry, low quality, deformed, watermark",
        enhance: input.enhance, filename_prefix: "studio",
      };
      if (input.engine) params.engine = input.engine;
      if (typeof input.seed === "number" && Number.isFinite(input.seed)) params.seed = input.seed;
      const { error } = await sb.from("jobs").insert({
        id, user_id: ownerId, project_id: null, type: "image", status: "queued",
        model: external ? input.engine! : "", prompt, params,
      });
      if (error) return error.message;
      setJobs(prev => [{
        id, type: "image", status: "queued" as const, prompt,
        model: external ? input.engine! : "",
        outputUrl: null, error: null, createdAt: new Date().toISOString(), teamId: null, stage: null,
      }, ...prev]);
      return null;
    },
    createVideoJob: async (input) => {
      const prompt = input.prompt.trim();
      if (!prompt) return "Describe the video first.";
      const sb = getSupabase(); const ownerId = userIdRef.current;
      if (!sb || !ownerId) return "Cloud is not configured.";
      const id = "job-" + uid();
      const wan = input.engine === "wan";
      const params: Record<string, unknown> = {
        width: input.width, height: input.height, steps: input.steps,
        // Wan ships its own tuned negative prompt in the worker —
        // send "" for it when the field is blank.
        negative: input.negative.trim() || (wan ? "" : "blurry, low quality, deformed, watermark"),
        enhance: input.enhance, frames: input.frames, fps: input.fps,
        filename_prefix: wan ? "wan" : "video",
      };
      if (input.engine) params.engine = input.engine;
      if (wan) params.upscale = input.upscale ?? false;
      if (typeof input.seed === "number" && Number.isFinite(input.seed)) params.seed = input.seed;
      const { error } = await sb.from("jobs").insert({
        id, user_id: ownerId, project_id: null, type: "video", status: "queued",
        model: isExternalEngine(input.engine) ? input.engine! : "", prompt, params,
      });
      if (error) return error.message;
      setJobs(prev => [{
        id, type: "video", status: "queued" as const, prompt,
        model: isExternalEngine(input.engine) ? input.engine! : "",
        outputUrl: null, error: null, createdAt: new Date().toISOString(), teamId: null, stage: null,
      }, ...prev]);
      return null;
    },
    createTeamJob: async (task) => {
      const clean = task.trim();
      if (!clean) return "Describe the task first.";
      const sb = getSupabase(); const ownerId = userIdRef.current;
      if (!sb || !ownerId) return "Cloud is not configured.";
      // One task, three stages — each stage goes to the AI that
      // does it best. All three are AI Hub requests: the owner
      // generates in each app and attaches the files; the parent
      // job tracks overall progress (see refreshStudio's sync).
      const parentId = "job-" + uid();
      const stages = [
        { type: "image", engine: "muse", stage: 1, prompt: `${clean} — hero image: the single most striking visual for this task, cinematic, high detail` },
        { type: "video", engine: "gemini", stage: 2, prompt: `${clean} — main video clip: the primary moving shot for this task` },
        { type: "video", engine: "chatgpt", stage: 3, prompt: `${clean} — alternate video clip: a different angle / B-roll for this task` },
      ];
      const now = new Date().toISOString();
      const parent: GenJob = {
        id: parentId, type: "workflow", status: "queued", prompt: clean, model: "team",
        outputUrl: null, error: null, createdAt: now, teamId: null, stage: null,
      };
      const kids: GenJob[] = stages.map(s => ({
        id: "job-" + uid(), type: s.type, status: "queued" as const, prompt: s.prompt, model: s.engine,
        outputUrl: null, error: null, createdAt: now, teamId: parentId, stage: s.stage,
      }));
      const rows = [parent, ...kids].map(j => ({
        id: j.id, user_id: ownerId, project_id: null, type: j.type, status: "queued",
        model: j.model, prompt: j.prompt,
        params: j.model === "team"
          ? { engine: "team", stages: kids.length }
          : { engine: j.model, team_id: parentId, stage: j.stage, filename_prefix: "team" },
      }));
      const { error } = await sb.from("jobs").insert(rows);
      if (error) return error.message;
      setJobs(prev => [parent, ...kids, ...prev]);
      return null;
    },
    attachJobResult: async (job, file) => {
      const sb = getSupabase(); const ownerId = userIdRef.current;
      if (!sb || !ownerId) return "Cloud is not configured.";
      // Same bucket + own-uid folder the worker uploads to; the
      // storage policies scope writes to the caller's own folder.
      const path = `${ownerId}/${job.id}-${file.name}`;
      const { error: upErr } = await sb.storage.from("assets")
        .upload(path, file, { contentType: file.type || undefined });
      if (upErr) return upErr.message;
      const url = sb.storage.from("assets").getPublicUrl(path).data.publicUrl;
      const assetId = "asset-" + uid();
      const { error: aErr } = await sb.from("assets").insert({
        id: assetId, user_id: ownerId, project_id: null, job_id: job.id,
        kind: job.type, name: file.name, url,
        metadata: { engine: job.model, prompt: job.prompt, external: true },
        updated_at: new Date().toISOString(),
      });
      if (aErr) return aErr.message;
      const { error: jErr } = await sb.from("jobs")
        .update({ status: "succeeded", output_url: url }).eq("id", job.id);
      if (jErr) return jErr.message;
      setAssets(prev => [{
        id: assetId, jobId: job.id, kind: job.type, name: file.name, url,
        prompt: job.prompt, createdAt: new Date().toISOString(),
      }, ...prev]);
      setJobs(prev => prev.map(j => j.id === job.id
        ? { ...j, status: "succeeded" as const, outputUrl: url } : j));
      return null;
    },
    cancelJob: async (jobId) => {
      const sb = getSupabase();
      if (!sb) return;
      await sb.from("jobs").update({ status: "cancelled" }).eq("id", jobId);
      // Cancelling a team parent also cancels its still-queued stages.
      const parent = jobs.find(j => j.id === jobId);
      const kidIds = parent?.model === "team"
        ? jobs.filter(j => j.teamId === jobId && j.status === "queued").map(j => j.id)
        : [];
      for (const kidId of kidIds) {
        await sb.from("jobs").update({ status: "cancelled" }).eq("id", kidId);
      }
      setJobs(prev => prev.map(j => j.id === jobId || kidIds.includes(j.id)
        ? { ...j, status: "cancelled" as const } : j));
    },
    signOut: () => {
      // Full-page navigation on purpose: clears all in-memory state and
      // lets the proxy re-check the session on the next request.
      const sb = getSupabase();
      /* eslint-disable @next/next/no-location-assign-relative-destination */
      if (sb) { sb.auth.signOut().finally(() => window.location.assign("/login")); }
      else window.location.assign("/login");
      /* eslint-enable @next/next/no-location-assign-relative-destination */
    },
    resetData: () => {
      const sb = getSupabase(); const uid = userIdRef.current;
      setProjects(SEED_PROJECTS.map(p => ({ ...p, role: "owner" as const }))); setEvents(SEED_EVENTS); setMembers([]); setTasks(SEED_TASKS);
      if (sb && uid) {
        (async () => {
          // Leave every project shared with me, then reset my own data
          // (deleting my projects cascades their members and tasks).
          if (emailRef.current) await sb.from("project_members").delete().eq("member_email", emailRef.current.toLowerCase());
          await sb.from("projects").delete().eq("user_id", uid);
          await sb.from("events").delete().eq("user_id", uid);
          await sb.from("projects").insert(SEED_PROJECTS.map(p => ({ ...p, user_id: uid })));
          await sb.from("events").insert(SEED_EVENTS.map(e => ({ ...e, user_id: uid })));
          await sb.from("tasks").insert(SEED_TASKS.map(t => ({ id: t.id, project_id: t.projectId, title: t.title, done: t.done })));
        })();
      }
    },
    addProject: p => {
      setProjects(prev => [{ ...p, role: "owner" as const }, ...prev]);
      const sb = getSupabase(); const uid = userIdRef.current;
      if (sb && uid) { const row: ProjectRow = { ...p, user_id: uid }; sb.from("projects").insert(row).then(({ error }) => { if (error) console.error("addProject", error.message); }); }
    },
    updateProject: (id, patch) => {
      setProjects(prev => prev.map(x => x.id === id ? { ...x, ...patch } : x));
      const sb = getSupabase();
      if (sb && userIdRef.current) sb.from("projects").update(patch).eq("id", id).then(({ error }) => { if (error) console.error("updateProject", error.message); });
    },
    deleteProject: id => {
      setProjects(prev => prev.filter(x => x.id !== id));
      setMembers(prev => prev.filter(m => m.projectId !== id));
      setTasks(prev => prev.filter(t => t.projectId !== id));
      const sb = getSupabase();
      if (sb && userIdRef.current) sb.from("projects").delete().eq("id", id).then(({ error }) => { if (error) console.error("deleteProject", error.message); });
    },
    shareProject: async (projectId, email, role) => {
      const clean = email.trim().toLowerCase();
      if (!clean || !clean.includes("@")) return "Enter a valid email address.";
      if (clean === (emailRef.current ?? "").toLowerCase()) return "That's your own email — you already own this project.";
      const sb = getSupabase();
      if (!sb) return "Cloud is not configured.";
      const { error } = await sb.from("project_members").upsert({ project_id: projectId, member_email: clean, role });
      if (error) return error.message;
      setMembers(prev => [...prev.filter(m => !(m.projectId === projectId && m.email === clean)), { projectId, email: clean, role }]);
      return null;
    },
    unshareProject: (projectId, email) => {
      setMembers(prev => prev.filter(m => !(m.projectId === projectId && m.email === email)));
      const sb = getSupabase();
      if (sb) sb.from("project_members").delete().eq("project_id", projectId).eq("member_email", email).then(({ error }) => { if (error) console.error("unshareProject", error.message); });
    },
    setMemberRole: (projectId, email, role) => {
      setMembers(prev => prev.map(m => m.projectId === projectId && m.email === email ? { ...m, role } : m));
      const sb = getSupabase();
      if (sb) sb.from("project_members").update({ role }).eq("project_id", projectId).eq("member_email", email).then(({ error }) => { if (error) console.error("setMemberRole", error.message); });
    },
    leaveProject: projectId => {
      const myEmail = (emailRef.current ?? "").toLowerCase();
      setProjects(prev => prev.filter(x => x.id !== projectId));
      setMembers(prev => prev.filter(m => !(m.projectId === projectId && m.email === myEmail)));
      const sb = getSupabase();
      if (sb && myEmail) sb.from("project_members").delete().eq("project_id", projectId).eq("member_email", myEmail).then(({ error }) => { if (error) console.error("leaveProject", error.message); });
    },
    addTask: (projectId, title) => {
      const clean = title.trim();
      if (!clean) return;
      const task: Task = { id: Math.random().toString(36).slice(2, 10) + Date.now().toString(36), projectId, title: clean, done: false };
      const next = [...tasks, task];
      setTasks(next);
      const sb = getSupabase();
      if (sb) sb.from("tasks").insert({ id: task.id, project_id: projectId, title: clean, done: false }).then(({ error }) => { if (error) console.error("addTask", error.message); });
      syncChecklistProgress(projectId, next);
    },
    toggleTask: taskId => {
      const next = tasks.map(t => t.id === taskId ? { ...t, done: !t.done } : t);
      setTasks(next);
      const task = next.find(t => t.id === taskId);
      const sb = getSupabase();
      if (sb && task) sb.from("tasks").update({ done: task.done }).eq("id", taskId).then(({ error }) => { if (error) console.error("toggleTask", error.message); });
      if (task) syncChecklistProgress(task.projectId, next);
    },
    deleteTask: taskId => {
      const task = tasks.find(t => t.id === taskId);
      const next = tasks.filter(t => t.id !== taskId);
      setTasks(next);
      const sb = getSupabase();
      if (sb) sb.from("tasks").delete().eq("id", taskId).then(({ error }) => { if (error) console.error("deleteTask", error.message); });
      if (task) syncChecklistProgress(task.projectId, next);
    },
    addEvent: e => {
      setEvents(prev => [...prev, e].sort((a, b) => a.date.localeCompare(b.date)));
      const sb = getSupabase(); const uid = userIdRef.current;
      if (sb && uid) { const row: EventRow = { ...e, user_id: uid }; sb.from("events").insert(row).then(({ error }) => { if (error) console.error("addEvent", error.message); }); }
    },
    deleteEvent: id => {
      setEvents(prev => prev.filter(x => x.id !== id));
      const sb = getSupabase();
      if (sb && userIdRef.current) sb.from("events").delete().eq("id", id).then(({ error }) => { if (error) console.error("deleteEvent", error.message); });
    },
    setDisplayName: v => {
      setDisplayNameState(v);
      const sb = getSupabase(); const uid = userIdRef.current;
      if (sb && uid) sb.from("profiles").upsert({ user_id: uid, display_name: v, workspace: profileRef.current.workspace }).then(({ error }) => { if (error) console.error("setDisplayName", error.message); });
    },
    setWorkspace: v => {
      setWorkspaceState(v);
      const sb = getSupabase(); const uid = userIdRef.current;
      if (sb && uid) sb.from("profiles").upsert({ user_id: uid, display_name: profileRef.current.displayName, workspace: v }).then(({ error }) => { if (error) console.error("setWorkspace", error.message); });
    },
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
export function useData() { const c = React.useContext(Ctx); if (!c) throw new Error("useData outside DataProvider"); return c; }
