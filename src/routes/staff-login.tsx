import { useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AuthCard } from "@/components/auth-card";

export const Route = createFileRoute("/staff-login")({
  head: () => ({ meta: [{ title: "Skapare staff sign-in — WORKVUE" }, { name: "description", content: "Restricted sign-in for Skapare Super Admin staff." }, { property: "og:title", content: "Skapare staff sign-in" }, { property: "og:description", content: "Restricted area." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }, { name: "robots", content: "noindex" }] }),
  component: StaffLogin,
});

function StaffLogin() {
  const navigate = useNavigate(); const [f, setF] = useState({ email: "", password: "" }); const [busy, setBusy] = useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true);
    try {
      const { data, error } = await supabase.auth.signInWithPassword({ email: f.email.trim(), password: f.password });
      if (error || !data.user) throw new Error("Email or password is incorrect.");
      const { data: staff } = await supabase.rpc("is_platform_staff", { _uid: data.user.id });
      if (!staff) { await supabase.auth.signOut(); throw new Error("This account is not authorised Skapare staff."); }
      navigate({ to: "/super-admin" });
    } catch (err) { toast.error(err instanceof Error ? err.message : "Sign-in failed"); } finally { setBusy(false); }
  };
  return (
    <AuthCard title="Skapare Super Admin" subtitle="Authorised staff only">
      <form onSubmit={submit} className="space-y-4">
        <div className="space-y-1.5"><Label htmlFor="email">Staff email</Label><Input id="email" type="email" required value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></div>
        <div className="space-y-1.5"><Label htmlFor="pw">Password</Label><Input id="pw" type="password" required value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} /></div>
        <Button className="w-full" disabled={busy}><ShieldCheck className="size-4" /> Sign in</Button>
      </form>
    </AuthCard>
  );
}
