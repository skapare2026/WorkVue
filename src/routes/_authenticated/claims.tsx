import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Camera, Paperclip, Plus } from "lucide-react";
import { Capacitor } from "@capacitor/core";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Inp, Lbl, PageHeader, Panel, Sel, Tag } from "@/components/kit";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { useMyRoles } from "@/hooks/use-my-roles";
import { useCompany } from "@/hooks/use-workspace";
import { useHR, todayISO } from "@/lib/hr-store";
import { CLAIM_CATEGORIES, claimAction, openBill, sha256, useClaims, useRefreshClaims } from "@/lib/claims-db";

export const Route = createFileRoute("/_authenticated/claims")({
  head: () => ({ meta: [{ property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }, { title: "Claims & Reimbursements — WORKVUE" }, { name: "description", content: "Submit expense claims with bills; Technical Manager verifies, Finance approves and settles." }, { property: "og:title", content: "Claims & Reimbursements — WORKVUE" }, { property: "og:description", content: "Two-level expense approval." }] }),
  component: Claims,
});

type Claim = NonNullable<ReturnType<typeof useClaims>["data"]>["claims"][number];
const inr = (n: number) => `₹${Number(n).toLocaleString("en-IN")}`;
const STAGE: Record<string, string> = { Submitted: "Awaiting Technical Manager", Verified: "Awaiting Finance Manager", Approved: "Awaiting settlement", Rejected: "Rejected — can be resubmitted", Settled: "Settled" };

function Claims() {
  const q = useClaims(); const me = useMyRoles(); const st = useHR(); const refresh = useRefreshClaims();
  const [open, setOpen] = useState(false); const [sel, setSel] = useState<Claim | null>(null);
  const name = (id: string) => st.employees.find((e) => e.id === id)?.name ?? id;
  const all = q.data?.claims ?? [];
  const mine = all.filter((c) => c.employee_id === me.employeeId);
  const isTech = me.roles.includes("technical_manager") || me.isHR;
  const isFin = me.roles.includes("finance_manager") || me.isHR;
  const queue = all.filter((c) => (c.status === "Submitted" && isTech) || ((c.status === "Verified" || c.status === "Approved") && isFin));
  const Table = ({ rows }: { rows: Claim[] }) => (
    <div className="overflow-x-auto"><table className="w-full text-sm">
      <thead className="text-left text-xs text-muted-foreground"><tr><th className="p-2">Date</th><th className="p-2">Employee</th><th className="p-2">Claim</th><th className="p-2">Amount</th><th className="p-2">Status</th><th /></tr></thead>
      <tbody>{rows.map((c) => (
        <tr key={c.id} className="border-t"><td className="p-2">{c.expense_date}</td><td className="p-2">{name(c.employee_id)}</td><td className="p-2">{c.title}<div className="text-xs text-muted-foreground">{c.category}</div></td><td className="p-2 font-medium">{inr(c.amount)}</td><td className="p-2"><Tag>{c.status}</Tag><div className="text-xs text-muted-foreground">{STAGE[c.status]}</div></td><td className="p-2 text-right"><Button size="sm" variant="outline" onClick={() => setSel(c)}>Open</Button></td></tr>
      ))}</tbody>
    </table>{!rows.length && <p className="p-3 text-sm text-muted-foreground">{q.isLoading ? "Loading…" : "Nothing here."}</p>}</div>
  );
  return (
    <div className="space-y-5">
      <PageHeader title="Claims & Reimbursements" desc="Technical Manager verifies → Finance Manager approves → Finance settles (bank or cash book)">
        {(me.employeeId || me.isHR) && <Button onClick={() => setOpen(true)}><Plus /> New claim</Button>}
      </PageHeader>
      <div className="grid gap-3 sm:grid-cols-4">
        {(["Submitted", "Verified", "Approved", "Settled"] as const).map((s) => <div key={s} className="rounded-xl border bg-card p-4"><div className="font-display text-2xl font-extrabold">{all.filter((c) => c.status === s).length}</div><div className="text-xs text-muted-foreground">{s}</div></div>)}
      </div>
      <Tabs defaultValue={queue.length ? "queue" : "mine"}>
        <TabsList><TabsTrigger value="mine">My claims ({mine.length})</TabsTrigger>{(isTech || isFin) && <TabsTrigger value="queue">To review ({queue.length})</TabsTrigger>}{me.isStaff || isFin ? <TabsTrigger value="all">All ({all.length})</TabsTrigger> : null}<TabsTrigger value="report">Report</TabsTrigger></TabsList>
        <TabsContent value="mine"><Panel><Table rows={mine} /></Panel></TabsContent>
        <TabsContent value="queue"><Panel><Table rows={queue} /></Panel></TabsContent>
        <TabsContent value="all"><Panel><Table rows={all} /></Panel></TabsContent>
        <TabsContent value="report"><Report rows={all} name={name} /></TabsContent>
      </Tabs>
      <NewClaim open={open} onClose={() => setOpen(false)} onDone={refresh} />
      {sel && <ClaimDetail claim={all.find((c) => c.id === sel.id) ?? sel} onClose={() => setSel(null)} name={name} isTech={isTech} isFin={isFin} />}
    </div>
  );
}

function Report({ rows, name }: { rows: Claim[]; name: (id: string) => string }) {
  const by = new Map<string, { n: number; amt: number; settled: number }>();
  rows.forEach((c) => { const k = c.category; const v = by.get(k) ?? { n: 0, amt: 0, settled: 0 }; v.n++; v.amt += Number(c.amount); if (c.status === "Settled") v.settled += Number(c.amount); by.set(k, v); });
  const csv = () => {
    const body = ["date,employee,title,category,amount,status,settle_mode", ...rows.map((c) => [c.expense_date, name(c.employee_id), c.title, c.category, c.amount, c.status, c.settle_mode ?? ""].map((x) => { let v = String(x); if (/^[=+\-@\t\r]/.test(v)) v = "'" + v; return `"${v.replace(/"/g, '""')}"`; }).join(","))].join("\n");
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([body], { type: "text/csv" })); a.download = "claims-report.csv"; a.click();
  };
  return <Panel title="By category" action={<Button size="sm" variant="outline" onClick={csv}>Export CSV</Button>}>
    <table className="w-full text-sm"><thead className="text-left text-xs text-muted-foreground"><tr><th className="p-2">Category</th><th className="p-2">Claims</th><th className="p-2">Claimed</th><th className="p-2">Settled</th></tr></thead>
      <tbody>{[...by].map(([k, v]) => <tr key={k} className="border-t"><td className="p-2">{k}</td><td className="p-2">{v.n}</td><td className="p-2">{inr(v.amt)}</td><td className="p-2">{inr(v.settled)}</td></tr>)}</tbody></table>
  </Panel>;
}

function NewClaim({ open, onClose, onDone }: { open: boolean; onClose: () => void; onDone: () => void }) {
  const me = useMyRoles(); const co = useCompany().data; const st = useHR();
  const [f, setF] = useState({ emp: "", title: "", category: CLAIM_CATEGORIES[0]!, date: todayISO(), amount: "", desc: "" });
  const [file, setFile] = useState<File | null>(null); const [busy, setBusy] = useState(false);
  const [native, setNative] = useState(false);
  useEffect(() => setNative(Capacitor.isNativePlatform()), []);
  const emp = f.emp || me.employeeId || "";
  const submit = async () => {
    if (!co) return;
    const amount = Number(f.amount);
    if (!emp || !f.title.trim() || !(amount > 0)) { toast.error("Fill employee, title and a positive amount"); return; }
    if (f.date > todayISO()) { toast.error("Expense date cannot be in the future"); return; }
    setBusy(true);
    try {
      const hash = file ? await sha256(file) : null;
      const { data: u } = await supabase.auth.getUser();
      const { data: c, error } = await supabase.from("claims").insert({ company_id: co.id, employee_id: emp, title: f.title.trim().slice(0, 150), category: f.category, expense_date: f.date, amount, description: f.desc.slice(0, 2000), bill_hash: hash, submitted_by: u.user!.id }).select("id").single();
      if (error) throw error;
      if (file && hash) {
        const path = `${co.id}/${c.id}/${Date.now()}-${file.name.replace(/[^\w.-]/g, "_")}`;
        const up = await supabase.storage.from("claim-bills").upload(path, file);
        if (up.error) throw up.error;
        const fe = await supabase.from("claim_files").insert({ claim_id: c.id, company_id: co.id, path, file_name: file.name, sha256: hash });
        if (fe.error) throw fe.error;
      }
      toast.success("Claim submitted for Technical Manager verification"); onDone(); onClose(); setF({ ...f, title: "", amount: "", desc: "" }); setFile(null);
    } catch (e) { toast.error(e instanceof Error ? e.message : "Could not submit"); } finally { setBusy(false); }
  };
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[85dvh] overflow-y-auto"><DialogHeader><DialogTitle>New expense claim</DialogTitle></DialogHeader>
        <div className="grid gap-3">
          {me.isHR && <Lbl label="Employee"><Sel value={emp} onChange={(e) => setF({ ...f, emp: e.target.value })} options={[["", "Select…"], ...st.employees.filter((e) => e.status === "Active").map((e) => [e.id, `${e.id} · ${e.name}`] as [string, string])]} /></Lbl>}
          <Lbl label="Title"><Inp maxLength={150} value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} placeholder="Site visit — Greenway Mall" /></Lbl>
          <div className="grid grid-cols-2 gap-3">
            <Lbl label="Category"><Sel value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })} options={CLAIM_CATEGORIES} /></Lbl>
            <Lbl label="Expense date"><Inp type="date" max={todayISO()} value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} /></Lbl>
          </div>
          <Lbl label="Amount (₹)"><Inp type="number" min="1" step="0.01" value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} /></Lbl>
          <Lbl label="Details"><Textarea maxLength={2000} value={f.desc} onChange={(e) => setF({ ...f, desc: e.target.value })} /></Lbl>
          <Lbl label="Bill (PDF or image, max 10 MB)"><input type="file" accept="image/jpeg,image/png,image/webp,application/pdf" onChange={(e) => setFile(e.target.files?.[0] ?? null)} /></Lbl>
          {native && <Button variant="outline" disabled={busy} onClick={async () => {
            setBusy(true); try { const { takeReceipt } = await import("@/lib/native-mobile"); setFile(await takeReceipt()); } catch (e) { toast.error(e instanceof Error ? e.message : "Could not capture receipt"); } finally { setBusy(false); }
          }}><Camera />Photograph receipt</Button>}
          {native && file && <p className="truncate text-sm text-muted-foreground">{file.name}</p>}
          <p className="text-xs text-muted-foreground">The same bill or the same expense (date, amount, category) cannot be claimed twice.</p>
          <Button disabled={busy} onClick={submit}>Submit claim</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function ClaimDetail({ claim: c, onClose, name, isTech, isFin }: { claim: Claim; onClose: () => void; name: (id: string) => string; isTech: boolean; isFin: boolean }) {
  const q = useClaims(); const refresh = useRefreshClaims(); const co = useCompany().data;
  const [note, setNote] = useState(""); const [busy, setBusy] = useState(false); const [me, setMe] = useState<string | null>(null);
  useEffect(() => { void supabase.auth.getUser().then((r) => setMe(r.data.user?.id ?? null)); }, []);
  const events = (q.data?.events ?? []).filter((e) => e.claim_id === c.id);
  const files = (q.data?.files ?? []).filter((f) => f.claim_id === c.id);
  const run = async (fn: () => Promise<unknown>, ok: string) => { setBusy(true); try { await fn(); toast.success(ok); setNote(""); refresh(); } catch (e) { toast.error(e instanceof Error ? e.message : "Failed"); } finally { setBusy(false); } };
  const comment = () => run(async () => { const { error } = await supabase.from("claim_events").insert({ claim_id: c.id, company_id: co!.id, action: "comment", comment: note.trim().slice(0, 2000), actor_id: me! }); if (error) throw error; }, "Comment added");
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto"><DialogHeader><DialogTitle>{c.title}</DialogTitle></DialogHeader>
        <div className="space-y-3 text-sm">
          <div className="grid grid-cols-2 gap-2"><div><span className="text-muted-foreground">Employee:</span> {name(c.employee_id)}</div><div><span className="text-muted-foreground">Amount:</span> <b>{inr(c.amount)}</b></div><div><span className="text-muted-foreground">Date:</span> {c.expense_date}</div><div><span className="text-muted-foreground">Status:</span> <Tag>{c.status}</Tag></div></div>
          {c.description && <p className="rounded bg-muted p-2">{c.description}</p>}
          <div>{files.map((f) => <Button key={f.id} size="sm" variant="outline" onClick={() => openBill(f.path).catch((e) => toast.error(e.message))}><Paperclip /> {f.file_name}</Button>)}{!files.length && <span className="text-xs text-muted-foreground">No bill attached</span>}</div>
          <div><div className="mb-1 font-semibold">History</div><ul className="space-y-1 border-l pl-3">{events.map((e) => <li key={e.id}><span className="font-medium capitalize">{e.action}</span> · <span className="text-xs text-muted-foreground">{new Date(e.created_at).toLocaleString("en-IN")}</span>{e.comment && <div className="text-muted-foreground">{e.comment}</div>}</li>)}</ul></div>
          <Textarea placeholder="Comment or rejection reason" maxLength={2000} value={note} onChange={(e) => setNote(e.target.value)} />
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="outline" disabled={busy || !note.trim()} onClick={comment}>Comment</Button>
            {c.status === "Submitted" && isTech && <><Button size="sm" disabled={busy} onClick={() => run(() => claimAction(c.id, "verify", note), "Verified — sent to Finance")}>Verify</Button><Button size="sm" variant="destructive" disabled={busy} onClick={() => run(() => claimAction(c.id, "reject", note), "Rejected")}>Reject</Button></>}
            {c.status === "Verified" && isFin && <><Button size="sm" disabled={busy} onClick={() => run(() => claimAction(c.id, "approve", note), "Approved")}>Approve</Button><Button size="sm" variant="destructive" disabled={busy} onClick={() => run(() => claimAction(c.id, "reject", note), "Rejected")}>Reject</Button></>}
            {c.status === "Approved" && isFin && <><Button size="sm" disabled={busy} onClick={() => run(() => claimAction(c.id, "settle", note, "bank"), "Settled by bank")}>Settle — bank</Button><Button size="sm" variant="secondary" disabled={busy} onClick={() => run(() => claimAction(c.id, "settle", note, "cash_book"), "Deducted from cash book")}>Settle — from cash advance</Button></>}
            {c.status === "Rejected" && c.submitted_by === me && <Button size="sm" disabled={busy} onClick={() => run(() => claimAction(c.id, "resubmit", note), "Resubmitted")}>Resubmit</Button>}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
