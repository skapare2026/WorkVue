import { createFileRoute, Link } from "@tanstack/react-router";
import { ModuleGate } from "@/components/module-gate";
import { CalendarCheck, CalendarOff, Receipt } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHeader, Panel } from "@/components/kit";
import { usePendingCounts } from "@/hooks/use-workspace";
import { useClaims } from "@/lib/claims-db";
import { useMyRoles } from "@/hooks/use-my-roles";

export const Route = createFileRoute("/_authenticated/approvals")({
  head: () => ({ meta: [{ property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }, { title: "Approval Centre — WORKVUE" }, { name: "description", content: "Leave, attendance regularization, LOP and claims waiting for your decision." }, { property: "og:title", content: "Approval Centre — WORKVUE" }, { property: "og:description", content: "Pending approvals." }] }),
  component: () => <ModuleGate module="approvals"><Approvals /></ModuleGate>,
});

function Approvals() {
  const c = usePendingCounts(); const me = useMyRoles(); const claims = useClaims().data?.claims ?? [];
  const tech = me.isHR || me.roles.includes("technical_manager"); const fin = me.isHR || me.roles.includes("finance_manager");
  const claimN = claims.filter((x) => (x.status === "Submitted" && tech) || ((x.status === "Verified" || x.status === "Approved") && fin)).length;
  const cards = [
    { t: "Leave requests", n: c.leave, icon: CalendarOff, to: "/leave" as const, show: me.isStaff },
    { t: "Regularization & LOP", n: c.attendance, icon: CalendarCheck, to: "/attendance" as const, show: me.isStaff },
    { t: "Expense claims", n: claimN, icon: Receipt, to: "/claims" as const, show: tech || fin },
  ].filter((x) => x.show);
  return (
    <div className="space-y-5">
      <PageHeader title="Approval Centre" desc="Everything waiting for your decision, across modules" />
      <div className="grid gap-4 md:grid-cols-3">
        {cards.map((x) => <Panel key={x.t}><x.icon className="size-5 text-accent" /><div className="mt-2 font-display text-3xl font-extrabold">{x.n}</div><p className="text-sm text-muted-foreground">{x.t} pending</p><Button asChild size="sm" className="mt-3"><Link to={x.to}>Review</Link></Button></Panel>)}
      </div>
    </div>
  );
}
