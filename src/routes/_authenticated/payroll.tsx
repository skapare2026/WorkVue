import { createFileRoute } from "@tanstack/react-router";
import { ModuleGate } from "@/components/module-gate";
import { useState } from "react";
import { Download, Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Notice, PageHeader, Panel, Sel } from "@/components/kit";
import { useAttendanceData } from "@/lib/attendance-db";
import { DEPARTMENTS, todayISO, useHR, type Employee } from "@/lib/hr-store";
import { payroll, unpaidLeaveDays } from "@/lib/hr-logic";
import { useCompany } from "@/hooks/use-workspace";

export const Route = createFileRoute("/_authenticated/payroll")({
  head: () => ({ meta: [{ property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }, { title: "Payroll Preview — WORKVUE" }, { name: "description", content: "Illustrative salary structures, net pay and payslips." }, { property: "og:title", content: "Payroll Preview — WORKVUE" }, { property: "og:description", content: "Illustrative payroll preview." }] }),
  component: () => <ModuleGate module="payroll"><Payroll /></ModuleGate>,
});
const inr = (n: number) => "₹" + n.toLocaleString("en-IN");

function Payroll() {
  const company = useCompany().data;
  const st = useHR();
  const [dept, setDept] = useState("All");
  const [sel, setSel] = useState<string | null>(null);
  if (st.role !== "HR Admin") return (
    <div className="space-y-5"><PageHeader title="Payroll Preview" />
      <Panel><div className="flex items-center gap-3 text-sm"><Lock className="size-5 text-muted-foreground" />Salary information is restricted to the HR Admin role. Switch the demo role in Settings.</div></Panel></div>
  );
  const T = todayISO();
  const monthStart = T.slice(0, 8) + "01";
  const att = useAttendanceData();
  // Only HR-approved LOP and approved unpaid leave reach payroll.
  const lop = (id: string) => (att.data?.lops ?? []).filter((l) => l.employee_id === id && l.status === "Approved" && l.work_date >= monthStart && l.work_date <= T).reduce((n, l) => n + l.days, 0) + unpaidLeaveDays(st.leaves, id, monthStart, monthStart.slice(0, 8) + "31");
  const rows = st.employees.filter((e) => e.status === "Active" && (dept === "All" || e.department === dept)).map((e) => ({ e, lopDays: lop(e.id), p: payroll(st.salaries[e.id] ?? 0, lop(e.id)) }));
  const sum = (k: "gross" | "deductions" | "net") => rows.reduce((s, r) => s + r.p[k], 0);
  const byDept = DEPARTMENTS.map((d) => ({ d, net: rows.filter((r) => r.e.department === d).reduce((s, r) => s + r.p.net, 0) }));
  const cur = rows.find((r) => r.e.id === sel) ?? rows[0];
  const month = new Date(T).toLocaleString("en-IN", { month: "long", year: "numeric" });
  return (
    <div className="space-y-5">
      <PageHeader title="Payroll Preview" desc={`${month} · month to date`}><Sel aria-label="Department" value={dept} onChange={(e) => setDept(e.target.value)} options={["All", ...DEPARTMENTS]} className="w-52" /></PageHeader>
      <Notice><b>Illustrative only.</b> These calculations are a simplified demonstration and are <b>not</b> a production-compliant Indian statutory payroll system (PF, ESI, PT and TDS rules are approximated). Loss of pay uses simulated attendance.</Notice>
      <div className="grid gap-3 sm:grid-cols-3">{(["gross", "deductions", "net"] as const).map((k) => <Panel key={k}><p className="text-xs capitalize text-muted-foreground">Total {k}</p><p className="font-display text-2xl font-bold">{inr(sum(k))}</p></Panel>)}</div>
      <div className="grid gap-4 lg:grid-cols-[1fr_360px]">
        <Panel title="Monthly payroll overview" className="overflow-x-auto p-0 md:p-0">
          <table className="w-full min-w-[640px] text-sm">
            <thead className="bg-muted/60 text-left text-xs text-muted-foreground"><tr>{["Employee", "Gross", "LOP days", "Deductions", "Net pay"].map((h) => <th key={h} className="px-4 py-2.5 font-medium">{h}</th>)}</tr></thead>
            <tbody className="divide-y">{rows.map((r) => (
              <tr key={r.e.id} onClick={() => setSel(r.e.id)} className={`cursor-pointer ${cur?.e.id === r.e.id ? "bg-accent/10" : "hover:bg-muted/40"}`}>
                <td className="px-4 py-2"><b>{r.e.name}</b><div className="text-xs text-muted-foreground">{r.e.designation}</div></td><td className="px-4 py-2">{inr(r.p.gross)}</td><td className="px-4 py-2">{r.lopDays}</td><td className="px-4 py-2">{inr(r.p.deductions)}</td><td className="px-4 py-2 font-medium">{inr(r.p.net)}</td></tr>))}</tbody>
          </table>
        </Panel>
        <div className="space-y-4">
          {cur && <Payslip e={cur.e} p={cur.p} lopDays={cur.lopDays} month={month} companyName={company?.name ?? "WORKVUE Demo Company"} />}
          <Panel title="Salary report — net by department">
            <ul className="space-y-1 text-sm">{byDept.filter((x) => x.net).map((x) => <li key={x.d} className="flex justify-between"><span>{x.d}</span><b>{inr(x.net)}</b></li>)}</ul>
            <Button variant="outline" size="sm" className="mt-3" onClick={() => download(`salary-report-${T.slice(0, 7)}.csv`, "text/csv", ["Employee ID,Name,Department,Gross,Deductions,Net", ...rows.map((r) => [r.e.id, r.e.name, r.e.department, r.p.gross, r.p.deductions, r.p.net].map(csvCell).join(","))].join("\n"))}><Download /> Download CSV</Button>
          </Panel>
        </div>
      </div>
    </div>
  );
}

function esc(v: unknown) { return String(v).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!); }
function csvCell(v: unknown) { if (typeof v === "number") return String(v); let t = String(v ?? ""); if (/^[=+\-@\t\r]/.test(t)) t = "'" + t; return /[",\n\r]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t; }
function download(name: string, type: string, body: string) {
  const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([body], { type })); a.download = name; a.click(); URL.revokeObjectURL(a.href);
}

function Payslip({ e, p, lopDays, month, companyName }: { e: Employee; p: ReturnType<typeof payroll>; lopDays: number; month: string; companyName: string }) {
  const earn: [string, number][] = [["Basic", p.basic], ["HRA", p.hra], ["Conveyance", p.conveyance], ["Special allowance", p.special]];
  const ded: [string, number][] = [["Provident fund (illustrative)", p.pf], ["Professional tax (illustrative)", p.pt], ["TDS (illustrative 5%)", p.tds], [`Loss of pay (${lopDays} d)`, p.lop]];
  const html = `<html><body style="font-family:sans-serif;max-width:640px;margin:40px auto"><h2>${esc(companyName)} — Sample Payslip</h2><p><b>SAMPLE / ILLUSTRATIVE — NOT A STATUTORY PAYSLIP</b></p><p>${esc(e.name)} (${esc(e.id)}) · ${esc(e.designation)} · ${esc(month)}</p><h3>Earnings</h3>${earn.map(([k, v]) => `<div>${k}: ₹${v}</div>`).join("")}<h3>Deductions</h3>${ded.map(([k, v]) => `<div>${k}: ₹${v}</div>`).join("")}<h3>Net pay: ₹${p.net}</h3><p style="color:#888">Generated by WORKVUE demo. Fictional data.</p></body></html>`;
  return (
    <Panel title={`Payslip — ${e.name}`}>
      <div className="grid grid-cols-2 gap-4 text-xs">
        <div><p className="mb-1 font-semibold">Earnings</p>{earn.map(([k, v]) => <div key={k} className="flex justify-between"><span>{k}</span><span>{inr(v)}</span></div>)}</div>
        <div><p className="mb-1 font-semibold">Deductions</p>{ded.map(([k, v]) => <div key={k} className="flex justify-between gap-1"><span>{k}</span><span>{inr(v)}</span></div>)}</div>
      </div>
      <div className="mt-3 flex justify-between border-t pt-2 text-sm"><span>Net pay</span><b>{inr(p.net)}</b></div>
      <Button size="sm" className="mt-3" onClick={() => download(`payslip-${e.id}.html`, "text/html", html)}><Download /> Download sample payslip</Button>
    </Panel>
  );
}
