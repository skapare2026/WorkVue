import { useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Loader2, Lock } from "lucide-react";
import { toast } from "sonner";
import { LovableMark } from "@lovable.dev/cloud-auth-js/react";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { BrandCrest } from "@/components/brand-crest";
import { DemoLoginCards } from "@/components/demo-login-cards";
import { workspaceAvailable, workspaceIssue, type WorkspaceResolution } from "@/lib/tenant-host";

export const Route = createFileRoute("/auth")({
  head: () => ({ meta: [
    { title: "Customer Login & Live Demo — WORKVUE" },
    { name: "description", content: "Sign in to your WORKVUE customer workspace or explore private HR Admin and Employee demos." },
    { property: "og:title", content: "WORKVUE Customer Login & Live Demo" },
    { property: "og:description", content: "Secure customer sign-in and interactive role-based demonstrations." },
    { property: "og:type", content: "website" }, { property: "og:url", content: "https://www.skapare.app/auth" }, { name: "twitter:card", content: "summary" },
  ], links: [{ rel: "canonical", href: "https://www.skapare.app/auth" }] }),
  component: AuthPage,
});

function GoogleLogo() {
  return <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24"><path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z" /><path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z" /><path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z" /><path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z" /></svg>;
}

function AuthPage() {
  const navigate = useNavigate();
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  async function handleEmail(e: React.FormEvent) {
    e.preventDefault(); setBusy(true);
    try {
      if (mode === "signin") {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        if (sessionStorage.getItem("skapare-invite")) navigate({ to: "/accept-invite" }); else navigate({ to: "/dashboard" });
      } else {
        const { data, error } = await supabase.auth.signUp({ email, password, options: { emailRedirectTo: sessionStorage.getItem("skapare-invite") ? `${window.location.origin}/accept-invite?token=${sessionStorage.getItem("skapare-invite")}` : window.location.origin } });
        if (error) throw error;
        if (data.session) {
          if (sessionStorage.getItem("skapare-invite")) navigate({ to: "/accept-invite" }); else navigate({ to: "/dashboard" });
        } else { toast.success("Account created. Check your email to confirm, then sign in."); setMode("signin"); }
      }
    } catch (err) { toast.error(err instanceof Error ? err.message : "Sign-in failed"); }
    finally { setBusy(false); }
  }

  async function handleOAuth(provider: "google" | "lovable") {
    setBusy(true);
    const result = await lovable.auth.signInWithOAuth(provider, { redirect_uri: sessionStorage.getItem("skapare-invite") ? `${window.location.origin}/accept-invite` : window.location.origin });
    if (result.error) { toast.error(result.error.message ?? "Sign-in failed"); setBusy(false); return; }
    if (result.redirected) return;
    setBusy(false);
    if (sessionStorage.getItem("skapare-invite")) navigate({ to: "/accept-invite" }); else navigate({ to: "/dashboard" });
  }

  return (
    <div className="min-h-screen bg-background">
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:py-12">
        <Link to="/" className="mb-8 flex items-center justify-center gap-3"><BrandCrest className="size-12" /><span><span className="block font-display text-2xl font-extrabold">WORKVUE</span><span className="text-xs text-muted-foreground">HRMS & Workforce Management</span></span></Link>
        <div className="grid items-start gap-8 lg:grid-cols-[0.85fr_1.15fr]">
          <section className="rounded-2xl border bg-card p-6 shadow-card sm:p-8">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-accent">Customer login</p>
            <h1 className="mt-2 font-display text-2xl font-bold">Welcome back</h1>
            <p className="mt-1 text-sm text-muted-foreground">Use your work email and password. Company-code login is also available.</p>
            <form onSubmit={handleEmail} className="mt-6 space-y-4">
              <div className="space-y-1.5"><Label htmlFor="email">Work email</Label><Input id="email" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@company.com" /></div>
              <div className="space-y-1.5"><div className="flex items-center justify-between"><Label htmlFor="password">Password</Label><Link to="/forgot-password" className="text-xs font-medium text-primary hover:underline">Forgot password?</Link></div><Input id="password" type="password" required minLength={6} autoComplete={mode === "signin" ? "current-password" : "new-password"} value={password} onChange={(e) => setPassword(e.target.value)} /></div>
              <Button type="submit" className="w-full" disabled={busy}>{busy ? <Loader2 className="animate-spin" /> : <Lock />}{mode === "signin" ? "Sign In" : "Create account"}</Button>
            </form>
            <Button asChild variant="outline" className="mt-3 w-full"><Link to="/login">Use company code login</Link></Button>
            <div className="my-5 flex items-center gap-3 text-xs text-muted-foreground"><span className="h-px flex-1 bg-border" /> or <span className="h-px flex-1 bg-border" /></div>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
              <Button type="button" variant="outline" disabled={busy} onClick={() => handleOAuth("google")}><GoogleLogo /> Continue with Google</Button>
              <Button type="button" variant="outline" disabled={busy} onClick={() => handleOAuth("lovable")}><LovableMark /> Continue with Lovable</Button>
            </div>
            <p className="mt-5 text-center text-sm text-muted-foreground">{mode === "signin" ? "Need an account?" : "Already registered?"}{" "}<button type="button" className="font-medium text-primary hover:underline" onClick={() => setMode(mode === "signin" ? "signup" : "signin")}>{mode === "signin" ? "Create an account" : "Sign in"}</button></p>
            <WorkspaceFinder />
            <p className="mt-3 text-center text-xs text-muted-foreground">New company? <Link to="/register" className="text-primary hover:underline">Request registration</Link></p>
          </section>
          <div className="space-y-4"><DemoLoginCards /><Button asChild variant="outline" className="w-full"><Link to="/contact" search={{ intent: "book_demo" }}>Request Personalized Demo</Link></Button></div>
        </div>
      </div>
    </div>
  );
}

/** Sends a customer only to an active registry entry whose organization is also active. */
function WorkspaceFinder() {
  const [sub, setSub] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const go = async (e: React.FormEvent) => {
    e.preventDefault(); setMsg(null);
    const s = sub.trim().toLowerCase().replace(/\.skapare\.app$/, "");
    if (!/^[a-z0-9-]{1,42}$/.test(s)) { setMsg("Enter your company's workspace name, e.g. hr."); return; }
    setBusy(true);
    try {
      const { data, error } = await supabase.rpc("resolve_tenant_host", { _host: `${s}.skapare.app` });
      if (error) throw error;
      const resolution = data as unknown as WorkspaceResolution;
      if (workspaceAvailable(resolution)) window.location.assign(`https://${s}.skapare.app/login`);
      else setMsg(workspaceIssue(resolution.reason).description);
    } catch {
      setMsg(workspaceIssue("lookup_error").description);
    } finally { setBusy(false); }
  };
  return (
    <form onSubmit={go} className="mt-5 rounded-lg border bg-muted/40 p-3">
      <Label htmlFor="ws" className="text-xs">Go to your company workspace</Label>
      <div className="mt-1.5 flex items-center gap-2"><Input id="ws" value={sub} onChange={(e) => setSub(e.target.value)} placeholder="yourcompany" className="h-9" /><span className="text-xs text-muted-foreground">.skapare.app</span><Button type="submit" size="sm" variant="secondary" disabled={busy}>Go</Button></div>
      {msg && <p className="mt-1.5 text-xs text-destructive">{msg}</p>}
    </form>
  );
}
