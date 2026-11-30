"use client";
import * as React from "react";
import { useData } from "@/components/data-provider";
import { uid } from "@/lib/data";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ChevronLeft, ChevronRight, Trash2 } from "lucide-react";
export default function CalendarClient() {
  const { events, addEvent, deleteEvent, projects } = useData();
  const today = new Date(); const [cursor, setCursor] = React.useState(new Date(today.getFullYear(), today.getMonth(), 1));
  const [title, setTitle] = React.useState(""); const [date, setDate] = React.useState("");
  const year = cursor.getFullYear(), month = cursor.getMonth();
  const firstDay = new Date(year, month, 1).getDay(); const days = new Date(year, month + 1, 0).getDate();
  const cells: (number | null)[] = [...Array(firstDay).fill(null), ...Array.from({ length: days }, (_, i) => i + 1)];
  const iso = (d: number) => `${year}-${String(month + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
  const hasEvent = (d: number) => events.some(e => e.date === iso(d)) || projects.some(p => p.due === iso(d));
  function submit(e: React.FormEvent) { e.preventDefault(); if (!title.trim() || !date) return; addEvent({ id: uid(), title: title.trim(), date }); setTitle(""); setDate(""); }
  const upcoming = [...events].sort((a, b) => a.date.localeCompare(b.date));
  return (
    <div className="space-y-6">
      <div><h2 className="text-2xl sm:text-3xl font-bold tracking-tight">Calendar</h2><p className="text-muted-foreground mt-1">Dots = an event or a project due date. Add your own events below.</p></div>
      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2"><CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>{cursor.toLocaleString("en", { month: "long" })} {year}</CardTitle>
          <div className="flex gap-1"><Button variant="ghost" size="icon" aria-label="Previous month" onClick={() => setCursor(new Date(year, month - 1, 1))}><ChevronLeft className="h-4 w-4" /></Button>
          <Button variant="ghost" size="icon" aria-label="Next month" onClick={() => setCursor(new Date(year, month + 1, 1))}><ChevronRight className="h-4 w-4" /></Button></div></CardHeader>
          <CardContent><div className="grid grid-cols-7 gap-1 text-center text-sm">
            {["Su","Mo","Tu","We","Th","Fr","Sa"].map(d => <div key={d} className="font-medium text-muted-foreground py-1">{d}</div>)}
            {cells.map((d, i) => <div key={i} className={`rounded-md py-2 ${d && iso(d) === new Date().toISOString().slice(0,10) ? "bg-primary text-primary-foreground font-bold" : ""}`}>{d ?? ""}{d && hasEvent(d) && <div className="mx-auto mt-0.5 h-1.5 w-1.5 rounded-full bg-orange-400" />}</div>)}
          </div></CardContent></Card>
        <div className="space-y-4">
          <Card><CardHeader><CardTitle>Add event</CardTitle></CardHeader><CardContent>
            <form onSubmit={submit} className="space-y-3"><div><Label htmlFor="et">Title</Label><Input id="et" value={title} onChange={e => setTitle(e.target.value)} placeholder="e.g. Client call" /></div>
            <div><Label htmlFor="ed">Date</Label><Input id="ed" type="date" value={date} onChange={e => setDate(e.target.value)} /></div><Button type="submit" className="w-full">Add Event</Button></form></CardContent></Card>
          <Card><CardHeader><CardTitle>Upcoming events</CardTitle></CardHeader><CardContent className="space-y-2">
            {upcoming.map(e => <div key={e.id} className="flex items-center justify-between gap-2 text-sm"><span>{e.date} — {e.title}</span><Button variant="ghost" size="icon" aria-label="Delete event" onClick={() => deleteEvent(e.id)}><Trash2 className="h-4 w-4" /></Button></div>)}
            {upcoming.length === 0 && <p className="text-sm text-muted-foreground">No events yet.</p>}
          </CardContent></Card>
        </div>
      </div>
    </div>
  );
}
