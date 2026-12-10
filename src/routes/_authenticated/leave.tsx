import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Inp, Lbl, Notice, PageHeader, Panel, Sel, Tag } from "@/components/kit";
import { todayISO, useHR } from "@/lib/hr-store";
import { addDays, creditBalance, DEFAULT_LEAVE_POLICY, leaveConflict, leaveDays, LEAVE_TYPES, type Leave, type LeaveType } from "@/lib/hr-logic";
import { useLeaveData, useRefreshLeave } from "@/lib/leave-db";
import { useMyRoles } from "@/hooks/use-my-roles";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/_authenticated/leave")({
  head: () => ({ meta: [{ title: "Leave Management — WORKVUE" }, { name: "description", content: "Monthly leave credits, statutory leave, approvals and calendar." }, { property: "og:title", content: "Leave Management — WORKVUE" }, { property: "og:description", content: "Monthly leave credits, approvals and calendar." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: LeavePage,
});
const LABEL: Record<LeaveType, string> = { Paid: "Paid (monthly credit)", Unpaid: "Unpaid (deducted in payroll)", Maternity: "Statutory — maternity" };

function LeavePage() {
  const st = useHR(); const q = useLeaveData(); const refresh = useRefreshLeave(); const me = useMyRoles();
  const T = todayISO(); const policy = q.data?.policy ?? DEFAULT_LEAVE_POLICY;
  const active = st.employees.filter((e) => e.status === "Active");
  const choices = me.isStaff ? active : active.filter((e) => e.id === me.employeeId);
  const [f, setF] = useState({ empId: "", type: "Paid" as LeaveType, from: addDays(T, 1), to: addDays(T, 1), reason: "" });
  const empId = f.empId || choices[0]?.id || "";
  const emp = st.employees.find((e) => e.id === empId);
  const name = (id: string) => st.employees.find((e) => e.id === id)?.name ?? id;
  const ctx = (id: string) => ({ policy, joiningDate: st.employees.find((e) => e.id === id)?.joiningDate ?? "2000-01-01" });
  const bal = emp ? creditBalance({ policy, joiningDate: emp.joiningDate, asOf: f.from, leaves: st.leaves, empId, includePending: true }) : null;
  const apply = async () => {
    if (!emp) return;
    if (f.reason.trim().length < 3) { toast.error("Please add a reason."); return; }
    const pendingPlusApproved = st.leaves.map((l) => (l.status === "Pending" && l.type === "Paid" ? { ...l, status: "Approved" as const } : l));
    const err = leaveConflict(f.type === "Paid" ? pendingPlusApproved : st.leaves, { id: "new", empId, type: f.type, from: f.from, to: f.to }, ctx(empId));
    if (err) { toast.error(err); return; }
    const { data: co } = await supabase.from("companies").select("id").maybeSingle();
    if (!co) { toast.error("No company found for your account."); return; }
    const { error } = await supabase.from("leave_requests").insert({ company_id: co.id, employee_id: empId, leave_type: f.type, from_date: f.from, to_date: f.to, reason: f.reason.trim() });
    if (error) { toast.error(error.message); return; }
    toast.success("Leave request submitted for approval"); setF({ ...f, reason: "" }); refresh();
  };
  const decide = async (l: Leave, status: "Approved" | "Rejected") => {
    if (status === "Approved") { const err = leaveConflict(st.leaves, l, ctx(l.empId)); if (err) { toast.error(err); return; } }
    const { data: u } = await supabase.auth.getUser();
    const { error } = await supabase.from("leave_requests").update({ status, reviewed_by: u.user?.id ?? null, reviewed_at: new Date().toISOString() }).eq("id", l.id);
    if (error) { toast.error(error.message); return; }
    toast.success(`Leave ${status.toLowerCase()}`); refresh();
  };
  const savePolicy = async (expiry: "month" | "year") => {
    const { data: co } = await supabase.from("companies").select("id").maybeSingle(); if (!co) return;
    const { error } = await supabase.from("leave_policies").update({ expiry, updated_at: new Date().toISOString() }).eq("company_id", co.id);
    if (error) toast.error(error.message); else { toast.success("Leave policy updated"); refresh(); }
  };
  const days = Array.from({ length: 14 }, (_, i) => addDays(T, i));
  const approved = st.leaves.filter((l) => l.status === "Approved" && l.to >= T && l.from <= days[13]!);
  const visible = me.isStaff ? st.leaves : st.leaves.filter((l) => l.empId === me.employeeId);
  const sorted = [...visible].sort((a, b) => Number(b.status === "Pending") - Number(a.status === "Pending") || b.from.localeCompare(a.from));
  const n = f.to >= f.from ? leaveDays({ type: f.type, from: f.from, to: f.to }) : 0;
  return (
    <div className="space-y-5">
      <PageHeader title="Leave Management" desc={`${st.leaves.filter((l) => l.status === "Pending").length} pending approvals`} />
      <div className="grid gap-4 lg:grid-cols-3">
        <Panel title="Leave policy (fictional — POL-LV-01)">
          <ul className="space-y-1 text-sm">
            <li className="flex justify-between"><span>Paid leave credit</span><b>{policy.monthlyCredit} days / month</b></li>
            <li className="flex justify-between"><span>Unused credit expires</span><b>{policy.expiry === "month" ? "End of each month" : "End of each year"}</b></li>
            <li className="flex justify-between"><span>Statutory maternity</span><b>up to {policy.maternityDays} days</b></li>
          </ul>
          <p className="mt-3 text-xs text-muted-foreground">No carry-forward. Statutory leave is tracked separately and does not use credit. Approved unpaid leave is deducted in payroll (illustrative). Paid/unpaid days exclude Sundays.</p>
          {me.isHR && <div className="mt-3"><Lbl label="Unused credit expires (HR Admin)"><Sel value={policy.expiry} onChange={(e) => savePolicy(e.target.value as "month" | "year")} options={[["month", "End of each month"], ["year", "End of each year"]]} /></Lbl></div>}
        </Panel>
        <Panel title="Apply for leave" className="lg:col-span-2">
          {!choices.length ? <Notice>Your account isn't linked to an employee record yet. Ask HR to link it from your profile.</Notice> : <div className="grid gap-3 sm:grid-cols-2">
            <Lbl label="Employee"><Sel value={empId} disabled={!me.isStaff} onChange={(e) => setF({ ...f, empId: e.target.value })} options={choices.map((e) => [e.id, e.name] as [string, string])} /></Lbl>
            <Lbl label="Type"><Sel value={f.type} onChange={(e) => setF({ ...f, type: e.target.value as LeaveType })} options={LEAVE_TYPES.map((t) => [t, LABEL[t]] as [string, string])} /></Lbl>
            <Lbl label="From"><Inp type="date" value={f.from} onChange={(e) => setF({ ...f, from: e.target.value, to: e.target.value > f.to ? e.target.value : f.to })} /></Lbl>
            <Lbl label="To"><Inp type="date" value={f.to} min={f.from} onChange={(e) => setF({ ...f, to: e.target.value })} /></Lbl>
            <Lbl label="Reason"><Inp value={f.reason} onChange={(e) => setF({ ...f, reason: e.target.value })} /></Lbl>
            <div className="flex items-end"><Button onClick={apply} className="w-full">Submit request ({n} day{n === 1 ? "" : "s"})</Button></div>
            {bal && f.type === "Paid" && <p className="text-xs text-muted-foreground sm:col-span-2">Paid credit for {f.from.slice(0, 7)}: <b>{bal.credited}</b> credited, <b>{bal.used}</b> used or pending, <b>{bal.available}</b> available until {bal.periodEnd}.</p>}
          </div>}
        </Panel>
      </div>
      <Panel title="Leave calendar — next 14 days" className="overflow-x-auto">
        <table className="min-w-[760px] text-xs">
          <thead><tr><th className="w-40 text-left font-medium text-muted-foreground">Employee</th>{days.map((d) => <th key={d} className="px-1 font-medium text-muted-foreground">{d.slice(8)}</th>)}</tr></thead>
          <tbody>{[...new Set(approved.map((l) => l.empId))].map((id) => (
            <tr key={id}><td className="py-1 pr-2">{name(id)}</td>{days.map((d) => { const l = approved.find((x) => x.empId === id && x.from <= d && d <= x.to); return <td key={d} className="px-0.5 py-1"><div title={l?.type} className={`h-5 rounded ${l ? (l.type === "Paid" ? "bg-accent" : l.type === "Unpaid" ? "bg-warning" : "bg-primary") : "bg-muted"}`} /></td>; })}</tr>))}
            {!approved.length && <tr><td colSpan={15} className="py-4 text-muted-foreground">No approved leave in this window.</td></tr>}</tbody>
        </table>
        <p className="mt-2 text-xs text-muted-foreground">Teal: paid · Amber: unpaid · Navy: statutory</p>
      </Panel>
      <Panel title={me.isStaff ? "Requests" : "My leave history"} className="overflow-x-auto p-0 md:p-0">
        <table className="w-full min-w-[680px] text-sm">
          <thead className="bg-muted/60 text-left text-xs text-muted-foreground"><tr>{["Employee", "Type", "Dates", "Days", "Reason", "Status", ""].map((h) => <th key={h} className="px-4 py-2.5 font-medium">{h}</th>)}</tr></thead>
          <tbody className="divide-y">{sorted.map((l) => (
            <tr key={l.id}><td className="px-4 py-2 font-medium">{name(l.empId)}</td><td className="px-4 py-2">{l.type}</td><td className="px-4 py-2">{l.from} → {l.to}</td><td className="px-4 py-2">{leaveDays(l)}</td><td className="px-4 py-2">{l.reason}</td><td className="px-4 py-2"><Tag>{l.status}</Tag></td>
              <td className="whitespace-nowrap px-4 py-2 text-right">{l.status === "Pending" && me.isStaff && <><Button size="sm" onClick={() => decide(l, "Approved")}>Approve</Button> <Button size="sm" variant="outline" onClick={() => decide(l, "Rejected")}>Reject</Button></>}</td></tr>))}
            {!sorted.length && <tr><td colSpan={7} className="px-4 py-4 text-muted-foreground">No leave records.</td></tr>}</tbody>
        </table>
      </Panel>
    </div>
  );
}
