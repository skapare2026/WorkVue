import { useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { BriefcaseBusiness, Loader2, UserRound } from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { startPrivateDemo } from "@/lib/demo.functions";
import { BrandCrest } from "@/components/brand-crest";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/demo/private")({
  validateSearch: (search) => z.object({ token: z.string().min(32).max(200) }).parse(search),
  head: () => ({ meta: [{ title: "Private Prospect Demo — WORKVUE" }, { name: "description", content: "Open your temporary private WORKVUE demonstration workspace." }, { property: "og:title", content: "WORKVUE Private Prospect Demo" }, { property: "og:description", content: "A personalized fictional demonstration environment." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: PrivateDemo,
});

function PrivateDemo() {
  const { token } = Route.useSearch();
  const start = useServerFn(startPrivateDemo);
  const nav = useNavigate();
  const qc = useQueryClient();
  const [busy, setBusy] = useState<string | null>(null);
  async function enter(role: "hr_admin" | "employee") {
    setBusy(role);
    try {
      const result = await start({ data: { token, role } });
      await supabase.auth.signOut();
      const { error } = await supabase.auth.verifyOtp({ token_hash: result.tokenHash, type: "magiclink" });
      if (error) throw error;
      qc.clear();
      await nav({ to: "/demo-workspace/$section", params: { section: "dashboard" } });
    } catch (error) { toast.error(error instanceof Error ? error.message : "Private demo unavailable"); setBusy(null); }
  }
  return <div className="flex min-h-screen items-center justify-center bg-background p-4"><div className="w-full max-w-2xl rounded-2xl border bg-card p-6 shadow-card sm:p-8">
    <BrandCrest className="size-14" /><p className="mt-4 text-xs font-semibold uppercase tracking-widest text-accent">Personalized prospect demo</p><h1 className="mt-2 font-display text-3xl font-bold">Your private WORKVUE workspace</h1><p className="mt-2 text-sm leading-6 text-muted-foreground">Choose a role to securely enter this temporary fictional environment. No password is required and no customer records are included.</p>
    <div className="mt-6 grid gap-3 sm:grid-cols-2"><Button size="lg" disabled={busy !== null} onClick={() => enter("hr_admin")}>{busy === "hr_admin" ? <Loader2 className="animate-spin" /> : <BriefcaseBusiness />} Enter as HR Administrator</Button><Button size="lg" variant="outline" disabled={busy !== null} onClick={() => enter("employee")}>{busy === "employee" ? <Loader2 className="animate-spin" /> : <UserRound />} Enter as Employee</Button></div>
    <p className="mt-5 text-xs text-muted-foreground">This link expires automatically. <Link to="/auth" className="text-primary hover:underline">Return to customer login</Link></p>
  </div></div>;
}
