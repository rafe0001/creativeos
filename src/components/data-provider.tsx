"use client";
import * as React from "react";
import { Project, CalEvent, SEED_PROJECTS, SEED_EVENTS } from "@/lib/data";

interface DataCtx {
  ready: boolean;
  projects: Project[]; addProject: (p: Project) => void; updateProject: (id: string, patch: Partial<Project>) => void; deleteProject: (id: string) => void;
  events: CalEvent[]; addEvent: (e: CalEvent) => void; deleteEvent: (id: string) => void;
  displayName: string; setDisplayName: (v: string) => void;
  workspace: string; setWorkspace: (v: string) => void;
}
const Ctx = React.createContext<DataCtx | null>(null);
function load<T>(key: string, fallback: T): T { try { const v = localStorage.getItem(key); return v ? JSON.parse(v) as T : fallback; } catch { return fallback; } }

export function DataProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = React.useState(false);
  const [projects, setProjects] = React.useState<Project[]>(SEED_PROJECTS);
  const [events, setEvents] = React.useState<CalEvent[]>(SEED_EVENTS);
  const [displayName, setDisplayNameState] = React.useState("Rafe");
  const [workspace, setWorkspaceState] = React.useState("CreativeOS");

  // Syncing state from localStorage (external system) on mount
  /* eslint-disable react-hooks/set-state-in-effect */
  React.useEffect(() => {
    setProjects(load("creativeos.projects.v1", SEED_PROJECTS));
    setEvents(load("creativeos.events.v1", SEED_EVENTS));
    setDisplayNameState(load("creativeos.displayName", "Rafe"));
    setWorkspaceState(load("creativeos.workspace", "CreativeOS"));
    setReady(true);
  }, []);
  /* eslint-enable react-hooks/set-state-in-effect */
  React.useEffect(() => { if (ready) localStorage.setItem("creativeos.projects.v1", JSON.stringify(projects)); }, [projects, ready]);
  React.useEffect(() => { if (ready) localStorage.setItem("creativeos.events.v1", JSON.stringify(events)); }, [events, ready]);

  const value: DataCtx = {
    ready, projects, events, displayName, workspace,
    addProject: p => setProjects(prev => [p, ...prev]),
    updateProject: (id, patch) => setProjects(prev => prev.map(x => x.id === id ? { ...x, ...patch } : x)),
    deleteProject: id => setProjects(prev => prev.filter(x => x.id !== id)),
    addEvent: e => setEvents(prev => [...prev, e].sort((a, b) => a.date.localeCompare(b.date))),
    deleteEvent: id => setEvents(prev => prev.filter(x => x.id !== id)),
    setDisplayName: v => { setDisplayNameState(v); localStorage.setItem("creativeos.displayName", JSON.stringify(v)); },
    setWorkspace: v => { setWorkspaceState(v); localStorage.setItem("creativeos.workspace", JSON.stringify(v)); },
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
export function useData() { const c = React.useContext(Ctx); if (!c) throw new Error("useData outside DataProvider"); return c; }
