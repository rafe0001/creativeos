"use client";
import * as React from "react";
import { useData } from "@/components/data-provider";
import { STATUSES, ProjectStatus, uid, Project } from "@/lib/data";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Trash2, Share2, X, LogOut } from "lucide-react";
const selectCls = "flex h-9 w-full rounded-md border bg-background px-3 py-1 text-sm";

function SharePanel({ project }: { project: Project }) {
  const { members, shareProject, unshareProject, setMemberRole } = useData();
  const [email, setEmail] = React.useState("");
  const [role, setRole] = React.useState<"editor" | "viewer">("viewer");
  const [msg, setMsg] = React.useState("");
  const [err, setErr] = React.useState("");
  const mine = members.filter(m => m.projectId === project.id);
  async function invite(e: React.FormEvent) {
    e.preventDefault(); setErr(""); setMsg("");
    const error = await shareProject(project.id, email, role);
    if (error) { setErr(error); return; }
    setEmail(""); setMsg("Invited ✓ They'll see this project when they log in with that email.");
    setTimeout(() => setMsg(""), 3000);
  }
  return (
    <div className="border-t pt-3 space-y-3">
      {mine.length > 0 && (
        <ul className="space-y-2">
          {mine.map(m => (
            <li key={m.email} className="flex items-center gap-2 text-sm">
              <span className="flex-1 truncate">{m.email}</span>
              <select className={selectCls + " max-w-[110px]"} value={m.role} aria-label={`Role for ${m.email}`} onChange={e => setMemberRole(project.id, m.email, e.target.value as "editor" | "viewer")}>
                <option value="editor">Editor</option><option value="viewer">Viewer</option>
              </select>
              <Button variant="ghost" size="icon" aria-label={`Remove ${m.email}`} onClick={() => unshareProject(project.id, m.email)}><X className="h-4 w-4" /></Button>
            </li>
          ))}
        </ul>
      )}
      <form onSubmit={invite} className="flex flex-wrap gap-2">
        <Input type="email" className="flex-1 min-w-[180px]" placeholder="teammate@email.com" value={email} onChange={e => setEmail(e.target.value)} aria-label="Invite by email" />
        <select className={selectCls + " max-w-[110px]"} value={role} onChange={e => setRole(e.target.value as "editor" | "viewer")} aria-label="Invite role">
          <option value="editor">Editor</option><option value="viewer">Viewer</option>
        </select>
        <Button type="submit" variant="secondary">Invite</Button>
      </form>
      <p className="text-xs text-muted-foreground">Editors can change this project. Viewers can only look. Only you can share or delete it.</p>
      {msg && <p className="text-sm text-green-500">{msg}</p>}
      {err && <p className="text-sm text-red-500">{err}</p>}
    </div>
  );
}

export default function ProjectsPage() {
  const { projects, addProject, updateProject, deleteProject, members, leaveProject } = useData();
  const [name, setName] = React.useState(""); const [due, setDue] = React.useState("");
  const [status, setStatus] = React.useState<ProjectStatus>("Planning");
  const [filter, setFilter] = React.useState("All"); const [query, setQuery] = React.useState("");
  const [msg, setMsg] = React.useState("");
  const [shareOpen, setShareOpen] = React.useState<string | null>(null);
  const shown = projects.filter(p => (filter === "All" || p.status === filter) && p.name.toLowerCase().includes(query.toLowerCase()));
  function submit(e: React.FormEvent) { e.preventDefault(); if (!name.trim()) return;
    addProject({ id: uid(), name: name.trim(), status, progress: status === "Done" ? 100 : 0, due: due || "2026-12-31", notes: "" });
    setName(""); setDue(""); setMsg("Project added ✓"); setTimeout(() => setMsg(""), 2000); }
  return (
    <div className="space-y-6">
      <div><h2 className="text-2xl sm:text-3xl font-bold tracking-tight">Projects</h2><p className="text-muted-foreground mt-1">Add, track and share projects. Everything saves to your cloud account automatically.</p></div>
      <Card><CardHeader><CardTitle>Add a project</CardTitle></CardHeader><CardContent>
        <form onSubmit={submit} className="grid gap-4 sm:grid-cols-4 items-end">
          <div className="sm:col-span-2"><Label htmlFor="pn">Project name</Label><Input id="pn" value={name} onChange={e => setName(e.target.value)} placeholder="e.g. Logo redesign" /></div>
          <div><Label htmlFor="pd">Due date</Label><Input id="pd" type="date" value={due} onChange={e => setDue(e.target.value)} /></div>
          <div><Label htmlFor="ps">Status</Label><select id="ps" className={selectCls} value={status} onChange={e => setStatus(e.target.value as ProjectStatus)}>{STATUSES.map(s => <option key={s}>{s}</option>)}</select></div>
          <Button type="submit" className="sm:col-span-4">Add Project</Button>
          {msg && <p className="text-sm text-green-500 sm:col-span-4">{msg}</p>}
        </form></CardContent></Card>
      <div className="flex flex-wrap gap-3"><Input className="max-w-xs" placeholder="Search projects…" value={query} onChange={e => setQuery(e.target.value)} />
        <select className={selectCls + " max-w-[180px]"} value={filter} onChange={e => setFilter(e.target.value)}><option>All</option>{STATUSES.map(s => <option key={s}>{s}</option>)}</select></div>
      <div className="grid gap-4 sm:grid-cols-2">
        {shown.map(p => {
          const role = p.role ?? "owner";
          const isOwner = role === "owner";
          const canEdit = role !== "viewer";
          const memberCount = members.filter(m => m.projectId === p.id).length;
          return (
          <Card key={p.id}><CardHeader className="flex flex-row items-start justify-between gap-3"><div><CardTitle className="text-base">{p.name}</CardTitle><p className="text-xs text-muted-foreground mt-1">Due {p.due}</p></div>
            <div className="flex gap-1">
              {isOwner && <Button variant="ghost" size="icon" aria-label={`Share ${p.name}`} onClick={() => setShareOpen(shareOpen === p.id ? null : p.id)}><Share2 className="h-4 w-4" /></Button>}
              {isOwner && <Button variant="ghost" size="icon" aria-label={`Delete ${p.name}`} onClick={() => deleteProject(p.id)}><Trash2 className="h-4 w-4" /></Button>}
              {!isOwner && <Button variant="ghost" size="icon" aria-label={`Leave ${p.name}`} onClick={() => leaveProject(p.id)}><LogOut className="h-4 w-4" /></Button>}
            </div></CardHeader>
            <CardContent className="space-y-3">
              <div className="flex items-center justify-between gap-2"><div className="flex gap-2"><Badge variant="outline">{p.status}</Badge>
                {!isOwner && <Badge>Shared · {role === "editor" ? "Editor" : "Viewer"}</Badge>}
                {isOwner && memberCount > 0 && <Badge>Shared · {memberCount}</Badge>}
              </div><span className="text-sm">{p.progress}%</span></div>
              <Progress value={p.progress} />
              <input type="range" min={0} max={100} step={5} value={p.progress} disabled={!canEdit} aria-label="Progress" className="w-full" onChange={e => updateProject(p.id, { progress: Number(e.target.value), status: Number(e.target.value) === 100 ? "Done" : p.status })} />
              <select className={selectCls} value={p.status} disabled={!canEdit} aria-label="Status" onChange={e => updateProject(p.id, { status: e.target.value as ProjectStatus })}>{STATUSES.map(s => <option key={s}>{s}</option>)}</select>
              {!canEdit && <p className="text-xs text-muted-foreground">You have view-only access to this project.</p>}
              {isOwner && shareOpen === p.id && <SharePanel project={p} />}
            </CardContent></Card>
          );
        })}
        {shown.length === 0 && <p className="text-muted-foreground text-sm">No projects match. Add one above.</p>}
      </div>
    </div>
  );
}
