"use client";
import * as React from "react";
import Link from "next/link";
import { Sparkles } from "lucide-react";
import { getSupabase } from "@/lib/supabase/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export default function ForgotPage() {
  const [email, setEmail] = React.useState("");
  const [error, setError] = React.useState("");
  const [sent, setSent] = React.useState(false);
  const [busy, setBusy] = React.useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    const sb = getSupabase();
    if (!sb) { setError("Cloud is not configured yet (missing Supabase keys)."); return; }
    setBusy(true);
    const { error } = await sb.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/reset`,
    });
    setBusy(false);
    if (error) { setError(error.message); return; }
    setSent(true);
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-4 text-foreground">
      <Card className="w-full max-w-sm">
        <CardHeader className="text-center">
          <div className="flex items-center justify-center gap-2 font-bold text-lg"><Sparkles className="h-5 w-5" /> CreativeOS</div>
          <CardTitle className="mt-2">Reset your password</CardTitle>
          <CardDescription>Enter your account email and we&apos;ll send you a link to set a new password.</CardDescription>
        </CardHeader>
        <CardContent>
          {sent ? (
            <div className="space-y-4">
              <p className="text-sm text-green-500">If an account exists for that email, a reset link is on its way. Check your inbox (and spam folder) — the link expires in about an hour.</p>
              <p className="text-center text-sm text-muted-foreground"><Link href="/login" className="underline">Back to log in</Link></p>
            </div>
          ) : (
            <form onSubmit={submit} className="space-y-4">
              <div><Label htmlFor="email">Email</Label><Input id="email" type="email" required value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com" /></div>
              {error && <p className="text-sm text-red-500">{error}</p>}
              <Button type="submit" className="w-full" disabled={busy}>{busy ? "Sending…" : "Send reset link"}</Button>
              <p className="text-center text-sm text-muted-foreground">Remembered it? <Link href="/login" className="underline">Log in</Link></p>
            </form>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
