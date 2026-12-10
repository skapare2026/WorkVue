import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AuthCard } from "@/components/auth-card";

export const Route = createFileRoute("/forgot-password")({
  head: () => ({ meta: [{ title: "Forgot password — WORKVUE" }, { name: "description", content: "Get a secure link to reset your WORKVUE password." }, { property: "og:title", content: "Forgot password — WORKVUE" }, { property: "og:description", content: "Reset your WORKVUE password." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: Forgot,
});

function Forgot() {
  const [email, setEmail] = useState(""); const [sent, setSent] = useState(false); const [busy, setBusy] = useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true);
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: `${window.location.origin}/reset-password` });
    setBusy(false);
    if (error) toast.error(error.message); else setSent(true);
  };
  return (
    <AuthCard title="Forgot password" subtitle="We'll email you a secure, time-limited reset link">
      {sent ? <p className="text-center text-sm">If an account exists for <b>{email}</b>, a reset link is on its way. Check your inbox.</p> :
        <form onSubmit={submit} className="space-y-4"><div className="space-y-1.5"><Label htmlFor="email">Registered email</Label><Input id="email" type="email" required maxLength={255} value={email} onChange={(e) => setEmail(e.target.value)} /></div><Button className="w-full" disabled={busy}>Send reset link</Button></form>}
      <p className="mt-5 text-center text-sm"><Link to="/login" className="text-primary hover:underline">Back to login</Link></p>
    </AuthCard>
  );
}
