"use client";
import * as React from "react";
import { useTheme } from "next-themes";
import { useData } from "@/components/data-provider";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
export default function SettingsPage() {
  const { theme, setTheme } = useTheme();
  const { displayName, setDisplayName, workspace, setWorkspace, projects, events } = useData();
  const [name, setName] = React.useState(displayName); const [ws, setWs] = React.useState(workspace); const [msg, setMsg] = React.useState("");
  /* eslint-disable react-hooks/set-state-in-effect */
  React.useEffect(() => { setName(displayName); setWs(workspace); }, [displayName, workspace]);
  /* eslint-enable react-hooks/set-state-in-effect */
  function save(e: React.FormEvent) { e.preventDefault(); setDisplayName(name.trim() || "Rafe"); setWorkspace(ws.trim() || "CreativeOS"); setMsg("Saved ✓ — it will still be here after you refresh."); setTimeout(() => setMsg(""), 3000); }
  function resetData() { localStorage.removeItem("creativeos.projects.v1"); localStorage.removeItem("creativeos.events.v1"); location.reload(); }
  return (
    <div className="space-y-6 max-w-2xl">
      <div><h2 className="text-2xl sm:text-3xl font-bold tracking-tight">Settings</h2><p className="text-muted-foreground mt-1">These settings actually save — try refreshing the page after saving.</p></div>
      <Card><CardHeader><CardTitle>Profile</CardTitle><CardDescription>Stored on this device only (Phase 2 has no account / cloud yet)</CardDescription></CardHeader>
        <CardContent><form onSubmit={save} className="space-y-4">
          <div><Label htmlFor="dn">Display name</Label><Input id="dn" value={name} onChange={e => setName(e.target.value)} /></div>
          <div><Label htmlFor="wn">Workspace name</Label><Input id="wn" value={ws} onChange={e => setWs(e.target.value)} /></div>
          <Button type="submit">Save Settings</Button>{msg && <p className="text-sm text-green-500">{msg}</p>}</form></CardContent></Card>
      <Card><CardHeader><CardTitle>Appearance</CardTitle><CardDescription>Current theme: {theme ?? "dark"}</CardDescription></CardHeader>
        <CardContent className="flex gap-2"><Button variant={theme === "dark" ? "default" : "outline"} onClick={() => setTheme("dark")}>Dark</Button>
        <Button variant={theme === "light" ? "default" : "outline"} onClick={() => setTheme("light")}>Light</Button>
        <Button variant={theme === "system" ? "default" : "outline"} onClick={() => setTheme("system")}>System</Button></CardContent></Card>
      <Card><CardHeader><CardTitle>Your data</CardTitle><CardDescription>{projects.length} projects • {events.length} events saved on this device</CardDescription></CardHeader>
        <CardContent><Button variant="destructive" onClick={resetData}>Reset to sample data</Button></CardContent></Card>
    </div>
  );
}
