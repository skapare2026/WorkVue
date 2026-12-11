import { useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Loader2, Lock } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AuthCard } from "@/components/auth-card";
import { DemoLoginCards } from "@/components/demo-login-cards";
import { Notice } from "@/components/kit";
import { useHostTenant } from "@/hooks/use-host-tenant";
import { WORKSPACE_SUPPORT_EMAIL } from "@/lib/tenant-host";
import { finishPostSignIn } from "@/lib/auth-flow";

export const Route = createFileRoute("/login")({
  head: () => ({ meta: [{ title: "Customer login — WORKVUE" }, { name: "description", content: "Sign in to your company's WORKVUE workspace with your company code." }, { property: "og:title", content: "Customer login — WORKVUE" }, { property: "og:description", content: "Secure sign-in for WORKVUE customers." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: CustomerLogin,
});

const MESSAGES: Record<string, string> = {
  not_member: "This account is not part of that company code.",
  suspended: "This company account is suspended. Contact Skapare support.",
  expired: "This company's subscription has expired. Contact Skapare to renew.",
  pending: "This company account is still awaiting activation.",
};

function CustomerLogin() {
  const navigate = useNavigate();
  const [f, setF] = useState({ code: "", email: "", password: "" });
  const [remember, setRemember] = useState(true);
  const [busy, setBusy] = useState(false);
  const host = useHostTenant();
  const hostCo = host.kind.kind === "tenant" ? host.tenant : null;

  async function submit(e: React.FormEvent) {
    e.preventDefault(); setBusy(true);
    try {
      const { error } = await supabase.auth.signInWithPassword({ email: f.email.trim(), password: f.password });
      if (error) throw new Error("Email or password is incorrect.");
      const destination = await finishPostSignIn();
      if (destination === "/accept-invite") { navigate({ to: destination }); return; }
      if (hostCo?.company_id) {
        // Subdomain login: the account must belong to this exact organization.
        const { data: u } = await supabase.auth.getUser();
        const { data: m } = await supabase.from("user_roles").select("company_id").eq("user_id", u.user?.id ?? "").limit(1).maybeSingle();
        if (m?.company_id !== hostCo.company_id) { await supabase.auth.signOut(); throw new Error(`This account is not authorised for ${hostCo.name ?? "this organization"}.`); }
      }
      const { data: res, error: chk } = await supabase.rpc("check_company_login", { _code: hostCo?.company_code ?? f.code });
      if (chk || res !== "ok") { await supabase.auth.signOut(); throw new Error(MESSAGES[res as string] ?? "Sign-in could not be verified."); }
      if (remember) localStorage.removeItem("wv-no-remember"); else { localStorage.setItem("wv-no-remember", "1"); sessionStorage.setItem("wv-alive", "1"); }
      navigate({ to: destination });
    } catch (err) { toast.error(err instanceof Error ? err.message : "Sign-in failed"); } finally { setBusy(false); }
  }

  return (
    <AuthCard title={hostCo?.name ? `${hostCo.name} — sign in` : "Customer login"} subtitle={hostCo ? "Secure WORKVUE workspace login" : "Sign in to your company workspace"} wide>
      {hostCo?.logo_url && <img src={hostCo.logo_url} alt={`${hostCo.name ?? "Company"} logo`} className="mx-auto mb-4 h-12 w-auto object-contain" />}
      {hostCo?.warning === "inactive_subscription" && <Notice>Your subscription is inactive or overdue. You can sign in to view existing records, but new entries may be paused. <a className="font-medium text-primary hover:underline" href={`mailto:${WORKSPACE_SUPPORT_EMAIL}`}>Contact support</a>.</Notice>}
      <div className="grid items-start gap-8 md:grid-cols-[0.8fr_1.2fr]">
      <form onSubmit={submit} className="space-y-4">
        {!hostCo && <div className="space-y-1.5"><Label htmlFor="code">Company code</Label><Input id="code" required maxLength={20} pattern="[A-Za-z0-9\-]{3,20}" value={f.code} onChange={(e) => setF({ ...f, code: e.target.value.toUpperCase() })} placeholder="e.g. ACME" autoComplete="organization" /></div>}
        <div className="space-y-1.5"><Label htmlFor="email">Registered email</Label><Input id="email" type="email" required maxLength={255} value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} autoComplete="email" /></div>
        <div className="space-y-1.5"><div className="flex justify-between"><Label htmlFor="pw">Password</Label><Link to="/forgot-password" className="text-xs text-primary hover:underline">Forgot password?</Link></div><Input id="pw" type="password" required value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} autoComplete="current-password" /></div>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} /> Remember me on this device</label>
        <Button type="submit" className="w-full" disabled={busy}>{busy ? <Loader2 className="size-4 animate-spin" /> : <Lock className="size-4" />} Secure sign-in</Button>
      </form>
      <p className="mt-5 text-center text-sm text-muted-foreground">New company? <Link to="/register" className="font-medium text-primary hover:underline">Register your company</Link></p>
      <p className="mt-2 text-center text-sm text-muted-foreground">Got an invitation? Open the link in your email to set your password.</p>
      {!hostCo && <DemoLoginCards compact />}
      </div>
    </AuthCard>
  );
}
