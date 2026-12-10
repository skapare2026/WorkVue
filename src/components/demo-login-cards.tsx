import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ArrowRight, BriefcaseBusiness, Loader2, UserRound } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { startOneClickDemo } from "@/lib/demo.functions";
import { DEMO_ROLES, type DemoRoleKey } from "@/lib/demo-roles";
import { Button } from "@/components/ui/button";

export function DemoLoginCards({ compact = false }: { compact?: boolean }) {
  const start = useServerFn(startOneClickDemo);
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [busy, setBusy] = useState<DemoRoleKey | null>(null);

  async function enter(role: DemoRoleKey) {
    setBusy(role);
    try {
      const result = await start({ data: { role } });
      await supabase.auth.signOut();
      const { error } = await supabase.auth.verifyOtp({ token_hash: result.tokenHash, type: "magiclink" });
      if (error) throw error;
      qc.clear();
      await navigate({ to: "/demo-workspace/$section", params: { section: "dashboard" } });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "The demo could not be started");
      setBusy(null);
    }
  }

  return (
    <section aria-labelledby="explore-demo" className={compact ? "space-y-3" : "space-y-4"}>
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-accent">Explore Live Demo</p>
        <h2 id="explore-demo" className="mt-1 font-display text-xl font-bold">Step into WORKVUE. No credentials needed.</h2>
        <p className="mt-1 text-sm text-muted-foreground">A private fictional workspace is created for you and expires automatically.</p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {DEMO_ROLES.map((role) => (
          <article key={role.key} className="flex flex-col rounded-xl border bg-card p-5 shadow-card">
            <div className="mb-3 flex size-10 items-center justify-center rounded-lg bg-accent/10 text-accent">
              {role.key === "hr_admin" ? <BriefcaseBusiness className="size-5" /> : <UserRound className="size-5" />}
            </div>
            <h3 className="font-display font-bold">{role.key === "hr_admin" ? "HR Administrator Demo" : "Employee Demo"}</h3>
            <p className="mt-2 flex-1 text-sm leading-6 text-muted-foreground">{role.desc}</p>
            <Button className="mt-4 w-full" variant={role.key === "hr_admin" ? "default" : "outline"} disabled={busy !== null} onClick={() => enter(role.key)}>
              {busy === role.key ? <Loader2 className="animate-spin" /> : <ArrowRight />}
              {role.key === "hr_admin" ? "Explore HR Administrator Demo" : "Explore Employee Demo"}
            </Button>
          </article>
        ))}
      </div>
      <p className="text-xs text-muted-foreground">Fictional sample data only. Do not enter confidential or real employee information.</p>
    </section>
  );
}
