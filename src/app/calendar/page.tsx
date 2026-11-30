import { Suspense } from "react";
import CalendarClient from "@/components/calendar-client";
export default function CalendarPage(){ return <Suspense fallback={<p className="text-muted-foreground">Loading calendar…</p>}><CalendarClient/></Suspense>; }
