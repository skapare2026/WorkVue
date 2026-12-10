import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { MoreHorizontal, AlertTriangle, LoaderCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Inp, Lbl, Panel, Tag } from "@/components/kit";
import { companyDetails, deleteCompany, exportCompanyData, lifecycleAction, platformAuditLog, updateCompany } from "@/lib/company-admin.functions";
import { DEFAULT_RECOVERY_DAYS, canRestore, canSubmitCompanyDeletion, deletionBlockers } from "@/lib/company-lifecycle";

export type LifecycleCo = { id: string; name: string; company_code: string; status: string; is_demo: boolean; recovery_until?: string | null; archive_reason?: string | null };
type Mode = "view" | "edit" | "archive" | "delete" | null;

function useRefreshAll() { const qc = useQueryClient(); return () => Promise.all([qc.invalidateQueries({ queryKey: ["admin-overview"] }), qc.invalidateQueries({ queryKey: ["platform-audit"] }), qc.invalidateQueries({ queryKey: ["company-details"] })]); }

function useExport() {
  const run = useServerFn(exportCompanyData);
  return async (co: LifecycleCo) => {
    try {
      const json = await run({ data: { companyId: co.id } });
      const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([json], { type: "application/json" }));
      a.download = `${co.company_code}-export-${new Date().toISOString().slice(0, 10)}.json`; a.click();
      toast.success("Company data exported");
    } catch (e) { toast.error(e instanceof Error ? e.message : "Export failed"); }
  };
}

export function CompanyActions({ company, onManage }: { company: LifecycleCo; onManage: () => void }) {
  const [mode, setMode] = useState<Mode>(null);
  const act = useServerFn(lifecycleAction); const refresh = useRefreshAll(); const exp = useExport();
  const archived = company.status === "archived";
  const run = async (action: "activate" | "suspend" | "restore" | "reset_demo", label: string) => {
    if (action === "reset_demo" && !window.confirm("Clear attendance, leave, claims, cash book and GPS activity for this demo company? Employees and settings stay.")) return;
    try { await act({ data: { companyId: company.id, action } }); await refresh(); toast.success(label); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Action failed"); }
  };
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild><Button size="sm" variant="outline" aria-label={`Actions for ${company.name}`}>Actions <MoreHorizontal /></Button></DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onSelect={() => setMode("view")}>View Company</DropdownMenuItem>
          <DropdownMenuItem disabled={archived} onSelect={() => setMode("edit")}>Edit Company</DropdownMenuItem>
          <DropdownMenuItem disabled={archived} onSelect={onManage}>Manage Subscription</DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem disabled={archived || company.is_demo || company.status === "active"} onSelect={() => run("activate", "Company activated")}>Activate Company</DropdownMenuItem>
          <DropdownMenuItem disabled={archived || company.is_demo || company.status === "suspended"} onSelect={() => run("suspend", "Company suspended")}>Suspend Company</DropdownMenuItem>
          <DropdownMenuItem disabled={archived || company.is_demo} onSelect={() => setMode("archive")}>Archive Company</DropdownMenuItem>
          <DropdownMenuItem disabled={!canRestore(company.status, company.recovery_until ?? null)} onSelect={() => run("restore", "Company restored")}>Restore Company</DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem onSelect={() => exp(company)}>Export Company Data</DropdownMenuItem>
          <DropdownMenuItem disabled={!company.is_demo} onSelect={() => run("reset_demo", "Demo data reset")}>Reset Demo Data</DropdownMenuItem>
          <DropdownMenuItem disabled={company.is_demo} className="text-destructive" onSelect={() => setMode("delete")}>Permanently Delete Company</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      {mode === "view" && <ViewDialog company={company} onClose={() => setMode(null)} />}
      {mode === "edit" && <EditDialog company={company} onClose={() => setMode(null)} />}
      {mode === "archive" && <ArchiveDialog company={company} onClose={() => setMode(null)} />}
      {mode === "delete" && <DeleteDialog company={company} onClose={() => setMode(null)} />}
    </>
  );
}

function useDetails(id: string) {
  const fetch = useServerFn(companyDetails);
  return useQuery({ queryKey: ["company-details", id], queryFn: () => fetch({ data: { companyId: id } }) });
}
const LABELS: Record<string, string> = { employees: "Employees", user_roles: "Admins & user access", attendance_records: "Attendance", leave_requests: "Leave requests", regularization_requests: "Regularizations", lop_proposals: "LOP proposals", claims: "Claims", cashbook_entries: "Cash book entries", location_points: "GPS points", tracking_sessions: "Tracking sessions", gps_devices: "GPS devices", geofences: "Geofences", company_invitations: "Invitations", company_domains: "Subdomains", billing_invoices: "Invoices", support_tickets: "Support tickets" };
function Counts({ counts }: { counts: Record<string, number> }) {
  return <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-sm sm:grid-cols-3">{Object.entries(counts).map(([k, v]) => <div key={k} className="flex justify-between border-b py-1"><span className="text-muted-foreground">{LABELS[k] ?? k}</span><b>{v}</b></div>)}</div>;
}

function ViewDialog({ company, onClose }: { company: LifecycleCo; onClose: () => void }) {
  const q = useDetails(company.id); const c = q.data?.company;
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}><DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
      <DialogHeader><DialogTitle>{company.name}</DialogTitle></DialogHeader>
      {!q.data ? <p className="text-sm text-muted-foreground">Loading…</p> : <div className="space-y-3 text-sm">
        <div className="grid gap-1 sm:grid-cols-2">
          {([["Company code", c?.["company_code"]], ["Status", c?.["status"]], ["Web address name", c?.["slug"]], ["Contact email", c?.["contact_email"]], ["GSTIN", c?.["gstin"]], ["Industry", c?.["industry"]], ["Address", c?.["address"]], ["Plan", q.data.subscription?.["plan"]], ["Subscription", q.data.subscription?.["status"]], ["Renewal", q.data.subscription?.["renewal_date"]], ["Unpaid invoices", String(q.data.unpaidInvoices)], ["Recoverable until", c?.["recovery_until"] ? String(c["recovery_until"]).slice(0, 10) : null]] as const).map(([k, v]) => <div key={k}><span className="text-muted-foreground">{k}: </span>{v === null || v === undefined || v === "" ? "—" : String(v)}</div>)}
        </div>
        <Counts counts={q.data.counts} />
      </div>}
    </DialogContent></Dialog>
  );
}

function EditDialog({ company, onClose }: { company: LifecycleCo; onClose: () => void }) {
  const q = useDetails(company.id); const save = useServerFn(updateCompany); const refresh = useRefreshAll();
  const [f, setF] = useState<Record<string, string> | null>(null);
  const c = q.data?.company;
  const v = f ?? (c ? { name: String(c["name"] ?? ""), contact_email: String(c["contact_email"] ?? ""), address: String(c["address"] ?? ""), gstin: String(c["gstin"] ?? ""), industry: String(c["industry"] ?? "") } : null);
  const submit = async () => { if (!v) return; try { await save({ data: { companyId: company.id, name: v["name"] ?? "", contact_email: v["contact_email"] ?? "", address: v["address"] ?? "", gstin: v["gstin"] ?? "", industry: v["industry"] ?? "" } }); await refresh(); toast.success("Company updated"); onClose(); } catch (e) { toast.error(e instanceof Error ? e.message : "Save failed"); } };
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}><DialogContent>
      <DialogHeader><DialogTitle>Edit {company.name}</DialogTitle></DialogHeader>
      {!v ? <p className="text-sm text-muted-foreground">Loading…</p> : <div className="grid gap-3">
        {([["name", "Company name"], ["contact_email", "Contact email"], ["address", "Address"], ["gstin", "GSTIN"], ["industry", "Industry"]] as const).map(([k, l]) => <Lbl key={k} label={l}><Inp value={v[k] ?? ""} onChange={(e) => setF({ ...v, [k]: e.target.value })} /></Lbl>)}
      </div>}
      <DialogFooter><Button variant="outline" onClick={onClose}>Cancel</Button><Button onClick={submit} disabled={!v}>Save</Button></DialogFooter>
    </DialogContent></Dialog>
  );
}

function ArchiveDialog({ company, onClose }: { company: LifecycleCo; onClose: () => void }) {
  const act = useServerFn(lifecycleAction); const refresh = useRefreshAll();
  const [reason, setReason] = useState(""); const [days, setDays] = useState(String(DEFAULT_RECOVERY_DAYS));
  const submit = async () => { try { await act({ data: { companyId: company.id, action: "archive", reason, recoveryDays: Number(days) || DEFAULT_RECOVERY_DAYS } }); await refresh(); toast.success("Company archived"); onClose(); } catch (e) { toast.error(e instanceof Error ? e.message : "Archive failed"); } };
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}><DialogContent>
      <DialogHeader><DialogTitle>Archive {company.name}</DialogTitle></DialogHeader>
      <p className="text-sm text-muted-foreground">Its users lose access to the workspace immediately. All records are kept and the company can be restored during the recovery period.</p>
      <Lbl label="Reason"><Inp value={reason} onChange={(e) => setReason(e.target.value)} /></Lbl>
      <Lbl label="Recovery period (days)"><Inp type="number" min="1" max="365" value={days} onChange={(e) => setDays(e.target.value)} /></Lbl>
      <DialogFooter><Button variant="outline" onClick={onClose}>Cancel</Button><Button onClick={submit} disabled={!reason.trim()}>Archive</Button></DialogFooter>
    </DialogContent></Dialog>
  );
}

function DeleteDialog({ company, onClose }: { company: LifecycleCo; onClose: () => void }) {
  const q = useDetails(company.id); const del = useServerFn(deleteCompany); const refresh = useRefreshAll(); const exp = useExport();
  const [typed, setTyped] = useState(""); const [pw, setPw] = useState(""); const [reason, setReason] = useState(""); const [busy, setBusy] = useState(false);
  const companyName = String(q.data?.company["name"] ?? company.name);
  const check = { isDemo: q.data?.company["is_demo"] === true || company.is_demo, subscriptionStatus: q.data?.subscription?.["status"] ?? null, unpaidInvoices: q.data?.unpaidInvoices ?? 0, companyName, typedName: typed };
  const checksReady = q.isSuccess && !q.isFetching;
  const blockers = q.isError ? ["Security checks could not be loaded. Close the dialog and try again."] : !checksReady ? ["Checking company eligibility…"] : deletionBlockers(check);
  const canDelete = canSubmitCompanyDeletion(check, pw, reason, checksReady, busy);
  const submit = async () => {
    if (!canDelete) return;
    setBusy(true);
    try {
      const result = await del({ data: { companyId: company.id, typedName: typed, password: pw, reason } });
      if (!result.ok) throw new Error("Deletion was not confirmed. Please try again.");
      toast.success(`${companyName} permanently deleted`);
      onClose();
      await refresh();
    } catch (e) { toast.error(e instanceof Error ? e.message : "Deletion failed"); }
    finally { setBusy(false); }
  };
  return (
    <Dialog open onOpenChange={(o) => !o && !busy && onClose()}><DialogContent aria-describedby="company-deletion-warning" aria-busy={busy} className="flex max-h-[85dvh] w-[calc(100%-2rem)] flex-col gap-0 overflow-hidden rounded-lg p-0 sm:max-w-2xl" onEscapeKeyDown={(e) => { if (busy) e.preventDefault(); }} onPointerDownOutside={(e) => { if (busy) e.preventDefault(); }}>
      <DialogHeader className="shrink-0 border-b px-4 py-4 pr-12 text-left sm:px-6"><DialogTitle className="break-words leading-snug">Permanently delete company</DialogTitle></DialogHeader>
      <div role="region" aria-label="Company deletion details" tabIndex={0} className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-4 py-4 sm:px-6">
      <div id="company-deletion-warning" className="flex gap-2 rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm"><AlertTriangle className="size-4 shrink-0 text-destructive" /><span><b>This cannot be undone.</b> Every record and uploaded file of this company is erased. Outstanding invitations and this company's access are revoked. Other companies and user accounts are not touched.</span></div>
      <Lbl label={`Type the company name exactly: ${companyName}`}><Inp aria-label="Confirm company name" autoFocus disabled={busy} autoComplete="off" value={typed} onChange={(e) => setTyped(e.target.value)} /></Lbl>
      <Lbl label="Reason"><Inp aria-label="Deletion reason" disabled={busy} maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} /></Lbl>
      <Lbl label="Your password (re-authentication)"><Inp aria-label="Your password" disabled={busy} type="password" autoComplete="current-password" value={pw} onChange={(e) => setPw(e.target.value)} /></Lbl>
      {blockers.length > 0 && <ul aria-live="polite" className="list-disc pl-5 text-xs text-destructive">{blockers.map((b) => <li key={b}>{b}</li>)}</ul>}
      <div className="text-sm"><b>{company.name}</b> · {company.company_code} · <Tag>{company.status}</Tag>{q.data?.subscription && <> · Plan {q.data.subscription["plan"]} ({q.data.subscription["status"]})</>} · Unpaid invoices: {q.data?.unpaidInvoices ?? "…"}</div>
      {q.data && <Counts counts={q.data.counts} />}
      <Button variant="outline" size="sm" disabled={busy} onClick={() => exp(company)}>Export company data first</Button>
      </div>
      <DialogFooter className="shrink-0 gap-2 border-t px-4 py-3 sm:px-6"><Button variant="outline" disabled={busy} onClick={onClose}>Cancel</Button><Button className="h-auto min-h-10 whitespace-normal" variant="destructive" disabled={!canDelete} onClick={submit}>{busy && <LoaderCircle aria-hidden="true" className="size-4 shrink-0 animate-spin motion-reduce:animate-none" />}<span role={busy ? "status" : undefined}>{busy ? "Deleting company…" : "Permanently Delete Company"}</span></Button></DialogFooter>
    </DialogContent></Dialog>
  );
}

export function PlatformAuditPanel({ names, limit }: { names: Record<string, string>; limit?: number }) {
  const fetch = useServerFn(platformAuditLog);
  const q = useQuery({ queryKey: ["platform-audit"], queryFn: () => fetch() });
  return (
    <Panel {...(limit ? { className: "border-0 p-0 shadow-none" } : { title: "Company audit trail" })}><div className="overflow-x-auto"><table className="w-full min-w-[720px] text-sm">
      <thead className="text-left text-xs text-muted-foreground"><tr>{["Date & time", "Company", "Action", "Administrator", "Reason", "Status"].map((h) => <th key={h} className="p-2">{h}</th>)}</tr></thead>
      <tbody>{(q.data ?? []).slice(0, limit ?? 200).map((r) => <tr key={r.id} className="border-t"><td className="p-2 whitespace-nowrap">{new Date(r.created_at).toLocaleString("en-IN")}</td><td className="p-2">{r.company_name} <span className="text-xs text-muted-foreground">{r.company_code}</span></td><td className="p-2">{r.action.replace(/_/g, " ")}</td><td className="p-2 font-mono text-xs">{names[r.actor_id] ?? r.actor_id.slice(0, 8)}</td><td className="p-2">{r.reason || "—"}</td><td className="p-2"><Tag>{r.status}</Tag></td></tr>)}
        {q.data && !q.data.length && <tr><td colSpan={6} className="p-4 text-center text-muted-foreground">No company actions recorded yet.</td></tr>}</tbody>
    </table></div></Panel>
  );
}
