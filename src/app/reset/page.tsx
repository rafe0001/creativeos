"use client";
import * as React from "react";
import Link from "next/link";
import { Sparkles } from "lucide-react";
import { getSupabase } from "@/lib/supabase/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export default function ResetPage() {
  const [password, setPassword] = React.useState("");
  const [confirm, setConfirm] = React.useState("");
  const [error, setError] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  // "checking" while the recovery link's session is being picked up.
  const [state, setState] = React.useState<"checking" | "ready" | "invalid">("checking");

  // State here derives from the external auth system (recovery events),
  // not from props or render — same pattern as the data provider.
  /* eslint-disable react-hooks/set-state-in-effect */
  React.useEffect(() => {
    const sb = getSupabase();
    if (!sb) { setState("invalid"); return; }
    let done = false;
    const { data: sub } = sb.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY" || event === "SIGNED_IN") { done = true; setState("ready"); }
    });
    sb.auth.getSession().then(({ data }) => {
      if (data.session) { done = true; setState("ready"); }
    });
    const t = setTimeout(() => { if (!done) setState("invalid"); }, 2500);
    return () => { sub.subscription.unsubscribe(); clearTimeout(t); };
  }, []);
  /* eslint-enable react-hooks/set-state-in-effect */

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (password.length < 6) { setError("Password must be at least 6 characters."); return; }
    if (password !== confirm) { setError("The two passwords don't match."); return; }
    const sb = getSupabase();
    if (!sb) { setError("Cloud is not configured yet (missing Supabase keys)."); return; }
    setBusy(true);
    const { error } = await sb.auth.updateUser({ password });
    setBusy(false);
    if (error) { setError(error.message); return; }
    // Full-page navigation so the app loads fresh with the recovered session.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.assign("/");
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-4 text-foreground">
      <Card className="w-full max-w-sm">
        <CardHeader className="text-center">
          <div className="flex items-center justify-center gap-2 font-bold text-lg"><Sparkles className="h-5 w-5" /> CreativeOS</div>
          <CardTitle className="mt-2">Set a new password</CardTitle>
          <CardDescription>Choose a new password for your account.</CardDescription>
        </CardHeader>
        <CardContent>
          {state === "checking" && <p className="text-sm text-muted-foreground text-center">Checking your reset link…</p>}
          {state === "invalid" && (
            <div className="space-y-4">
              <p className="text-sm text-red-500">This reset link is invalid or has expired. Request a fresh one and use it within the hour.</p>
              <p className="text-center text-sm text-muted-foreground"><Link href="/forgot" className="underline">Request a new link</Link></p>
            </div>
          )}
          {state === "ready" && (
            <form onSubmit={submit} className="space-y-4">
              <div><Label htmlFor="pw">New password</Label><Input id="pw" type="password" required value={password} onChange={e => setPassword(e.target.value)} placeholder="At least 6 characters" /></div>
              <div><Label htmlFor="pw2">Confirm new password</Label><Input id="pw2" type="password" required value={confirm} onChange={e => setConfirm(e.target.value)} placeholder="Type it again" /></div>
              {error && <p className="text-sm text-red-500">{error}</p>}
              <Button type="submit" className="w-full" disabled={busy}>{busy ? "Saving…" : "Save new password"}</Button>
            </form>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
