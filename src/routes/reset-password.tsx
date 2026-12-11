import { useEffect, useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AuthCard } from "@/components/auth-card";
import { finishPostSignIn } from "@/lib/auth-flow";

const RECOVERY_FLAG = "wv-password-recovery";
export const Route = createFileRoute("/reset-password")({
  head: () => ({ meta: [{ title: "Set a new password — WORKVUE" }, { name: "description", content: "Choose a new password for your WORKVUE account." }, { property: "og:title", content: "Set a new password — WORKVUE" }, { property: "og:description", content: "Reset your WORKVUE password." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }, { name: "robots", content: "noindex" }] }),
  component: Reset,
});

function Reset() {
  const navigate = useNavigate();
  const [ready, setReady] = useState(false); const [pw, setPw] = useState(""); const [pw2, setPw2] = useState(""); const [busy, setBusy] = useState(false);
  useEffect(() => {
    const recovery = () => { sessionStorage.setItem(RECOVERY_FLAG, "1"); setReady(true); };
    const { data: { subscription } } = supabase.auth.onAuthStateChange((ev) => { if (ev === "PASSWORD_RECOVERY") recovery(); });
    if (window.location.hash.includes("type=recovery") || sessionStorage.getItem(RECOVERY_FLAG) === "1") recovery();
    return () => subscription.unsubscribe();
  }, []);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (pw.length < 8) { toast.error("Use at least 8 characters"); return; }
    if (pw !== pw2) { toast.error("Passwords do not match"); return; }
    setBusy(true);
    try {
      const { error } = await supabase.auth.updateUser({ password: pw });
      if (error) { toast.error(error.message); return; }
      sessionStorage.removeItem(RECOVERY_FLAG);
      toast.success("Password updated"); navigate({ to: await finishPostSignIn() });
    } catch (error) { toast.error(error instanceof Error ? error.message : "Password updated, but your destination could not be resolved"); }
    finally { setBusy(false); }
  };
  return (
    <AuthCard title="Set a new password">
      {!ready ? <p className="text-center text-sm text-muted-foreground">Open this page from the reset link in your email. Links expire after a short time; request a new one if needed.</p> :
        <form onSubmit={submit} className="space-y-4">
          <div className="space-y-1.5"><Label htmlFor="pw">New password</Label><Input id="pw" type="password" minLength={8} required value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="new-password" /></div>
          <div className="space-y-1.5"><Label htmlFor="pw2">Confirm password</Label><Input id="pw2" type="password" minLength={8} required value={pw2} onChange={(e) => setPw2(e.target.value)} autoComplete="new-password" /></div>
          <Button className="w-full" disabled={busy}>Save new password</Button>
        </form>}
    </AuthCard>
  );
}
