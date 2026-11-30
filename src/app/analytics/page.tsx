"use client";
import { useData } from "@/components/data-provider";
import { STATUSES } from "@/lib/data";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
export default function AnalyticsPage() {
  const { projects, events } = useData();
  const total = projects.length;
  const done = projects.filter(p => p.status === "Done").length;
  const avg = total ? Math.round(projects.reduce((a, p) => a + p.progress, 0) / total) : 0;
  const active = projects.filter(p => p.status === "In Progress").length;
  const cards: [string, number][] = [["Total Projects", total], ["In Progress", active], ["Completed", done], ["Calendar Events", events.length]];
  return (
    <div className="space-y-6">
      <div><h2 className="text-2xl sm:text-3xl font-bold tracking-tight">Analytics</h2><p className="text-muted-foreground mt-1">Live numbers from your real projects — change a project and this page updates.</p></div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map(([l, v]) => (
          <Card key={l}><CardHeader><CardTitle className="text-sm text-muted-foreground">{l}</CardTitle></CardHeader><CardContent><div className="text-3xl font-bold">{v}</div></CardContent></Card>
        ))}
      </div>
      <Card><CardHeader><CardTitle>Average progress — {avg}%</CardTitle></CardHeader><CardContent><Progress value={avg} /></CardContent></Card>
      <Card><CardHeader><CardTitle>Projects by status</CardTitle></CardHeader><CardContent className="space-y-4">
        {STATUSES.map(s => { const n = projects.filter(p => p.status === s).length; const pct = total ? Math.round(n / total * 100) : 0;
          return <div key={s} className="space-y-1"><div className="flex justify-between text-sm"><span>{s}</span><span>{n} ({pct}%)</span></div><Progress value={pct} /></div>; })}
      </CardContent></Card>
    </div>
  );
}
