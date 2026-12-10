import { createFileRoute, Link } from "@tanstack/react-router";
import { ModuleGate } from "@/components/module-gate";
import { BookOpen, CalendarCheck, CalendarOff, FileText, Receipt, Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHeader, Panel } from "@/components/kit";
import { Sensitive } from "@/components/protect";
import { useMyRoles } from "@/hooks/use-my-roles";
import { useHR } from "@/lib/hr-store";
import { payroll } from "@/lib/hr-logic";

export const Route = createFileRoute("/_authenticated/self-service")({
  head: () => ({ meta: [{ property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }, { title: "Employee Self-Service — WORKVUE" }, { name: "description", content: "Your attendance, leave, claims, cash book, payslip and handbook." }, { property: "og:title", content: "Employee Self-Service — WORKVUE" }, { property: "og:description", content: "My HR." }] }),
  component: () => <ModuleGate module="self_service"><Self /></ModuleGate>,
});
const inr = (n: number) => "₹" + n.toLocaleString("en-IN");

function Self() {
  const me = useMyRoles(); const st = useHR();
  const emp = st.employees.find((e) => e.id === me.employeeId);
  if (!me.loading && !emp) return <Panel title="Employee Self-Service"><p className="text-sm text-muted-foreground">Your sign-in isn't linked to an employee record yet. Ask HR to link it on your employee profile.</p></Panel>;
  if (!emp) return null;
  const p = payroll(st.salaries[emp.id] ?? 0, 0);
  const tiles = [
    { t: "My attendance", d: "Check in/out and regularize", to: "/attendance" as const, icon: CalendarCheck },
    { t: "My leave", d: "Balance and requests", to: "/leave" as const, icon: CalendarOff },
    { t: "My claims", d: "Submit and track expenses", to: "/claims" as const, icon: Receipt },
    { t: "My cash book", d: "Advance and balance", to: "/cashbook" as const, icon: BookOpen },
    { t: "Handbook", d: "Company policies", to: "/documents" as const, icon: FileText },
  ];
  return (
    <div className="space-y-5">
      <PageHeader title={`Hello, ${emp.name.split(" ")[0]}`} desc={`${emp.designation} · ${emp.department} · ${emp.id}`} />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {tiles.map((x) => <Link key={x.t} to={x.to} className="rounded-xl border bg-card p-4 transition hover:border-accent"><x.icon className="size-5 text-accent" /><div className="mt-2 font-semibold">{x.t}</div><div className="text-xs text-muted-foreground">{x.d}</div></Link>)}
      </div>
      <Panel title="My payslip — illustrative" action={<Wallet className="size-4 text-muted-foreground" />}>
        <Sensitive>
          <div className="grid gap-2 text-sm sm:grid-cols-3"><div>Gross <b className="block text-lg">{inr(p.gross)}</b></div><div>Deductions <b className="block text-lg">{inr(p.deductions)}</b></div><div>Net pay <b className="block text-lg">{inr(p.net)}</b></div></div>
          <p className="mt-2 text-xs text-muted-foreground">Illustrative only — not a statutory payslip. Final figures come from HR.</p>
        </Sensitive>
        <Button asChild variant="link" className="px-0"><Link to="/employees/$id" params={{ id: emp.id }}>View my profile</Link></Button>
      </Panel>
    </div>
  );
}
