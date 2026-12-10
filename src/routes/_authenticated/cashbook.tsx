import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Inp, Lbl, PageHeader, Panel, Sel, Tag } from "@/components/kit";
import { supabase } from "@/integrations/supabase/client";
import { useMyRoles } from "@/hooks/use-my-roles";
import { useCompany } from "@/hooks/use-workspace";
import { useHR, todayISO } from "@/lib/hr-store";
import { cashBalance } from "@/lib/billing";

export const Route = createFileRoute("/_authenticated/cashbook")({
  head: () => ({ meta: [{ property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }, { title: "Employee Cash Book — WORKVUE" }, { name: "description", content: "Monthly cash advances, settled expenses, returns, carry-forward and reconciliation." }, { property: "og:title", content: "Employee Cash Book — WORKVUE" }, { property: "og:description", content: "Advance ledger per employee." }] }),
  component: CashBook,
});

const inr = (n: number) => `₹${Number(n).toLocaleString("en-IN")}`;
const LABEL: Record<string, string> = { advance: "Advance", top_up: "Top-up", carry_forward: "Carried forward", expense: "Settled expense", return: "Cash returned" };

function CashBook() {
  const me = useMyRoles(); const st = useHR(); const co = useCompany().data; const qc = useQueryClient();
  const canManage = me.isHR || me.roles.includes("finance_manager");
  const [emp, setEmp] = useState<string>(""); const [month, setMonth] = useState(todayISO().slice(0, 7));
  const target = canManage || me.isStaff ? (emp || me.employeeId || st.employees[0]?.id || "") : (me.employeeId ?? "");
  const settings = useQuery({ queryKey: ["company-settings", co?.id], enabled: !!co, queryFn: async () => (await supabase.from("company_settings").select("*").eq("company_id", co!.id).maybeSingle()).data });
  const q = useQuery({ queryKey: ["cashbook", target, month], enabled: !!target, queryFn: async () => {
    const [e, p] = await Promise.all([
      supabase.from("cashbook_entries").select("*").eq("employee_id", target).eq("month", month).order("entry_date"),
      supabase.from("cashbook_periods").select("*").eq("employee_id", target).order("month", { ascending: false }),
    ]);
    return { entries: e.data ?? [], periods: p.data ?? [] };
  } });
  const entries = q.data?.entries ?? []; const bal = cashBalance(entries);
  const locked = (q.data?.periods ?? []).some((p) => p.month === month);
  const [kind, setKind] = useState("advance"); const [amt, setAmt] = useState(""); const [note, setNote] = useState("");
  const refresh = () => qc.invalidateQueries({ queryKey: ["cashbook"] });
  const add = async () => {
    const amount = Number(amt);
    if (!(amount > 0)) { toast.error("Enter a positive amount"); return; }
    if (kind === "return" && amount > bal.closing) { toast.error("Return is more than the balance in hand"); return; }
    const { data: u } = await supabase.auth.getUser();
    const { error } = await supabase.from("cashbook_entries").insert({ company_id: co!.id, employee_id: target, month, entry_date: month === todayISO().slice(0, 7) ? todayISO() : `${month}-01`, kind, amount, note: note.slice(0, 300), created_by: u.user!.id });
    if (error) { toast.error(error.message); return; }
    toast.success("Entry recorded"); setAmt(""); setNote(""); refresh();
  };
  const reconcile = async (fresh: boolean) => {
    if (!confirm(`Close ${month} for ${target}? The month will be locked and the closing balance carried forward.`)) return;
    const { data, error } = await supabase.rpc("cashbook_reconcile", { _employee: target, _month: month, _fresh_advance: fresh });
    if (error) { toast.error(error.message); return; }
    toast.success(`Reconciled. Closing balance ${inr(Number(data))} carried forward.`); refresh();
  };
  if (!target) return <Panel title="Employee Cash Book"><p className="text-sm text-muted-foreground">Your account isn't linked to an employee record yet. Ask HR to link it.</p></Panel>;
  return (
    <div className="space-y-5">
      <PageHeader title="Employee Cash Book" desc={`Monthly advance: ${inr(Number(settings.data?.monthly_advance ?? 5000))} (set per company in Settings)`}>
        {(canManage || me.isStaff) && <Sel value={target} onChange={(e) => setEmp(e.target.value)} options={st.employees.filter((e) => e.status === "Active").map((e) => [e.id, `${e.id} · ${e.name}`] as [string, string])} />}
        <Inp type="month" value={month} onChange={(e) => setMonth(e.target.value)} className="w-40" />
      </PageHeader>
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl border bg-card p-4"><div className="font-display text-2xl font-extrabold">{inr(bal.credits)}</div><div className="text-xs text-muted-foreground">Advances, top-ups & carried forward</div></div>
        <div className="rounded-xl border bg-card p-4"><div className="font-display text-2xl font-extrabold">{inr(bal.debits)}</div><div className="text-xs text-muted-foreground">Settled expenses & returns</div></div>
        <div className="rounded-xl border bg-card p-4"><div className="font-display text-2xl font-extrabold">{inr(bal.closing)}</div><div className="text-xs text-muted-foreground">{locked ? "Closing balance (reconciled)" : "Balance in hand"}</div></div>
      </div>
      <Panel title={`Ledger · ${month}`} action={locked ? <Tag>Reconciled</Tag> : undefined}>
        <table className="w-full text-sm"><thead className="text-left text-xs text-muted-foreground"><tr><th className="p-2">Date</th><th className="p-2">Type</th><th className="p-2">Note</th><th className="p-2 text-right">In</th><th className="p-2 text-right">Out</th></tr></thead>
          <tbody>{entries.map((e) => { const credit = ["advance", "top_up", "carry_forward"].includes(e.kind); return <tr key={e.id} className="border-t"><td className="p-2">{e.entry_date}</td><td className="p-2">{LABEL[e.kind]}</td><td className="p-2 text-muted-foreground">{e.note}</td><td className="p-2 text-right">{credit ? inr(e.amount) : ""}</td><td className="p-2 text-right">{credit ? "" : inr(e.amount)}</td></tr>; })}</tbody></table>
        {!entries.length && <p className="p-2 text-sm text-muted-foreground">No entries this month.</p>}
      </Panel>
      {canManage && !locked && (
        <Panel title="Record cash movement">
          <div className="grid gap-3 sm:grid-cols-4">
            <Lbl label="Type"><Sel value={kind} onChange={(e) => setKind(e.target.value)} options={[["advance", "Advance issued"], ["top_up", "Top-up"], ["return", "Cash returned"]]} /></Lbl>
            <Lbl label="Amount (₹)"><Inp type="number" min="1" value={amt} onChange={(e) => setAmt(e.target.value)} /></Lbl>
            <Lbl label="Note"><Inp maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} /></Lbl>
            <div className="flex items-end"><Button onClick={add}>Record</Button></div>
          </div>
          <p className="mt-2 text-xs text-muted-foreground">Expenses enter only when Finance settles an approved claim "from cash advance" — each claim can be deducted once.</p>
          <div className="mt-4 flex flex-wrap gap-2 border-t pt-4">
            <Button variant="secondary" onClick={() => reconcile(true)}>Reconcile month & issue fresh advance</Button>
            <Button variant="outline" onClick={() => reconcile(false)}>Reconcile month only</Button>
          </div>
          <p className="mt-2 text-xs text-muted-foreground">Fresh advance tops the next month up to the monthly advance limit, after the carried-forward balance.</p>
        </Panel>
      )}
      <Panel title="Reconciliation history">
        {(q.data?.periods ?? []).map((p) => <div key={p.month} className="flex justify-between border-t py-2 text-sm"><span>{p.month}</span><span>In {inr(p.credits)} · Out {inr(p.debits)} · Closing <b>{inr(p.closing)}</b></span></div>)}
        {!(q.data?.periods ?? []).length && <p className="text-sm text-muted-foreground">No months closed yet.</p>}
      </Panel>
    </div>
  );
}
