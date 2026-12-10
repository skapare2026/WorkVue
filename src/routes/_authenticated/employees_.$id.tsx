import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { ArrowLeft, Pencil, Power } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Panel, Tag } from "@/components/kit";
import { EmployeeDialog } from "@/components/employee-dialog";
import { useEmployeeActions } from "@/hooks/use-employee-actions";
import { AccountLink } from "@/components/account-link";
import { buildEvaluator, useAttendanceData } from "@/lib/attendance-db";
import { hr, progressOf, todayISO, useHR } from "@/lib/hr-store";
import { addDays, creditBalance, leaveDays, DEFAULT_LEAVE_POLICY } from "@/lib/hr-logic";
import { useLeaveData } from "@/lib/leave-db";

export const Route = createFileRoute("/_authenticated/employees_/$id")({
  head: () => ({ meta: [{ property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }, { title: "Employee Profile — WORKVUE" }, { name: "description", content: "Employee profile" }, { property: "og:title", content: "Employee Profile — WORKVUE" }, { property: "og:description", content: "Employee profile" }] }),
  component: Profile,
});

function Profile() {
  const { id } = Route.useParams();
  const st = useHR();
  const act = useEmployeeActions();
  const att = useAttendanceData();
  const lv = useLeaveData();
  const [editing, setEditing] = useState(false);
  const e = st.employees.find((x) => x.id === id);
  if (!e) return <div>Employee not found. <Link to="/employees" className="text-accent">Back</Link></div>;
  const mgr = st.employees.find((x) => x.id === e.managerId);
  const reports = st.employees.filter((x) => x.managerId === e.id);
  const ob = st.onboarding[e.id];
  const fp = st.profiles.find((p) => p.empId === e.id);
  const T = todayISO();
  const ev = buildEvaluator(st, att.data, T);
  const hist = Array.from({ length: 10 }, (_, i) => addDays(T, -i));
  const rows: [string, string][] = [["Employee ID", e.id], ["Department", e.department], ["Reporting manager", mgr?.name ?? "—"], ["Joining date", e.joiningDate], ["Work location", e.location], ["Employment type", e.employmentType], ["Email", e.email], ["Contact (sample)", e.phone]];
  return (
    <div className="space-y-5">
      <Link to="/employees" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="size-4" /> Employees</Link>
      <div className="bg-hero flex flex-wrap items-center gap-4 rounded-2xl p-6 text-primary-foreground shadow-card">
        <div className="flex size-14 items-center justify-center rounded-full bg-card/20 font-display text-xl font-bold">{e.name.split(" ").map((p) => p[0]).join("").slice(0, 2)}</div>
        <div className="flex-1"><h1 className="font-display text-2xl font-bold">{e.name}</h1><p className="text-sm opacity-85">{e.designation} · {e.department}</p></div>
        <Tag>{e.status}</Tag>
        <Button variant="secondary" onClick={() => setEditing(true)}><Pencil /> Edit</Button>
        <Button variant="secondary" onClick={() => act.toggleStatus(e)}><Power /> {e.status === "Active" ? "Deactivate" : "Activate"}</Button>
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        <Panel title="Details" className="lg:col-span-2">
          <dl className="grid gap-3 sm:grid-cols-2">{rows.map(([k, v]) => <div key={k}><dt className="text-xs text-muted-foreground">{k}</dt><dd className="text-sm font-medium">{v}</dd></div>)}</dl>
        </Panel>
        <Panel title="Leave balances">
          {(() => { const b = creditBalance({ policy: lv.data?.policy ?? DEFAULT_LEAVE_POLICY, joiningDate: e.joiningDate, asOf: T, leaves: st.leaves, empId: e.id }); const sum = (t: string) => st.leaves.filter((l) => l.empId === e.id && l.type === t && l.status === "Approved" && l.from.slice(0, 4) === T.slice(0, 4)).reduce((n, l) => n + leaveDays(l), 0); return <>
            <div className="flex justify-between py-1 text-sm"><span>Paid (this month)</span><span className="font-medium">{b.available} / {b.credited}</span></div>
            <div className="flex justify-between py-1 text-sm"><span>Unpaid taken (year)</span><span className="font-medium">{sum("Unpaid")}</span></div>
            <div className="flex justify-between py-1 text-sm"><span>Statutory maternity (year)</span><span className="font-medium">{sum("Maternity")}</span></div></>; })()}
          {ob && <div className="mt-3 border-t pt-3 text-sm">Onboarding: <b>{progressOf(ob)}%</b> <Link to="/onboarding" className="text-accent">open</Link></div>}
        </Panel>
        <Panel title="Attendance — last 10 days" className="lg:col-span-2">
          <div className="flex flex-wrap gap-2">{hist.map((d) => <div key={d} className="text-center text-xs"><div className="text-muted-foreground">{d.slice(5)}</div><Tag>{ev(e.id, d).status}</Tag></div>)}</div>
        </Panel>
        <AccountLink employeeId={e.id} />
        <Panel title="Direct reports">
          {reports.length ? reports.map((r) => <Link key={r.id} to="/employees/$id" params={{ id: r.id }} className="block py-0.5 text-sm hover:text-accent">{r.name}</Link>) : <p className="text-sm text-muted-foreground">None</p>}
        </Panel>
        {fp && (
          <Panel title="Field skills & certifications" className="lg:col-span-3">
            <p className="text-sm">Region: <b>{fp.region}</b> · EV installs: <b>{fp.evInstalls}</b></p>
            <div className="mt-2 flex flex-wrap gap-1">{fp.skills.map((s) => <Tag key={s}>{s}</Tag>)}</div>
            <ul className="mt-2 text-sm">{fp.certs.map((c) => <li key={c.name}>{c.name} — expires {c.expiry}</li>)}</ul>
            <ul className="mt-2 text-sm text-muted-foreground">{st.assigns.filter((a) => a.empId === e.id).map((a) => <li key={a.id}>{a.projectId}: {a.from} → {a.to}</li>)}</ul>
          </Panel>
        )}
      </div>
      {editing && <EmployeeDialog employee={e} onClose={() => setEditing(false)} />}
    </div>
  );
}
