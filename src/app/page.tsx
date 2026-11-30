"use client";
import * as React from "react";
import Link from "next/link";
import { useData } from "@/components/data-provider";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Button } from "@/components/ui/button";
import { FolderKanban, CheckCircle2, CalendarDays, TrendingUp } from "lucide-react";
export default function DashboardPage() {
  const { projects, events, displayName } = useData();
  // Set after mount: reading the clock during render breaks static
  // prerendering; the clock is an external system, hence the effect.
  const [today, setToday] = React.useState("");
  // eslint-disable-next-line react-hooks/set-state-in-effect
  React.useEffect(() => { setToday(new Date().toISOString().slice(0, 10)); }, []);
  const overdue = today ? projects.filter(p => p.due && p.due < today && p.status !== "Done") : [];
  const total = projects.length;
  const done = projects.filter(p => p.status === "Done").length;
  const avg = total ? Math.round(projects.reduce((a, p) => a + p.progress, 0) / total) : 0;
  const stats = [
    { label: "Total Projects", value: String(total), icon: FolderKanban, note: "Live from Projects page" },
    { label: "Completed", value: String(done), icon: CheckCircle2, note: "Status = Done" },
    { label: "Calendar Events", value: String(events.length), icon: CalendarDays, note: "Live from Calendar page" },
    { label: "Average Progress", value: `${avg}%`, icon: TrendingUp, note: "Across all projects" },
  ];
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div><h2 className="text-2xl sm:text-3xl font-bold tracking-tight">Welcome back, {displayName}</h2>
        <p className="text-muted-foreground mt-1">Live data — add a project and these numbers change.</p></div>
        <Badge variant="secondary">Phase 6 • Pro features</Badge>
      </div>
      {overdue.length > 0 && (
        <Card className="border-red-500/50">
          <CardHeader className="pb-2"><CardTitle className="text-base text-red-500">⚠ {overdue.length} overdue project{overdue.length > 1 ? "s" : ""}</CardTitle>
          <CardDescription>Past their due date and not marked Done yet.</CardDescription></CardHeader>
          <CardContent className="space-y-1">
            {overdue.slice(0, 3).map(p => (
              <p key={p.id} className="text-sm">{p.name} <span className="text-muted-foreground">— due {p.due}</span></p>
            ))}
            <Link href="/projects"><Button variant="outline" size="sm" className="mt-2">Review projects</Button></Link>
          </CardContent>
        </Card>
      )}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map(s => (
          <Card key={s.label}><CardHeader className="flex flex-row items-center justify-between pb-2"><CardTitle className="text-sm font-medium text-muted-foreground">{s.label}</CardTitle><s.icon className="h-4 w-4 text-muted-foreground"/></CardHeader>
          <CardContent><div className="text-2xl font-bold">{s.value}</div><p className="text-xs text-muted-foreground mt-1">{s.note}</p></CardContent></Card>
        ))}
      </div>
      <Card><CardHeader className="flex flex-row items-center justify-between"><div><CardTitle>Recent Projects</CardTitle><CardDescription>Your real saved projects</CardDescription></div><Link href="/projects"><Button variant="outline" size="sm">Open Projects</Button></Link></CardHeader>
        <CardContent className="space-y-5">
          {projects.slice(0, 4).map(p => (
            <div key={p.id} className="space-y-2"><div className="flex items-center justify-between gap-3"><span className="font-medium text-sm">{p.name}</span><Badge variant="outline">{p.status}</Badge></div><Progress value={p.progress} /><p className="text-xs text-muted-foreground">{p.progress}% • Due {p.due}{p.due && p.due < today && p.status !== "Done" ? " • Overdue" : ""}</p></div>
          ))}
          {projects.length === 0 && <p className="text-sm text-muted-foreground">No projects yet — add your first one on the Projects page.</p>}
        </CardContent></Card>
    </div>
  );
}
