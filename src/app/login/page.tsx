"use client";
import * as React from "react";
import Link from "next/link";
import { Sparkles } from "lucide-react";
import { getSupabase } from "@/lib/supabase/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export default function LoginPage() {
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [error, setError] = React.useState("");
  const [busy, setBusy] = React.useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    const sb = getSupabase();
    if (!sb) { setError("Cloud is not configured yet (missing Supabase keys)."); return; }
    setBusy(true);
    const { error } = await sb.auth.signInWithPassword({ email: email.trim(), password });
    setBusy(false);
    if (error) { setError(error.message); return; }
    // Full-page navigation so the proxy and data provider load the new session fresh.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.assign("/");
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-4 text-foreground">
      <Card className="w-full max-w-sm">
        <CardHeader className="text-center">
          <div className="flex items-center justify-center gap-2 font-bold text-lg"><Sparkles className="h-5 w-5" /> CreativeOS</div>
          <CardTitle className="mt-2">Welcome back</CardTitle>
          <CardDescription>Log in to your cloud workspace — your projects sync across devices.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={submit} className="space-y-4">
            <div><Label htmlFor="email">Email</Label><Input id="email" type="email" required value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com" /></div>
            <div><Label htmlFor="password">Password</Label><Input id="password" type="password" required value={password} onChange={e => setPassword(e.target.value)} placeholder="Your password" />
            <p className="mt-1 text-right text-xs"><Link href="/forgot" className="underline text-muted-foreground">Forgot password?</Link></p></div>
            {error && <p className="text-sm text-red-500">{error}</p>}
            <Button type="submit" className="w-full" disabled={busy}>{busy ? "Logging in…" : "Log in"}</Button>
          </form>
          <p className="mt-4 text-center text-sm text-muted-foreground">New here? <Link href="/signup" className="underline">Create an account</Link></p>
        </CardContent>
      </Card>
    </div>
  );
}
