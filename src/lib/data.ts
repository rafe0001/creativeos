export type ProjectStatus = "Planning" | "In Progress" | "Review" | "Done";
export type ProjectRole = "owner" | "editor" | "viewer";
export interface Project { id: string; name: string; status: ProjectStatus; progress: number; due: string; notes: string; role?: ProjectRole; }
export interface ProjectMember { projectId: string; email: string; role: "editor" | "viewer"; }
export interface Task { id: string; projectId: string; title: string; done: boolean; }
export interface CalEvent { id: string; title: string; date: string; }
export type JobStatus = "queued" | "running" | "succeeded" | "failed" | "cancelled";
export interface GenJob { id: string; type: string; status: JobStatus; prompt: string; model: string; outputUrl: string | null; error: string | null; createdAt: string; teamId: string | null; stage: number | null; }
export interface GenAsset { id: string; jobId: string | null; kind: string; name: string; url: string; prompt: string; createdAt: string; }
export const STATUSES: ProjectStatus[] = ["Planning", "In Progress", "Review", "Done"];
export const SEED_PROJECTS: Project[] = [
  { id: "p1", name: "Brand Identity Kit", status: "In Progress", progress: 72, due: "2026-12-10", notes: "Logo, colours, type" },
  { id: "p2", name: "Portfolio Website", status: "In Progress", progress: 45, due: "2026-12-20", notes: "Home + work pages" },
  { id: "p3", name: "Social Content Pack", status: "Review", progress: 90, due: "2026-12-05", notes: "30 posts draft" },
  { id: "p4", name: "Client Pitch Deck", status: "Planning", progress: 20, due: "2026-12-28", notes: "Outline first" },
];
export const SEED_TASKS: Task[] = [
  { id: "t1", projectId: "p1", title: "Finalise logo concepts", done: true },
  { id: "t2", projectId: "p1", title: "Pick the colour palette", done: false },
  { id: "t3", projectId: "p2", title: "Write homepage copy", done: false },
];
export const SEED_EVENTS: CalEvent[] = [
  { id: "e1", title: "Social Content Pack — review deadline", date: "2026-12-05" },
  { id: "e2", title: "Brand Identity Kit — delivery", date: "2026-12-10" },
];
export function uid() { return Math.random().toString(36).slice(2, 10) + Date.now().toString(36); }
