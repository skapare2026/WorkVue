import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { parseSection, sectionTitle, supportContext, useSupportView, type PlatformSection, type SupportView } from "@/lib/platform-nav";
import { supportWorkspaceAccess } from "@/lib/company-admin.functions";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { toast } from "sonner";
import { Copy, Download, Eye, LogOut, ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Inp, Lbl, Notice, PageHeader, Panel, Sel, Tag } from "@/components/kit";
import { supabase } from "@/integrations/supabase/client";
import { useMyRoles } from "@/hooks/use-my-roles";
import { MODULES } from "@/lib/nav";
import { adminOverview, importEmployees, onboardCompany, reviewRegistration, setCompanyStatus, uploadLogo } from "@/lib/admin.functions";
import { daysUntil, effectiveTerms, isRecurring, monthlyCharge, needsAttention, type Plan, type Sub } from "@/lib/billing";
import { CompanyActions, PlatformAuditPanel } from "@/components/company-actions";
import { DemoAdminPanel } from "@/components/demo-admin-panel";
import { DomainAdmin } from "@/components/domain-admin";
import { PricingAdmin, type AdminAddon, type AdminLead, type AdminQuotation } from "@/components/pricing-admin";
import { AdminMfa } from "@/components/admin-mfa";
import { MySecurityPanel, StaffMfaReset } from "@/components/security-settings";
import { PlatformLegal } from "@/components/platform-legal";
import { CompanyInvitations } from "@/components/company-invitations";

export const Route = createFileRoute("/_authenticated/super-admin")({
  head: () => ({ meta: [{ property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }, { title: "Super Admin — WORKVUE" }, { name: "description", content: "Customer onboarding, subscriptions, modules, billing, renewals and support." }, { property: "og:title", content: "WORKVUE Super Admin" }, { property: "og:description", content: "Manage customer companies." }] }),
  validateSearch: (s: Record<string, unknown>): { section?: string; q?: string } => ({ ...(typeof s["section"] === "string" ? { section: s["section"] } : {}), ...(typeof s["q"] === "string" ? { q: s["q"] } : {}) }),
  component: SuperAdmin,
});

const inr = (n: number) => `₹${Math.round(n).toLocaleString("en-IN")}`;
type Ov = Awaited<ReturnType<typeof adminOverview>>;
type Co = Ov["companies"][number]; type SubRow = Ov["subs"][number];
const csvDownload = (name: string, rows: (string | number)[][]) => { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([rows.map((r) => r.map((x) => { let v = String(x); if (typeof x === "string" && /^[=+\-@\t\r]/.test(v)) v = "'" + v; return `"${v.replace(/"/g, '""')}"`; }).join(",")).join("\n")], { type: "text/csv" })); a.download = name; a.click(); };
type WorkspaceLink = { hostname: string; subdomain: string; status: string };
const workspaceLoginUrl = (w: WorkspaceLink) => `https://${w.hostname}/login`;
const inviteUrl = (t: string, workspace?: WorkspaceLink) => `${workspace?.status === "active" ? `https://${workspace.hostname}` : window.location.origin}/accept-invite?token=${t}`;

function SuperAdmin() {
  const me = useMyRoles();
  if (me.loading) return <p>Verifying platform access…</p>;
  if (!me.isPlatformStaff) return <Notice>Platform administrator access required.</Notice>;
  return <AdminMfa><VerifiedSuperAdmin /></AdminMfa>;
}

function VerifiedSuperAdmin() {
  const me = useMyRoles(); const fetchOv = useServerFn(adminOverview);
  const search = Route.useSearch(); const section = parseSection(search.section);
  const q = useQuery({ queryKey: ["admin-overview"], enabled: me.isPlatformStaff, queryFn: () => fetchOv(), refetchInterval: 60_000, refetchOnWindowFocus: true });
  const [edit, setEdit] = useState<Co | null>(null);
  const support = useSupportView();
  if (!me.loading && !me.isPlatformStaff) return <Panel title="Restricted"><p className="flex items-center gap-2 text-sm text-muted-foreground"><ShieldAlert className="size-4" /> Only authorised Skapare staff can open the Super Admin portal.</p></Panel>;
  if (q.isError) return <Panel title="Couldn't load platform data"><p className="text-sm text-muted-foreground">{q.error instanceof Error ? q.error.message : "Please try again."}</p><Button className="mt-3" size="sm" variant="outline" onClick={() => void q.refetch()}>Retry</Button></Panel>;
  const d = q.data; if (!d) return <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4" aria-busy="true">{Array.from({ length: 8 }, (_, i) => <div key={i} className="h-24 animate-pulse rounded-xl border bg-card" />)}</div>;
  const plan = (c: string) => d.plans.find((p) => p.code === c) as Plan | undefined;
  const subOf = (id: string) => d.subs.find((s) => s.company_id === id) as (SubRow & Sub) | undefined;
  const archivedCos = d.companies.filter((c) => c.status === "archived");
  const customers = d.companies.filter((c) => !c.is_demo && c.status !== "archived");
  const rows = customers.map((c) => { const s = subOf(c.id); const n = d.activeEmployees[c.id] ?? 0; const m = s ? monthlyCharge(plan(s.plan), s, n) : 0; return { c, s, n, m, recurring: s ? isRecurring(s) : false }; });
  const mrr = rows.filter((r) => r.recurring).reduce((a, r) => a + r.m, 0);
  const attention = rows.filter((r) => r.s && (r.s.status === "active" || r.s.status === "trial") && needsAttention(r.s));
  const outstanding = d.invoices.filter((i) => i.status === "due" || i.status === "overdue");
  const ctx: Ctx = { d, plan, subOf, customers, archivedCos, rows, mrr, attention, outstanding, setEdit };
  const title = sectionTitle(section);
  return (
    <div className="space-y-5">
      {support && <SupportBanner view={support} />}
      <div className="flex flex-wrap items-end justify-between gap-2"><div><h1 className="text-2xl font-bold tracking-tight text-foreground">{title}</h1><p className="text-sm text-muted-foreground">WorkVue Platform Administration · updated {new Date(d.loadedAt).toLocaleTimeString()}</p></div>{q.isFetching && <span className="text-xs text-muted-foreground">Refreshing…</span>}</div>
      {support && section === "companies" ? <SupportWorkspace view={support} /> : <Section id={section} ctx={ctx} search={search} refetch={() => void q.refetch()} />}
      {edit && <Manage company={edit} sub={subOf(edit.id)} plans={d.plans as Plan[]} invites={d.invites.filter((i) => i.company_id === edit.id)} onClose={() => setEdit(null)} />}
    </div>
  );
}

type Row = { c: Co; s: (SubRow & Sub) | undefined; n: number; m: number; recurring: boolean };
type Ctx = { d: Ov; plan: (c: string) => Plan | undefined; subOf: (id: string) => (SubRow & Sub) | undefined; customers: Co[]; archivedCos: Co[]; rows: Row[]; mrr: number; attention: Row[]; outstanding: Ov["invoices"]; setEdit: (c: Co) => void };

function Section({ id, ctx, search, refetch }: { id: PlatformSection; ctx: Ctx; search: { q?: string }; refetch: () => void }) {
  const { d } = ctx;
  switch (id) {
    case "dashboard": return <Dashboard ctx={ctx} />;
    case "companies": return <Companies ctx={ctx} initialQuery={search.q ?? ""} />;
    case "users": return <PlatformUsers d={d} />;
    case "onboarding": return <Tabs defaultValue="requests"><TabsList><TabsTrigger value="requests">Registration requests ({d.registrations.filter((r) => r.status === "pending").length})</TabsTrigger><TabsTrigger value="onboard">Onboard customer</TabsTrigger></TabsList><TabsContent value="requests"><Requests regs={d.registrations} plans={d.plans as Plan[]} /></TabsContent><TabsContent value="onboard"><Onboard plans={d.plans as Plan[]} /></TabsContent></Tabs>;
    case "plans": return <Tabs defaultValue="plans"><TabsList><TabsTrigger value="plans">Plan pricing</TabsTrigger><TabsTrigger value="addons">Premium add-ons</TabsTrigger><TabsTrigger value="quotations">Quotations ({d.quotations.length})</TabsTrigger></TabsList><PricingAdmin plans={d.plans as Plan[]} addons={d.addons as AdminAddon[]} leads={d.leads as AdminLead[]} quotations={d.quotations as AdminQuotation[]} refresh={refetch} /></Tabs>;
    case "subscriptions": return <Subscriptions ctx={ctx} />;
    case "billing": return <Billing rows={ctx.rows} plan={ctx.plan} invoices={d.invoices} />;
    case "leads": return <Leads d={d} />;
    case "domains": return <DomainAdmin companies={d.companies} />;
    case "support": return <Panel>{d.tickets.map((t) => <div key={t.id} className="border-t py-2 text-sm first:border-t-0"><b>{t.subject}</b> <Tag>{t.priority}</Tag> <Tag>{t.status}</Tag><div className="text-muted-foreground">{d.companies.find((c) => c.id === t.company_id)?.name} · {t.body}</div></div>)}{!d.tickets.length && <Empty text="No support tickets yet." />}</Panel>;
    case "analytics": return <Analytics ctx={ctx} />;
    case "health": return <Health d={d} />;
    case "roles": return <RolesMatrix />;
    case "legal": return <PlatformLegal companies={d.companies} />;
    case "audit": return <PlatformAuditPanel names={Object.fromEntries(d.staff.map((s) => [s.user_id, s.email]))} />;
    case "settings": return <div className="space-y-4"><Panel title="Platform settings"><dl className="grid gap-2 text-sm sm:grid-cols-2"><div><dt className="text-muted-foreground">Payments</dt><dd>Manual invoices — no payment gateway connected</dd></div><div><dt className="text-muted-foreground">Automatic emails</dt><dd>Not enabled (email sender domain not set up)</dd></div><div><dt className="text-muted-foreground">Admin portal address</dt><dd>admin.skapare.app</dd></div><div><dt className="text-muted-foreground">Default trial length</dt><dd>14 days</dd></div></dl></Panel><MySecurityPanel /><StaffMfaReset /><Panel title="Demo management"><DemoAdminPanel /></Panel></div>;
  }
}

const Empty = ({ text }: { text: string }) => <p className="py-6 text-center text-sm text-muted-foreground">{text}</p>;
const Card = ({ label, value, hint }: { label: string; value: string | number; hint?: string }) => <div className="rounded-xl border bg-card p-4 shadow-xs"><div className="text-xs font-medium text-muted-foreground">{label}</div><div className="mt-1 text-2xl font-bold tracking-tight">{value}</div>{hint && <div className="mt-0.5 text-[11px] text-muted-foreground">{hint}</div>}</div>;
const monthKey = (iso: string) => iso.slice(0, 7);
const lastMonths = (n: number) => { const out: string[] = []; const t = new Date(); for (let i = n - 1; i >= 0; i--) { const x = new Date(t.getFullYear(), t.getMonth() - i, 1); out.push(`${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}`); } return out; };
const PIE = ["var(--platform-accent)", "var(--primary)", "var(--chart-3)", "var(--chart-4)", "var(--chart-5)"];

function Dashboard({ ctx }: { ctx: Ctx }) {
  const { d, customers, archivedCos, rows, mrr, attention, outstanding, setEdit } = ctx;
  const months = lastMonths(6);
  const growth = months.map((m) => ({ month: m.slice(2), companies: customers.filter((c) => monthKey(c.created_at) <= m).length }));
  const revenue = months.map((m) => ({ month: m.slice(2), invoiced: d.invoices.filter((i) => monthKey(i.created_at) === m).reduce((a, i) => a + Number(i.amount), 0), paid: d.invoices.filter((i) => monthKey(i.created_at) === m && i.status === "paid").reduce((a, i) => a + Number(i.amount), 0) }));
  const dist = Object.entries(rows.reduce<Record<string, number>>((a, r) => { const k = r.s?.plan ?? "No plan"; a[k] = (a[k] ?? 0) + 1; return a; }, {})).map(([name, value]) => ({ name, value }));
  const kpis: [string, string | number, string?][] = [
    ["Total companies", customers.length + archivedCos.length, "Customer companies, demos excluded"], ["Active companies", customers.filter((c) => c.status === "active").length], ["Trial companies", customers.filter((c) => c.status === "trial").length], ["Suspended companies", customers.filter((c) => c.status === "suspended").length],
    ["Archived companies", archivedCos.length], ["Employees across customers", rows.reduce((a, r) => a + r.n, 0), "Active employee records"], ["Active subscriptions", rows.filter((r) => r.s?.status === "active").length], ["Monthly recurring revenue", inr(mrr)],
    ["Annual recurring revenue", inr(mrr * 12)], ["Outstanding payments", inr(outstanding.reduce((a, i) => a + Number(i.amount), 0)), `${outstanding.length} unpaid invoice${outstanding.length === 1 ? "" : "s"}`], ["Upcoming renewals (30 days)", attention.length], ["Pending company approvals", d.registrations.filter((r) => r.status === "pending").length],
    ["Open support tickets", d.tickets.filter((t) => t.status !== "closed").length],
  ];
  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{kpis.map(([k, v, h]) => <Card key={k} label={k} value={v} {...(h ? { hint: h } : {})} />)}</div>
      <div className="grid gap-4 lg:grid-cols-3">
        <Panel title="Revenue trend (recorded invoices)" className="lg:col-span-2">{d.invoices.length ? <div className="h-64"><ResponsiveContainer><BarChart data={revenue}><CartesianGrid strokeDasharray="3 3" vertical={false} /><XAxis dataKey="month" fontSize={11} /><YAxis fontSize={11} width={60} tickFormatter={(v: number) => inr(v)} /><Tooltip formatter={(v: number) => inr(v)} /><Bar dataKey="invoiced" name="Invoiced" fill="var(--primary)" radius={[4, 4, 0, 0]} /><Bar dataKey="paid" name="Paid" fill="var(--platform-accent)" radius={[4, 4, 0, 0]} /></BarChart></ResponsiveContainer></div> : <Empty text="No invoices recorded yet." />}</Panel>
        <Panel title="Subscription distribution">{dist.length ? <div className="h-64"><ResponsiveContainer><PieChart><Pie data={dist} dataKey="value" nameKey="name" innerRadius={45} outerRadius={80} isAnimationActive={false}>{dist.map((x, i) => <Cell key={x.name} fill={PIE[i % PIE.length]} />)}</Pie><Tooltip /><Legend wrapperStyle={{ fontSize: 11 }} /></PieChart></ResponsiveContainer></div> : <Empty text="No subscriptions yet." />}</Panel>
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        <Panel title="Customer growth"><div className="h-52"><ResponsiveContainer><LineChart data={growth}><CartesianGrid strokeDasharray="3 3" vertical={false} /><XAxis dataKey="month" fontSize={11} /><YAxis allowDecimals={false} fontSize={11} width={30} /><Tooltip /><Line type="monotone" dataKey="companies" name="Companies" stroke="var(--platform-accent)" strokeWidth={2} /></LineChart></ResponsiveContainer></div></Panel>
        <Panel title="Recent registrations">{d.registrations.slice(0, 6).map((r) => <div key={r.id} className="flex items-center justify-between gap-2 border-t py-2 text-sm first:border-t-0"><span className="min-w-0 truncate"><b>{r.company_name}</b><span className="block text-xs text-muted-foreground">{r.created_at.slice(0, 10)}</span></span><Tag>{r.status}</Tag></div>)}{!d.registrations.length && <Empty text="No registrations yet." />}</Panel>
        <Panel title="Renewals & trial ends">{attention.map((r) => { const t = r.s!.status === "trial" ? r.s!.trial_ends_on : r.s!.renewal_date; const n = daysUntil(t)!; return <div key={r.c.id} className="flex items-center justify-between gap-2 border-t py-2 text-sm first:border-t-0"><span className="min-w-0 truncate"><b>{r.c.name}</b><span className="block text-xs text-muted-foreground">{r.s!.status === "trial" ? "Trial ends" : "Renews"} {t}</span></span><span className="flex shrink-0 items-center gap-2"><Tag>{n < 0 ? `${-n}d overdue` : `in ${n}d`}</Tag><Button size="sm" variant="outline" onClick={() => setEdit(r.c)}>Manage</Button></span></div>; })}{!attention.length && <Empty text="Nothing due in the next 30 days." />}</Panel>
      </div>
      <Panel title="Recent administrative activity"><PlatformAuditPanel names={Object.fromEntries(d.staff.map((s) => [s.user_id, s.email]))} limit={8} /></Panel>
    </div>
  );
}

type SortKey = "name" | "created" | "employees" | "renewal";
const PAGE = 10;
function Companies({ ctx, initialQuery }: { ctx: Ctx; initialQuery: string }) {
  const { d, subOf, plan, setEdit } = ctx;
  const [qText, setQ] = useState(initialQuery); const [status, setStatus] = useState("all"); const [planF, setPlanF] = useState("all");
  const [sort, setSort] = useState<SortKey>("created"); const [page, setPage] = useState(0);
  const [enter, setEnter] = useState<Co | null>(null);
  const domainOf = (id: string) => d.domains.find((x) => x.company_id === id && x.is_primary) ?? d.domains.find((x) => x.company_id === id);
  const adminOf = (id: string) => d.invites.find((i) => i.company_id === id && i.role === "hr_admin")?.email ?? "—";
  const payOf = (id: string) => { const inv = d.invoices.filter((i) => i.company_id === id); if (inv.some((i) => i.status === "overdue")) return "Overdue"; if (inv.some((i) => i.status === "due")) return "Due"; return inv.length ? "Paid" : "No invoices"; };
  const all = d.companies.map((c) => { const s = subOf(c.id); return { c, s, n: d.activeEmployees[c.id] ?? 0, lim: s ? effectiveTerms(plan(s.plan), s).limit : 0 }; });
  const needle = qText.trim().toLowerCase();
  const filtered = all.filter(({ c, s }) => (status === "all" || c.status === status || (status === "demo" && c.is_demo)) && (planF === "all" || s?.plan === planF) && (!needle || [c.name, c.company_code, c.contact_email ?? ""].some((x) => x.toLowerCase().includes(needle))))
    .sort((a, b) => sort === "name" ? a.c.name.localeCompare(b.c.name) : sort === "employees" ? b.n - a.n : sort === "renewal" ? String(a.s?.renewal_date ?? "9999").localeCompare(String(b.s?.renewal_date ?? "9999")) : b.c.created_at.localeCompare(a.c.created_at));
  const pages = Math.max(1, Math.ceil(filtered.length / PAGE)); const pg = Math.min(page, pages - 1);
  const shown = filtered.slice(pg * PAGE, pg * PAGE + PAGE);
  const exportCsv = () => csvDownload("companies.csv", [["Company", "Code", "Plan", "Administrator", "Employees", "Registered", "Trial ends", "Renewal", "Payment", "Domain", "Status"], ...filtered.map(({ c, s, n }) => [c.name, c.company_code, s?.plan ?? "", adminOf(c.id), n, c.created_at.slice(0, 10), s?.trial_ends_on ?? "", s?.renewal_date ?? "", payOf(c.id), domainOf(c.id)?.hostname ?? "", c.status])]);
  return (
    <Panel>
      <div className="mb-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_10rem_10rem_10rem_auto]">
        <Inp aria-label="Search companies" placeholder="Search name, code or email" value={qText} onChange={(e) => { setQ(e.target.value); setPage(0); }} />
        <Sel aria-label="Status" value={status} onChange={(e) => { setStatus(e.target.value); setPage(0); }} options={[["all", "All statuses"], ["active", "Active"], ["trial", "Trial"], ["pending", "Pending"], ["suspended", "Suspended"], ["expired", "Expired"], ["archived", "Archived"], ["demo", "Demo"]]} />
        <Sel aria-label="Plan" value={planF} onChange={(e) => { setPlanF(e.target.value); setPage(0); }} options={[["all", "All plans"], ...d.plans.map((p) => [p.code, p.name] as [string, string])]} />
        <Sel aria-label="Sort" value={sort} onChange={(e) => setSort(e.target.value as SortKey)} options={[["created", "Newest first"], ["name", "Name A–Z"], ["employees", "Most employees"], ["renewal", "Next renewal"]]} />
        <Button variant="outline" onClick={exportCsv}><Download /> Export</Button>
      </div>
      <div className="overflow-x-auto"><table className="w-full min-w-[960px] text-sm"><thead className="bg-platform-bg text-left text-xs text-muted-foreground"><tr>{["Company", "Plan", "Administrator", "Employees", "Registered", "Trial ends", "Renewal", "Payment", "Domain", "Status", ""].map((h) => <th key={h} className="p-2 font-medium">{h}</th>)}</tr></thead>
        <tbody>{shown.map(({ c, s, n, lim }) => <tr key={c.id} className="border-t align-top"><td className="p-2"><b>{c.name}</b><div className="text-xs text-muted-foreground">{c.company_code}{c.is_demo ? " · demo" : ""}</div></td><td className="p-2">{s?.plan ?? "—"}</td><td className="max-w-[12rem] truncate p-2 text-xs">{adminOf(c.id)}</td><td className="p-2">{n} / {lim || "—"}</td><td className="p-2 text-xs">{c.created_at.slice(0, 10)}</td><td className="p-2 text-xs">{s?.trial_ends_on ?? "—"}</td><td className="p-2 text-xs">{s?.renewal_date ?? "—"}</td><td className="p-2 text-xs">{payOf(c.id)}</td><td className="p-2 text-xs">{domainOf(c.id) ? <>{domainOf(c.id)!.hostname}<div className="text-muted-foreground">{domainOf(c.id)!.status}</div></> : "—"}</td><td className="p-2"><Tag>{c.status}</Tag></td>
          <td className="p-2 text-right"><div className="flex justify-end gap-1">{c.status !== "archived" && <Button size="sm" variant="ghost" title="Access Customer Workspace" onClick={() => setEnter(c)}><Eye /><span className="sr-only">Access Customer Workspace</span></Button>}<CompanyActions company={c} onManage={() => setEdit(c)} /></div></td></tr>)}</tbody></table></div>
      {!filtered.length && <Empty text="No companies match these filters." />}
      <div className="mt-3 flex items-center justify-between text-xs text-muted-foreground"><span>{filtered.length} compan{filtered.length === 1 ? "y" : "ies"} · page {pg + 1} of {pages}</span><span className="flex gap-2"><Button size="sm" variant="outline" disabled={pg === 0} onClick={() => setPage(pg - 1)}>Previous</Button><Button size="sm" variant="outline" disabled={pg >= pages - 1} onClick={() => setPage(pg + 1)}>Next</Button></span></div>
      {enter && <EnterWorkspace company={enter} onClose={() => setEnter(null)} />}
    </Panel>
  );
}

function EnterWorkspace({ company, onClose }: { company: Co; onClose: () => void }) {
  const run = useServerFn(supportWorkspaceAccess); const [reason, setReason] = useState(""); const [busy, setBusy] = useState(false);
  const go = async () => {
    setBusy(true);
    try { const r = await run({ data: { companyId: company.id, mode: "enter", reason } }); if (r.view) supportContext.set({ ...r.view, reason, openedAt: new Date().toISOString() }); onClose(); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Access refused"); } finally { setBusy(false); }
  };
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}><DialogContent><DialogHeader><DialogTitle>Access customer workspace</DialogTitle></DialogHeader>
      <p className="text-sm text-muted-foreground">You'll open a <b>read-only support view</b> of <b>{company.name}</b>: settings, subscription, domains and record counts. Employee personal details, salaries and locations are not shown, and you are not signed in as the customer. This access is recorded in the audit log.</p>
      <Lbl label="Support reason (required)"><Inp value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Ticket #142 — attendance setup question" /></Lbl>
      <div className="flex justify-end gap-2"><Button variant="outline" onClick={onClose}>Cancel</Button><Button disabled={busy || reason.trim().length < 5} onClick={go}>{busy ? "Opening…" : "Open support view"}</Button></div>
    </DialogContent></Dialog>
  );
}

function SupportBanner({ view }: { view: SupportView }) {
  const run = useServerFn(supportWorkspaceAccess); const navigate = useNavigate(); const [busy, setBusy] = useState(false);
  const exit = async () => { setBusy(true); try { await run({ data: { companyId: view.company.id, mode: "exit", reason: "" } }); } catch { /* exit is always local; audit failure is non-blocking */ } supportContext.set(null); setBusy(false); navigate({ to: "/super-admin", search: { section: "dashboard" } }); };
  return (
    <div role="status" className="flex flex-col gap-2 rounded-xl border-2 border-platform-accent bg-platform-accent/10 p-3 sm:flex-row sm:items-center sm:justify-between">
      <span className="flex min-w-0 items-center gap-2 text-sm"><Eye className="size-4 shrink-0 text-platform-accent" /><span className="min-w-0"><b>Customer workspace: {view.company.name}</b> ({view.company.code}) · read-only support view · opened {new Date(view.openedAt).toLocaleTimeString()}</span></span>
      <span className="flex shrink-0 gap-2">{<Link to="/super-admin" search={{ section: "companies" }} className="inline-flex h-8 items-center rounded-md border bg-card px-3 text-xs font-medium">View</Link>}<Button size="sm" disabled={busy} onClick={exit}><LogOut /> Exit Customer Workspace</Button></span>
    </div>
  );
}

const COUNT_LABELS: Record<string, string> = { employees: "Employees", user_roles: "Member accounts", attendance_records: "Attendance records", leave_requests: "Leave requests", regularization_requests: "Attendance corrections", lop_proposals: "LOP proposals", claims: "Claims", cashbook_entries: "Cash book entries", location_points: "Location points", tracking_sessions: "Tracking sessions", gps_devices: "Mobile devices", geofences: "Geofences", company_invitations: "Invitations", support_tickets: "Support tickets", company_domains: "Domains", billing_invoices: "Invoices" };
function SupportWorkspace({ view }: { view: SupportView }) {
  const s = view.subscription;
  return (
    <div className="space-y-4">
      <Panel title={view.company.name}><dl className="grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-4"><div><dt className="text-muted-foreground">Company code</dt><dd>{view.company.code}</dd></div><div><dt className="text-muted-foreground">Status</dt><dd>{view.company.status}{view.company.is_demo ? " · demo" : ""}</dd></div><div><dt className="text-muted-foreground">Plan</dt><dd>{s?.["plan"] ?? "—"} · {s?.["status"] ?? "—"}</dd></div><div><dt className="text-muted-foreground">Renewal / trial end</dt><dd>{s?.["renewal_date"] ?? s?.["trial_ends_on"] ?? "—"}</dd></div><div><dt className="text-muted-foreground">Domains</dt><dd>{view.domains.map((x) => `${x.hostname} (${x.status})`).join(", ") || "—"}</dd></div><div><dt className="text-muted-foreground">Registered</dt><dd>{view.company.created_at.slice(0, 10)}</dd></div><div className="sm:col-span-2"><dt className="text-muted-foreground">Support reason</dt><dd>{view.reason}</dd></div></dl></Panel>
      <Panel title="Workspace records (counts only)"><div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-5">{Object.entries(view.counts).map(([k, v]) => <Card key={k} label={COUNT_LABELS[k] ?? k} value={v} />)}</div><p className="mt-3 text-xs text-muted-foreground">Employee personal data, salaries and location history stay private to the customer. Changes to this customer are made from Companies → Actions.</p></Panel>
    </div>
  );
}

function PlatformUsers({ d }: { d: Ov }) {
  return (
    <div className="space-y-4">
      <Panel title={`Platform staff (${d.staff.length})`}><div className="overflow-x-auto"><table className="w-full text-sm"><thead className="text-left text-xs text-muted-foreground"><tr><th className="p-2">Email</th><th className="p-2">Role</th><th className="p-2">Added</th><th className="p-2">Last sign-in</th><th className="p-2">Second sign-in step</th></tr></thead><tbody>{d.staff.map((s) => <tr key={s.user_id} className="border-t"><td className="p-2">{s.email || s.user_id.slice(0, 8)}</td><td className="p-2"><Tag>Platform Super Admin</Tag></td><td className="p-2 text-xs">{s.created_at.slice(0, 10)}</td><td className="p-2 text-xs">{s.last_sign_in_at?.slice(0, 16).replace("T", " ") ?? "—"}</td><td className="p-2 text-xs">{s.mfa ? "Enabled" : "Not set up"}</td></tr>)}</tbody></table></div><p className="mt-2 text-xs text-muted-foreground">Platform staff are added in the database by an existing platform administrator; there is no self-sign-up.</p></Panel>
      <Panel title="Customer HR Administrator invitations"><div className="overflow-x-auto"><table className="w-full text-sm"><thead className="text-left text-xs text-muted-foreground"><tr><th className="p-2">Company</th><th className="p-2">Email</th><th className="p-2">Sent</th><th className="p-2">Status</th></tr></thead><tbody>{d.invites.filter((i) => i.role === "hr_admin").map((i) => <tr key={i.id} className="border-t"><td className="p-2">{d.companies.find((c) => c.id === i.company_id)?.name ?? "—"}</td><td className="p-2">{i.email}</td><td className="p-2 text-xs">{i.created_at.slice(0, 10)}</td><td className="p-2"><Tag>{i.accepted_at ? "Accepted" : new Date(i.expires_at) < new Date() ? "Expired" : "Pending"}</Tag></td></tr>)}</tbody></table></div></Panel>
    </div>
  );
}

function Subscriptions({ ctx }: { ctx: Ctx }) {
  const { rows, plan, setEdit } = ctx;
  return <Panel><div className="overflow-x-auto"><table className="w-full min-w-[760px] text-sm"><thead className="text-left text-xs text-muted-foreground"><tr><th className="p-2">Company</th><th className="p-2">Plan · cycle</th><th className="p-2">Status</th><th className="p-2">Licences used</th><th className="p-2">Monthly</th><th className="p-2">Renewal / trial end</th><th /></tr></thead><tbody>{rows.map((r) => { const lim = r.s ? effectiveTerms(plan(r.s.plan), r.s).limit : 0; return <tr key={r.c.id} className="border-t"><td className="p-2"><b>{r.c.name}</b><div className="text-xs text-muted-foreground">{r.c.company_code}</div></td><td className="p-2">{r.s ? `${r.s.plan} · ${r.s.billing_cycle}` : "—"}</td><td className="p-2"><Tag>{r.s?.status ?? "none"}</Tag></td><td className="p-2">{r.n} / {lim || "—"}</td><td className="p-2">{inr(r.m)}</td><td className="p-2 text-xs">{r.s?.status === "trial" ? r.s.trial_ends_on : r.s?.renewal_date ?? "—"}</td><td className="p-2 text-right"><Button size="sm" variant="outline" onClick={() => setEdit(r.c)}>Manage</Button></td></tr>; })}</tbody></table></div>{!rows.length && <Empty text="No customer subscriptions yet." />}</Panel>;
}

function Leads({ d }: { d: Ov }) {
  return <Panel action={<Link to="/sales-leads" className="text-xs font-medium text-primary underline">Open full leads view</Link>}><div className="overflow-x-auto"><table className="w-full text-sm"><thead className="text-left text-xs text-muted-foreground"><tr><th className="p-2">Name</th><th className="p-2">Company</th><th className="p-2">Email</th><th className="p-2">Received</th><th className="p-2">Status</th></tr></thead><tbody>{d.leads.slice(0, 100).map((l) => <tr key={l.id} className="border-t"><td className="p-2">{l.full_name}</td><td className="p-2">{l.company_name}</td><td className="p-2 text-xs">{l.email}</td><td className="p-2 text-xs">{l.created_at.slice(0, 10)}</td><td className="p-2"><Tag>{l.status}</Tag></td></tr>)}</tbody></table></div>{!d.leads.length && <Empty text="No sales leads yet." />}</Panel>;
}

function Analytics({ ctx }: { ctx: Ctx }) {
  const { rows, d } = ctx;
  const byCo = rows.map((r) => ({ name: r.c.company_code, employees: r.n })).sort((a, b) => b.employees - a.employees).slice(0, 12);
  const exportUsage = () => csvDownload("subscription-usage.csv", [["Company", "Code", "Plan", "Status", "Active employees", "Monthly charge"], ...rows.map((r) => [r.c.name, r.c.company_code, r.s?.plan ?? "", r.s?.status ?? "", r.n, Math.round(r.m)])]);
  const conv = d.leads.length ? Math.round((d.leads.filter((l) => l.status === "won" || l.status === "converted").length / d.leads.length) * 100) : 0;
  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-3"><Card label="Average employees per customer" value={rows.length ? Math.round(rows.reduce((a, r) => a + r.n, 0) / rows.length) : 0} /><Card label="Lead conversion" value={`${conv}%`} hint={`${d.leads.length} leads`} /><Card label="Quotations issued" value={d.quotations.length} /></div>
      <Panel title="Employees by customer" action={<Button size="sm" variant="outline" onClick={exportUsage}><Download /> Usage report</Button>}>{byCo.length ? <div className="h-64"><ResponsiveContainer><BarChart data={byCo}><CartesianGrid strokeDasharray="3 3" vertical={false} /><XAxis dataKey="name" fontSize={11} /><YAxis allowDecimals={false} fontSize={11} width={30} /><Tooltip /><Bar dataKey="employees" name="Employees" fill="var(--platform-accent)" radius={[4, 4, 0, 0]} /></BarChart></ResponsiveContainer></div> : <Empty text="No customers yet." />}</Panel>
    </div>
  );
}

function Health({ d }: { d: Ov }) {
  const items: [string, string, boolean][] = [["Platform database", `Reachable · last read ${new Date(d.loadedAt).toLocaleTimeString()}`, true], ["Customer domains active", `${d.domains.filter((x) => x.status === "active").length} of ${d.domains.length}`, true], ["Domains needing attention", String(d.domains.filter((x) => ["failed", "suspended"].includes(x.status)).length), d.domains.every((x) => !["failed", "suspended"].includes(x.status))], ["Automatic emails", "Not enabled", false], ["Payment gateway", "Not connected (manual invoices)", false], ["Biometric devices", "Not connected", false]];
  return <Panel><ul className="divide-y">{items.map(([k, v, ok]) => <li key={k} className="flex items-center justify-between gap-3 py-3 text-sm"><span className="flex items-center gap-2"><span className={ok ? "size-2.5 rounded-full bg-success" : "size-2.5 rounded-full bg-warning"} />{k}</span><span className="text-right text-muted-foreground">{v}</span></li>)}</ul><p className="mt-2 text-xs text-muted-foreground">Status reflects what this console can check directly. No external uptime monitoring is connected.</p></Panel>;
}

function RolesMatrix() {
  const roles = ["Platform Super Admin", "HR Admin", "Finance Manager", "Technical Manager", "Reporting Manager", "Employee"];
  const caps: [string, boolean[]][] = [["Platform console (this portal)", [true, false, false, false, false, false]], ["Create, suspend, archive or delete companies", [true, false, false, false, false, false]], ["Employee records of own company", [false, true, false, false, true, false]], ["Salary and payroll", [false, true, false, false, false, false]], ["Claims and cash book approval", [false, true, true, false, false, false]], ["Field tracking settings", [false, true, false, true, false, false]], ["Approve team leave and attendance", [false, true, false, false, true, false]], ["Own profile, attendance and leave", [false, true, true, true, true, true]]];
  return <Panel><div className="overflow-x-auto"><table className="w-full min-w-[720px] text-sm"><thead className="text-left text-xs text-muted-foreground"><tr><th className="p-2">Capability</th>{roles.map((r) => <th key={r} className="p-2 text-center">{r}</th>)}</tr></thead><tbody>{caps.map(([c, v]) => <tr key={c} className="border-t"><td className="p-2">{c}</td>{v.map((on, i) => <td key={i} className="p-2 text-center">{on ? "✓" : "—"}</td>)}</tr>)}</tbody></table></div><p className="mt-2 text-xs text-muted-foreground">Platform Super Admins have no default access to customer payroll or employee records. Every rule here is enforced by the database and server checks, not just by menus.</p></Panel>;
}

function useRefresh() { const qc = useQueryClient(); return () => qc.invalidateQueries({ queryKey: ["admin-overview"] }); }

type ActivationDetails = { link: string; workspace: WorkspaceLink; email: string };
function ActivationNotice({ details }: { details: ActivationDetails }) {
  const login = workspaceLoginUrl(details.workspace);
  const instructions = `WORKVUE workspace: ${login}\nWorkspace status: ${details.workspace.status}\nHR Admin activation (single use, valid 48 hours): ${details.link}\nActivate the account, then sign in at the workspace address. DNS and HTTPS verification must be complete before the workspace address opens.`;
  const mailto = `mailto:${encodeURIComponent(details.email)}?subject=${encodeURIComponent("Your WORKVUE workspace activation")}&body=${encodeURIComponent(instructions)}`;
  return <Notice><b>Workspace and HR Admin activation</b><div className="mt-2 grid gap-2 text-sm">
    <div>Customer login URL: <code className="break-all">{login}</code> <Tag>{details.workspace.status}</Tag></div>
    <div>HR Admin activation link (single use, expires in 48 hours): <code className="break-all">{details.link}</code></div>
    <div className="flex flex-wrap gap-2"><Button size="sm" variant="outline" onClick={() => { void navigator.clipboard.writeText(instructions); toast.success("Activation instructions copied"); }}><Copy /> Copy instructions</Button><Button asChild size="sm" variant="outline"><a href={mailto}>Draft email to HR Admin</a></Button></div>
    <p className="text-xs text-muted-foreground">No email has been sent automatically. A sender domain is not configured; review and send the instructions yourself. The workspace URL opens after DNS and HTTPS verification.</p>
  </div></Notice>;
}

function Onboard({ plans }: { plans: Plan[] }) {
  const run = useServerFn(onboardCompany); const refresh = useRefresh();
  const [f, setF] = useState({ name: "", code: "", subdomain: "", contactEmail: "", hrEmail: "", plan: plans.find((p) => p.code !== "Demo")?.code ?? "", cycle: "monthly", status: "trial", trialDays: "14" });
  const [activation, setActivation] = useState<ActivationDetails | null>(null); const [busy, setBusy] = useState(false);
  const submit = async () => {
    setBusy(true);
    try { const r = await run({ data: { ...f, subdomain: f.subdomain || undefined, cycle: f.cycle as "monthly", status: f.status as "trial", trialDays: Number(f.trialDays) } }); const workspace = r.workspace as unknown as WorkspaceLink; setActivation({ link: inviteUrl(r.token, workspace), workspace, email: f.hrEmail }); toast.success("Company and workspace mapping registered"); refresh(); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Failed"); } finally { setBusy(false); }
  };
  return (
    <Panel title="Register a customer company">
      <div className="grid gap-3 md:grid-cols-2">
        <Lbl label="Company name"><Inp value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Lbl>
        <Lbl label="Company code (unique)"><Inp value={f.code} onChange={(e) => setF({ ...f, code: e.target.value.toUpperCase() })} placeholder="ACME-IN" /></Lbl>
        <Lbl label="Workspace subdomain (optional)"><div className="flex items-center gap-2"><Inp value={f.subdomain} onChange={(e) => setF({ ...f, subdomain: e.target.value.toLowerCase() })} placeholder="Derived from company code" /><span className="text-xs text-muted-foreground">.skapare.app</span></div></Lbl>
        <Lbl label="Billing contact email"><Inp type="email" value={f.contactEmail} onChange={(e) => setF({ ...f, contactEmail: e.target.value })} /></Lbl>
        <Lbl label="HR Admin email (receives invite link)"><Inp type="email" value={f.hrEmail} onChange={(e) => setF({ ...f, hrEmail: e.target.value })} /></Lbl>
        <Lbl label="Plan"><Sel value={f.plan} onChange={(e) => setF({ ...f, plan: e.target.value })} options={plans.map((p) => [p.code, p.name] as [string, string])} /></Lbl>
        <Lbl label="Billing cycle"><Sel value={f.cycle} onChange={(e) => setF({ ...f, cycle: e.target.value })} options={[["monthly", "Monthly"], ["quarterly", "Quarterly"], ["annual", "Annual"]]} /></Lbl>
        <Lbl label="Start as"><Sel value={f.status} onChange={(e) => setF({ ...f, status: e.target.value })} options={[["trial", "Trial"], ["active", "Active (manually activated)"]]} /></Lbl>
        {f.status === "trial" && <Lbl label="Trial length (days)"><Inp type="number" min="1" max="90" value={f.trialDays} onChange={(e) => setF({ ...f, trialDays: e.target.value })} /></Lbl>}
      </div>
      <p className="mt-3 text-xs text-muted-foreground">Default policies (10:00–19:00 shift, 15-min grace ×3, 2 leave days/month, ₹5,000 advance) are created for the company; its HR Admin can change them in Settings. Logo, modules and employee import are under Companies → Manage.</p>
      <Button className="mt-4" disabled={busy} onClick={submit}>Register company</Button>
      {activation && <div className="mt-3"><ActivationNotice details={activation} /></div>}
    </Panel>
  );
}

function Billing({ rows, plan, invoices }: { rows: { c: Co; s: (SubRow & Sub) | undefined; n: number; m: number; recurring: boolean }[]; plan: (c: string) => Plan | undefined; invoices: Ov["invoices"] }) {
  const refresh = useRefresh(); const period = new Date().toISOString().slice(0, 7);
  const raise = async (companyId: string, amount: number, label: string) => {
    const { error } = await supabase.from("billing_invoices").insert({ company_id: companyId, period: label, amount, status: "due", due_date: new Date(Date.now() + 15 * 86400000).toISOString().slice(0, 10) });
    if (error) { toast.error(error.message); return; } toast.success("Invoice recorded (manual)"); refresh();
  };
  const setStatus = async (id: string, status: string) => { const { error } = await supabase.from("billing_invoices").update({ status }).eq("id", id); if (error) { toast.error(error.message); return; } refresh(); };
  const exportCsv = () => csvDownload(`billing-${period}.csv`, [["company", "code", "plan", "status", "cycle", "active employees", "price/employee", "minimum", "discount %", "monthly charge", "implementation fee", "implementation paid"], ...rows.map((r) => { const t = r.s ? effectiveTerms(plan(r.s.plan), r.s) : null; return [r.c.name, r.c.company_code, r.s?.plan ?? "", r.s?.status ?? "", r.s?.billing_cycle ?? "", r.n, t?.price ?? 0, t?.min ?? 0, t?.discount ?? 0, r.m, t?.implementation ?? 0, r.s?.implementation_paid ? "yes" : "no"]; })]);
  const name = (id: string) => rows.find((r) => r.c.id === id)?.c.name ?? id;
  return (
    <div className="space-y-4">
      <Notice>Invoices are recorded manually and marked paid by hand. No payment gateway is connected and GST is not calculated yet.</Notice>
      <Panel title={`Customer billing · ${period}`} action={<Button size="sm" variant="outline" onClick={exportCsv}>Export CSV</Button>}>
        <div className="overflow-x-auto"><table className="w-full text-sm"><thead className="text-left text-xs text-muted-foreground"><tr><th className="p-2">Company</th><th className="p-2">Plan · cycle</th><th className="p-2">Employees</th><th className="p-2">Monthly charge</th><th className="p-2">Implementation</th><th /></tr></thead>
          <tbody>{rows.map((r) => { const t = r.s ? effectiveTerms(plan(r.s.plan), r.s) : null; const mult = r.s?.billing_cycle === "annual" ? 12 : r.s?.billing_cycle === "quarterly" ? 3 : 1; return <tr key={r.c.id} className="border-t"><td className="p-2">{r.c.name}</td><td className="p-2">{r.s?.plan} · {r.s?.billing_cycle}</td><td className="p-2">{r.n}</td><td className="p-2">{inr(r.m)}{t?.discount ? <span className="text-xs text-muted-foreground"> (−{t.discount}%)</span> : null}</td><td className="p-2">{inr(t?.implementation ?? 0)} {r.s?.implementation_paid ? <Tag>paid</Tag> : null}</td><td className="p-2 text-right"><div className="flex justify-end gap-1">{r.s && <Button size="sm" variant="outline" onClick={() => raise(r.c.id, r.m * mult, `${period} (${r.s!.billing_cycle})`)}>Raise {inr(r.m * mult)}</Button>}{r.s && !r.s.implementation_paid && (t?.implementation ?? 0) > 0 && <Button size="sm" variant="ghost" onClick={() => raise(r.c.id, t!.implementation, "Implementation fee")}>Implementation</Button>}</div></td></tr>; })}</tbody></table></div>
      </Panel>
      <Panel title="Invoices">
        {invoices.map((i) => <div key={i.id} className="flex items-center justify-between border-t py-2 text-sm"><span>{name(i.company_id)} · {i.period} · <b>{inr(Number(i.amount))}</b> · due {i.due_date}</span><span className="flex items-center gap-2"><Tag>{i.status}</Tag>{i.status === "due" && <><Button size="sm" variant="outline" onClick={() => setStatus(i.id, "paid")}>Mark paid</Button><Button size="sm" variant="ghost" onClick={() => setStatus(i.id, "void")}>Void</Button></>}</span></div>)}
        {!invoices.length && <p className="text-sm text-muted-foreground">No invoices recorded.</p>}
      </Panel>
    </div>
  );
}

function Manage({ company, sub, plans, invites, onClose }: { company: Co; sub: (SubRow & Sub) | undefined; plans: Plan[]; invites: Ov["invites"]; onClose: () => void }) {
  const refresh = useRefresh(); const doImport = useServerFn(importEmployees); const setLogo = useServerFn(uploadLogo);
  const [s, setS] = useState({ plan: sub?.plan ?? plans[0]?.code ?? "", status: sub?.status ?? "trial", billing_cycle: sub?.billing_cycle ?? "monthly", custom_price_per_employee: sub?.custom_price_per_employee?.toString() ?? "", min_monthly: sub?.min_monthly?.toString() ?? "", implementation_fee: sub?.implementation_fee?.toString() ?? "", implementation_paid: sub?.implementation_paid ?? false, discount_pct: String(sub?.discount_pct ?? 0), employee_limit: sub?.employee_limit?.toString() ?? "", renewal_date: sub?.renewal_date ?? "", trial_ends_on: sub?.trial_ends_on ?? "", notes: sub?.notes ?? "" });
  const mods = useQuery({ queryKey: ["admin-modules", company.id], queryFn: async () => (await supabase.from("company_modules").select("module,enabled").eq("company_id", company.id)).data ?? [] });
  const setStatusFn = useServerFn(setCompanyStatus); const [acct, setAcct] = useState<string>(company.status);
  const nOrNull = (v: string) => (v.trim() === "" ? null : Number(v));
  const save = async () => {
    const row = { company_id: company.id, plan: s.plan, status: s.status, billing_cycle: s.billing_cycle, custom_price_per_employee: nOrNull(s.custom_price_per_employee), min_monthly: nOrNull(s.min_monthly), implementation_fee: nOrNull(s.implementation_fee), implementation_paid: s.implementation_paid, discount_pct: Number(s.discount_pct) || 0, employee_limit: nOrNull(s.employee_limit), renewal_date: s.renewal_date || null, trial_ends_on: s.trial_ends_on || null, notes: s.notes.slice(0, 1000), updated_at: new Date().toISOString(), user_limit: nOrNull(s.employee_limit) ?? plans.find((p) => p.code === s.plan)?.employee_limit ?? 50 };
    const { error } = await supabase.from("company_subscriptions").upsert(row);
    if (error) { toast.error(error.message); return; }
    await supabase.from("companies").update({ status: s.status === "past_due" ? "active" : s.status === "cancelled" ? "cancelled" : s.status }).eq("id", company.id);
    toast.success("Subscription saved"); refresh();
  };
  const activate = () => { const r = new Date(); r.setMonth(r.getMonth() + (s.billing_cycle === "annual" ? 12 : s.billing_cycle === "quarterly" ? 3 : 1)); setS({ ...s, status: "active", renewal_date: r.toISOString().slice(0, 10) }); toast.message("Set to Active with next renewal date — press Save to confirm"); };
  const toggle = async (module: string, enabled: boolean) => { const { error } = await supabase.from("company_modules").upsert({ company_id: company.id, module, enabled }); if (error) { toast.error(error.message); return; } void mods.refetch(); };
  const onCsv = async (file: File) => {
    const lines = (await file.text()).split(/\r?\n/).filter((l) => l.trim());
    const head = lines.shift()!.split(",").map((h) => h.trim().toLowerCase());
    const rows = lines.map((l) => Object.fromEntries(l.split(",").map((v, i) => [head[i], v.trim()])));
    try { const r = await doImport({ data: { companyId: company.id, rows: rows as never } }); toast.success(`${r.imported} employees imported`); refresh(); }
    catch (e) { toast.error(e instanceof Error ? e.message.slice(0, 300) : "Import failed"); }
  };
  const onLogo = async (file: File) => {
    const path = `${company.id}/logo-${Date.now()}.${file.name.split(".").pop()}`;
    const up = await supabase.storage.from("company-logos").upload(path, file, { upsert: true });
    if (up.error) { toast.error(up.error.message); return; }
    await setLogo({ data: { companyId: company.id, path } }); toast.success("Logo uploaded"); refresh();
  };
  const off = new Set((mods.data ?? []).filter((m) => !m.enabled).map((m) => m.module));
  const plan = plans.find((p) => p.code === s.plan);
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90dvh] w-[calc(100%-2rem)] max-w-3xl overflow-y-auto"><DialogHeader className="min-w-0 pr-5"><DialogTitle className="break-words leading-snug">{company.name} · {company.company_code}</DialogTitle></DialogHeader>
        <Tabs defaultValue="sub" className="min-w-0">
          <TabsList><TabsTrigger value="sub">Subscription</TabsTrigger><TabsTrigger value="modules">Modules</TabsTrigger><TabsTrigger value="people">Invites & import</TabsTrigger></TabsList>
          <TabsContent value="sub" className="space-y-3">
            {!company.is_demo && <div className="flex flex-wrap items-end gap-2 rounded border p-3"><Lbl label="Account status (Suspended / Expired / Pending blocks all new records)"><Sel value={acct} onChange={(e) => setAcct(e.target.value)} options={[["trial", "Trial"], ["pending", "Pending"], ["active", "Active"], ["expired", "Expired"], ["suspended", "Suspended"]]} /></Lbl><Button variant="outline" onClick={async () => { try { await setStatusFn({ data: { companyId: company.id, status: acct as "active" } }); toast.success("Account status saved"); refresh(); } catch (e) { toast.error(e instanceof Error ? e.message : "Failed"); } }}>Save status</Button></div>}
            <div className="grid gap-3 sm:grid-cols-3">
              <Lbl label="Plan"><Sel value={s.plan} onChange={(e) => setS({ ...s, plan: e.target.value })} options={plans.map((p) => [p.code, p.name] as [string, string])} /></Lbl>
              <Lbl label="Status"><Sel value={s.status} onChange={(e) => setS({ ...s, status: e.target.value })} options={[["trial", "Trial"], ["active", "Active"], ["past_due", "Past due"], ["cancelled", "Cancelled"]]} /></Lbl>
              <Lbl label="Billing cycle"><Sel value={s.billing_cycle} onChange={(e) => setS({ ...s, billing_cycle: e.target.value })} options={[["monthly", "Monthly"], ["quarterly", "Quarterly"], ["annual", "Annual"]]} /></Lbl>
              <Lbl label={`Custom ₹/employee (plan ${plan?.price_per_employee ?? "—"})`}><Inp type="number" min="0" value={s.custom_price_per_employee} onChange={(e) => setS({ ...s, custom_price_per_employee: e.target.value })} placeholder="Plan price" /></Lbl>
              <Lbl label={`Minimum monthly (plan ${plan?.min_monthly ?? "—"})`}><Inp type="number" min="0" value={s.min_monthly} onChange={(e) => setS({ ...s, min_monthly: e.target.value })} placeholder="Plan minimum" /></Lbl>
              <Lbl label="Discount %"><Inp type="number" min="0" max="100" value={s.discount_pct} onChange={(e) => setS({ ...s, discount_pct: e.target.value })} /></Lbl>
              <Lbl label={`Implementation fee (plan ${plan?.implementation_fee ?? "—"})`}><Inp type="number" min="0" value={s.implementation_fee} onChange={(e) => setS({ ...s, implementation_fee: e.target.value })} placeholder="Plan fee" /></Lbl>
              <Lbl label={`Active employee limit (plan ${plan?.employee_limit ?? "—"})`}><Inp type="number" min="1" value={s.employee_limit} onChange={(e) => setS({ ...s, employee_limit: e.target.value })} placeholder="Plan limit" /></Lbl>
              <Lbl label="Implementation paid"><Switch checked={s.implementation_paid} onCheckedChange={(v) => setS({ ...s, implementation_paid: v })} /></Lbl>
              <Lbl label="Trial ends"><Inp type="date" value={s.trial_ends_on} onChange={(e) => setS({ ...s, trial_ends_on: e.target.value })} /></Lbl>
              <Lbl label="Renewal date"><Inp type="date" value={s.renewal_date} onChange={(e) => setS({ ...s, renewal_date: e.target.value })} /></Lbl>
            </div>
            <Lbl label="Notes"><Inp maxLength={1000} value={s.notes} onChange={(e) => setS({ ...s, notes: e.target.value })} /></Lbl>
            <p className="text-xs text-muted-foreground">When a trial passes its end date, or a renewal is more than 7 days overdue, or the status is past due / cancelled, the company keeps read access but the database refuses new records.</p>
            <div className="flex gap-2">{s.status !== "active" && <Button variant="secondary" onClick={activate}>Convert / activate manually</Button>}<Button onClick={save}>Save</Button></div>
          </TabsContent>
          <TabsContent value="modules">
            <p className="mb-2 text-xs text-muted-foreground">A module works only if it is in the plan <b>and</b> switched on here. Enforced by the database.</p>
            <div className="grid gap-2 sm:grid-cols-2">{MODULES.map((m) => { const inPlan = !plan || plan.modules.length === 0 || plan.modules.includes(m.key); return <label key={m.key} className="flex items-center justify-between rounded border p-2 text-sm"><span>{m.label}{!inPlan && <span className="ml-2 text-xs text-muted-foreground">not in plan</span>}</span><Switch disabled={!inPlan} checked={inPlan && !off.has(m.key)} onCheckedChange={(v) => toggle(m.key, v)} /></label>; })}</div>
          </TabsContent>
          <TabsContent value="people" className="min-w-0 space-y-4">
            <CompanyInvitations companyId={company.id} invites={invites} refresh={refresh} />
            <div className="border-t pt-3"><div className="text-sm font-semibold">Import employees (CSV)</div>
              <p className="text-xs text-muted-foreground">Header: id,name,email,designation,department,joining_date,location,phone,employment_type,classification,manager_id. Fictional or company-provided work data only — no PAN, Aadhaar or bank details. Plan employee limit applies.</p>
              <input type="file" accept=".csv,text/csv" className="mt-2" onChange={(e) => e.target.files?.[0] && onCsv(e.target.files[0])} /></div>
            <div className="border-t pt-3"><div className="text-sm font-semibold">Company logo</div><p className="text-xs text-muted-foreground">PNG, JPG, WEBP or SVG up to 2 MB.{company.logo_url ? " A logo is on file." : ""}</p><input type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" className="mt-2" onChange={(e) => e.target.files?.[0] && onLogo(e.target.files[0])} /></div>
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}

type Reg = Ov["registrations"][number];
function Requests({ regs, plans }: { regs: Reg[]; plans: Plan[] }) {
  const run = useServerFn(reviewRegistration); const refresh = useRefresh();
  const [codes, setCodes] = useState<Record<string, string>>({}); const [subdomains, setSubdomains] = useState<Record<string, string>>({}); const [activation, setActivation] = useState<ActivationDetails | null>(null);
  const act = async (r: Reg, decision: "approve" | "reject") => {
    try {
      const res = await run({ data: { id: r.id, decision, code: codes[r.id] || undefined, subdomain: subdomains[r.id] || undefined, plan: r.preferred_plan, note: "" } });
      if (res.token && res.workspace) { const workspace = res.workspace as unknown as WorkspaceLink; setActivation({ link: inviteUrl(res.token, workspace), workspace, email: r.email }); toast.success("Company and workspace mapping created. Share the activation instructions."); } else toast.success("Registration rejected");
      refresh();
    } catch (e) { toast.error(e instanceof Error ? e.message : "Failed"); }
  };
  return (
    <div className="space-y-3">
      {activation && <ActivationNotice details={activation} />}
      <Panel title="Registration requests">
        {regs.map((r) => <div key={r.id} className="space-y-2 border-t py-3 text-sm">
          <div className="flex flex-wrap items-center justify-between gap-2"><span><b>{r.company_name}</b> · {r.industry} · {r.employee_strength} employees · plan <b>{plans.find((p) => p.code.toLowerCase().replace(/[^a-z0-9]/g, "") === r.preferred_plan.replace(/[^a-z0-9]/g, ""))?.name ?? r.preferred_plan}</b></span><Tag>{r.status}</Tag></div>
          <div className="text-xs text-muted-foreground">{r.contact_person} ({r.designation}) · {r.email} · {r.mobile} · {r.address}{r.gstin ? ` · GSTIN ${r.gstin}` : ""} · {new Date(r.created_at).toLocaleString("en-IN")}</div>
          {r.requirements && <div className="text-xs">Needs: {r.requirements}</div>}
          {r.status === "pending" && <div className="flex flex-wrap gap-2"><Inp className="w-44" placeholder="Company code e.g. ACME" value={codes[r.id] ?? ""} onChange={(e) => setCodes({ ...codes, [r.id]: e.target.value.toUpperCase() })} /><Inp className="w-44" placeholder="Subdomain (optional)" value={subdomains[r.id] ?? ""} onChange={(e) => setSubdomains({ ...subdomains, [r.id]: e.target.value.toLowerCase() })} /><Button size="sm" disabled={!/^[A-Z0-9-]{3,20}$/.test(codes[r.id] ?? "")} onClick={() => act(r, "approve")}>Approve as Trial</Button><Button size="sm" variant="ghost" onClick={() => act(r, "reject")}>Reject</Button></div>}
        </div>)}
        {!regs.length && <p className="text-sm text-muted-foreground">No registration requests yet.</p>}
      </Panel>
    </div>
  );
}
