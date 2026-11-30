"use client";
import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, X, Sparkles, Search, Bell, LogOut } from "lucide-react";
import { NAV_ITEMS } from "@/lib/nav";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/theme-toggle";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { useData } from "@/components/data-provider";

function NavLinks({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  return (
    <nav className="flex flex-col gap-1" aria-label="Main">
      {NAV_ITEMS.map((item) => {
        const active = pathname === item.href;
        const Icon = item.icon;
        return (
          <Link key={item.href} href={item.href} onClick={onNavigate}
            className={cn("flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
              active ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-accent hover:text-accent-foreground")}
            aria-current={active ? "page" : undefined}>
            <Icon className="h-4 w-4" /> {item.label}
          </Link>
        );
      })}
    </nav>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const pathname = usePathname();
  const { userEmail, signOut, displayName } = useData();
  if (pathname.startsWith("/login") || pathname.startsWith("/signup") || pathname.startsWith("/forgot") || pathname.startsWith("/reset")) {
    return <>{children}</>;
  }
  const current = NAV_ITEMS.find(i => i.href === pathname)?.label ?? "Dashboard";
  const initials = (displayName || "C").split(" ").map(w => w[0]).slice(0, 2).join("").toUpperCase();
  return (
    <div className="flex min-h-screen bg-background text-foreground">
      {/* Desktop sidebar */}
      <aside className="hidden w-64 shrink-0 border-r bg-card md:flex md:flex-col">
        <div className="flex h-16 items-center gap-2 border-b px-6 font-bold text-lg"><Sparkles className="h-5 w-5" /> CreativeOS</div>
        <div className="flex-1 p-4"><NavLinks /></div>
        <div className="border-t p-4 space-y-2">
          {userEmail && <p className="text-xs text-muted-foreground break-all">{userEmail}</p>}
          <Button variant="outline" size="sm" className="w-full" onClick={signOut}><LogOut className="h-4 w-4 mr-2" /> Sign out</Button>
          <p className="text-xs text-muted-foreground">Roadmap Phase 4 — AI Studio<br/>Next.js • Supabase • Local AI</p>
        </div>
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 md:hidden">
          <div className="absolute inset-0 bg-black/60" onClick={() => setMobileOpen(false)} />
          <aside className="absolute left-0 top-0 h-full w-64 bg-card border-r flex flex-col">
            <div className="flex h-16 items-center justify-between border-b px-4 font-bold"><span className="flex items-center gap-2"><Sparkles className="h-5 w-5"/> CreativeOS</span>
              <Button variant="ghost" size="icon" onClick={() => setMobileOpen(false)} aria-label="Close menu"><X className="h-5 w-5"/></Button></div>
            <div className="p-4"><NavLinks onNavigate={() => setMobileOpen(false)} /></div>
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-40 flex h-16 items-center gap-3 border-b bg-background/95 backdrop-blur px-4 sm:px-6">
          <Button className="md:hidden" variant="ghost" size="icon" onClick={() => setMobileOpen(true)} aria-label="Open menu"><Menu className="h-5 w-5"/></Button>
          <h1 className="text-base sm:text-lg font-semibold">{current}</h1>
          <div className="ml-auto flex items-center gap-1 sm:gap-2">
            <div className="hidden sm:flex items-center gap-2 rounded-md border px-3 py-1.5 text-sm text-muted-foreground"><Search className="h-4 w-4"/> Search…</div>
            <Button variant="ghost" size="icon" aria-label="Notifications"><Bell className="h-5 w-5"/></Button>
            <ThemeToggle />
            <Avatar className="h-8 w-8"><AvatarFallback>{initials}</AvatarFallback></Avatar>
          </div>
        </header>
        <main className="flex-1 p-4 sm:p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
