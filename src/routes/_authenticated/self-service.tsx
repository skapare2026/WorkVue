import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ModuleGate } from "@/components/module-gate";
import { BookOpen, CalendarCheck, CalendarOff, FileText, Megaphone, Receipt, Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHeader, Panel } from "@/components/kit";
import { Sensitive } from "@/components/protect";
import { NativeGpsAvailability } from "@/components/native-gps-availability";
import { supabase } from "@/integrations/supabase/client";
import { ownEmployee } from "@/lib/ess-access";
import { useHR } from "@/lib/hr-store";
import { payroll } from "@/lib/hr-logic";

export const Route = createFileRoute("/_authenticated/self-service")({
  head: () => ({ meta: [{ property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }, { title: "Employee Self-Service — WORKVUE" }, { name: "description", content: "Your attendance, leave, claims, cash book, payslip and handbook." }, { property: "og:title", content: "Employee Self-Service — WORKVUE" }, { property: "og:description", content: "My HR." }] }),
  component: () => <ModuleGate module="self_service"><Self /></ModuleGate>,
});
const inr = (n: number) => "₹" + n.toLocaleString("en-IN");

function Self() {
  const st = useHR();
  const profile = useQuery({ queryKey: ["my-employee-profile"], queryFn: async () => {
    const { data, error } = await supabase.rpc("my_employee_profile");
    if (error) throw error;
    return ownEmployee(data);
  } });
  if (profile.isLoading) return <Panel title="Employee Self-Service"><p className="text-sm text-muted-foreground">Loading your employee profile…</p></Panel>;
  if (profile.isError) return <Panel title="Employee Self-Service"><p className="text-sm text-destructive">Your employee profile could not be loaded. This is not a missing-link confirmation.</p><Button className="mt-3" size="sm" variant="outline" onClick={() => void profile.refetch()}>Try again</Button></Panel>;
  const emp = profile.data;
  if (!emp) return <Panel title="Employee Self-Service"><p className="text-sm text-muted-foreground">Your sign-in is not linked to an employee record. Ask HR to link it from Employees → ESS Access Management or your employee profile.</p></Panel>;
  const p = payroll(st.salaries[emp.id] ?? 0, 0);
  const tiles = [
    { t: "My attendance", d: "GPS check-in/out and regularization", to: "/attendance" as const, icon: CalendarCheck },
    { t: "My leave", d: "Balance and requests", to: "/leave" as const, icon: CalendarOff },
    { t: "My claims", d: "Camera receipts and expense tracking", to: "/claims" as const, icon: Receipt },
    { t: "My cash book", d: "Advance and balance", to: "/cashbook" as const, icon: BookOpen },
    { t: "Notifications", d: "Company news and work updates", to: "/announcements" as const, icon: Megaphone },
    { t: "Handbook", d: "Company policies", to: "/documents" as const, icon: FileText },
  ];
  return (
    <div className="space-y-5">
      <PageHeader title={`Hello, ${emp.name.split(" ")[0]}`} desc={`${emp.designation} · ${emp.department} · ${emp.id}`} />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {tiles.map((x) => <Link key={x.t} to={x.to} className="rounded-xl border bg-card p-4 transition hover:border-accent"><x.icon className="size-5 text-accent" /><div className="mt-2 font-semibold">{x.t}</div><div className="text-xs text-muted-foreground">{x.d}</div></Link>)}
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="My payslip — illustrative" action={<Wallet className="size-4 text-muted-foreground" />}>
          <Sensitive>
            <div className="grid gap-2 text-sm sm:grid-cols-3"><div>Gross <b className="block text-lg">{inr(p.gross)}</b></div><div>Deductions <b className="block text-lg">{inr(p.deductions)}</b></div><div>Net pay <b className="block text-lg">{inr(p.net)}</b></div></div>
            <p className="mt-2 text-xs text-muted-foreground">Illustrative only — not a statutory payslip. Final figures come from HR.</p>
          </Sensitive>
          <Button asChild variant="link" className="px-0"><Link to="/employees/$id" params={{ id: emp.id }}>View my profile</Link></Button>
        </Panel>
        <Panel title="Location & device"><NativeGpsAvailability /></Panel>
      </div>
    </div>
  );
}
