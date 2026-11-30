"use client";
import * as React from "react";
import { Project, CalEvent, ProjectMember, SEED_PROJECTS, SEED_EVENTS } from "@/lib/data";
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
  events: CalEvent[]; addEvent: (e: CalEvent) => void; deleteEvent: (id: string) => void;
  displayName: string; setDisplayName: (v: string) => void;
  workspace: string; setWorkspace: (v: string) => void;
}
const Ctx = React.createContext<DataCtx | null>(null);

type ProjectRow = Project & { user_id: string };
type EventRow = CalEvent & { user_id: string };
type MemberRow = { project_id: string; member_email: string; role: "editor" | "viewer" };

export function DataProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = React.useState(false);
  const [userEmail, setUserEmail] = React.useState<string | null>(null);
  const [projects, setProjects] = React.useState<Project[]>(SEED_PROJECTS);
  const [members, setMembers] = React.useState<ProjectMember[]>([]);
  const [events, setEvents] = React.useState<CalEvent[]>(SEED_EVENTS);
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
    const [profileRes, projectsRes, eventsRes, membersRes] = await Promise.all([
      sb.from("profiles").select("display_name, workspace").eq("user_id", uid).maybeSingle(),
      // RLS returns my own projects plus any shared with me.
      sb.from("projects").select("id, name, status, progress, due, notes, user_id").order("created_at", { ascending: false }),
      sb.from("events").select("id, title, date").eq("user_id", uid).order("date", { ascending: true }),
      // RLS returns member lists for every project I have a role on.
      // Tolerates the Phase 5 table not existing yet (error -> []).
      sb.from("project_members").select("project_id, member_email, role"),
    ]);
    if (!profileRes.data) {
      // First ever load for this account: create the profile and seed
      // the sample projects/events as this user's starter data.
      await sb.from("profiles").insert({ user_id: uid, display_name: "Creator", workspace: "CreativeOS" });
      await sb.from("projects").insert(SEED_PROJECTS.map(p => ({ ...p, user_id: uid })));
      await sb.from("events").insert(SEED_EVENTS.map(e => ({ ...e, user_id: uid })));
      setDisplayNameState("Creator");
      setWorkspaceState("CreativeOS");
      setProjects(SEED_PROJECTS.map(p => ({ ...p, role: "owner" as const })));
      setEvents(SEED_EVENTS);
      setMembers([]);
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

  const value: DataCtx = {
    ready, userEmail,
    projects, events, displayName, workspace, members,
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
      setProjects(SEED_PROJECTS.map(p => ({ ...p, role: "owner" as const }))); setEvents(SEED_EVENTS); setMembers([]);
      if (sb && uid) {
        (async () => {
          // Leave every project shared with me, then reset my own data
          // (deleting my projects cascades their member lists).
          if (emailRef.current) await sb.from("project_members").delete().eq("member_email", emailRef.current.toLowerCase());
          await sb.from("projects").delete().eq("user_id", uid);
          await sb.from("events").delete().eq("user_id", uid);
          await sb.from("projects").insert(SEED_PROJECTS.map(p => ({ ...p, user_id: uid })));
          await sb.from("events").insert(SEED_EVENTS.map(e => ({ ...e, user_id: uid })));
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
