import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { FlaskConical } from "lucide-react";
import { MarketingShell, SectionTitle } from "@/components/marketing";
import { LeadForm } from "@/components/lead-form";
import { startDemo } from "@/lib/demo.functions";
import { DEMO_ROLES, type DemoRoleKey } from "@/lib/demo-roles";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/demo/")({
  head: () => ({ meta: [
    { title: "Interactive HR & Employee Demo — WORKVUE" },
    { name: "description", content: "Enter a private WORKVUE Demo Company with 35 fictional employees and interactive HR and Employee workflows." },
    { property: "og:title", content: "Try the WORKVUE live demo" },
    { property: "og:description", content: "Choose HR Administrator or Employee and explore an isolated fictional workspace." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
  ] }),
  component: Demo,
});

function Demo() {
  const [role, setRole] = useState<DemoRoleKey>("hr_admin");
  const start = useServerFn(startDemo);
  const nav = useNavigate();
  const qc = useQueryClient();
  return <MarketingShell><section className="mx-auto max-w-4xl px-4 py-16">
    <SectionTitle eyebrow="Interactive live demo" title="One company. Two perspectives. Your own private session." desc="Explore WORKVUE Demo Company with 35 fictional employees. Your changes stay isolated from other visitors and from every customer workspace." />
    <div className="mt-8 rounded-2xl border bg-card p-6 shadow-card">
      <h3 className="font-display font-bold">1. Choose a role</h3>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">{DEMO_ROLES.map((r) => <button key={r.key} type="button" onClick={() => setRole(r.key)} aria-pressed={role === r.key} className={`rounded-xl border p-4 text-left transition ${role === r.key ? "border-accent bg-accent/10 ring-2 ring-accent/30" : "hover:bg-muted"}`}><div className="font-semibold">{r.label}</div><div className="mt-1 text-sm leading-6 text-muted-foreground">{r.desc}</div></button>)}</div>
      <h3 className="mt-8 font-display font-bold">2. Tell us about you</h3>
      <p className="mt-1 text-xs text-muted-foreground">Your details are saved as a sales enquiry. They are not copied into the fictional demo records.</p>
      <div className="mt-3"><LeadForm submitLabel="Enter live demo" onSubmit={async (v) => {
        const { tokenHash } = await start({ data: { ...v, role } });
        await supabase.auth.signOut();
        const { error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type: "magiclink" });
        if (error) throw error;
        qc.clear();
        nav({ to: "/demo-workspace/$section", params: { section: "dashboard" } });
      }} /></div>
      <p className="mt-4 flex items-center gap-1.5 text-xs text-muted-foreground"><FlaskConical className="size-3.5" /> Sessions expire automatically. Never enter real employee, identity, bank or confidential information.</p>
    </div>
  </section></MarketingShell>;
}
