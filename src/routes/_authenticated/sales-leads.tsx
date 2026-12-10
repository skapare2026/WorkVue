import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Download, ShieldAlert } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { PageHeader, Panel } from "@/components/kit";
import { supabase } from "@/integrations/supabase/client";
import { useMyRoles } from "@/hooks/use-my-roles";

export const Route = createFileRoute("/_authenticated/sales-leads")({
  head: () => ({ meta: [{ property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }, { title: "Sales leads — WORKVUE" }, { name: "description", content: "Demo and sales enquiries for Skapare staff." }, { property: "og:title", content: "Sales leads — Skapare — WORKVUE" }, { property: "og:description", content: "Skapare staff lead dashboard." }, { name: "robots", content: "noindex" }] }),
  component: Leads,
});

const STATUSES = ["New", "Contacted", "Qualified", "Won", "Lost"];
const KIND: Record<string, string> = { demo: "Live demo", sales: "Contact sales", book_demo: "Book demo" };

function Leads() {
  const me = useMyRoles(); const qc = useQueryClient();
  // RLS returns rows only to Skapare staff; this check just shows a friendly message.
  const q = useQuery({ queryKey: ["demo-leads"], enabled: me.isPlatformStaff, queryFn: async () => {
    const { data, error } = await supabase.from("demo_leads").select("*").order("created_at", { ascending: false }).limit(500);
    if (error) throw error; return data;
  } });
  if (me.loading) return null;
  if (!me.isPlatformStaff) return <Panel title="Restricted"><p className="flex items-center gap-2 text-sm text-muted-foreground"><ShieldAlert className="size-4" /> Only authorised Skapare staff can view sales leads.</p></Panel>;
  const rows = q.data ?? [];
  const setStatus = async (id: string, status: string) => {
    const { error } = await supabase.from("demo_leads").update({ status }).eq("id", id);
    if (error) { toast.error(error.message); return; }
    qc.invalidateQueries({ queryKey: ["demo-leads"] });
  };
  const csv = () => {
    const cols = ["created_at", "kind", "full_name", "company_name", "email", "phone", "industry", "employee_count", "demo_role", "status", "message"] as const;
    const esc = (v: unknown) => { let t = String(v ?? ""); if (/^[=+\-@\t\r]/.test(t)) t = "'" + t; return `"${t.replace(/"/g, '""')}"`; };
    const body = [cols.join(","), ...rows.map((r) => cols.map((c) => esc(r[c])).join(","))].join("\n");
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([body], { type: "text/csv" })); a.download = "skapare-leads.csv"; a.click();
  };
  const by = (k: string) => rows.filter((r) => r.kind === k).length;
  return (
    <div className="space-y-5">
      <PageHeader title="Sales leads" desc="Demo and sales enquiries from the public website · Skapare staff only" />
      <div className="grid gap-3 sm:grid-cols-4">
        {[["Total", rows.length], ["Live demos", by("demo")], ["Demo bookings", by("book_demo")], ["Sales enquiries", by("sales")]].map(([k, v]) => (
          <div key={k} className="rounded-xl border bg-card p-4"><div className="font-display text-2xl font-extrabold">{v}</div><div className="text-xs text-muted-foreground">{k}</div></div>
        ))}
      </div>
      <Panel title="Enquiries">
        <div className="mb-3 flex justify-end"><Button size="sm" variant="outline" onClick={csv} disabled={!rows.length}><Download /> Export CSV</Button></div>
        {!rows.length && <p className="text-sm text-muted-foreground">{q.isLoading ? "Loading…" : "No enquiries yet."}</p>}
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-left text-xs text-muted-foreground"><tr><th className="p-2">Received</th><th className="p-2">Type</th><th className="p-2">Name</th><th className="p-2">Company</th><th className="p-2">Contact</th><th className="p-2">Industry · Size</th><th className="p-2">Demo role</th><th className="p-2">Status</th></tr></thead>
            <tbody>{rows.map((r) => (
              <tr key={r.id} className="border-t align-top">
                <td className="p-2 whitespace-nowrap">{new Date(r.created_at).toLocaleString("en-IN")}</td>
                <td className="p-2">{KIND[r.kind] ?? r.kind}</td>
                <td className="p-2 font-medium">{r.full_name}{r.message && <div className="max-w-xs text-xs font-normal text-muted-foreground">{r.message}</div>}</td>
                <td className="p-2">{r.company_name}</td>
                <td className="p-2"><div>{r.email}</div><div className="text-xs text-muted-foreground">{r.phone}</div></td>
                <td className="p-2">{r.industry}<div className="text-xs text-muted-foreground">{r.employee_count}</div></td>
                <td className="p-2">{r.demo_role?.replace(/_/g, " ") ?? "—"}</td>
                <td className="p-2"><select className="rounded border bg-background px-2 py-1" value={r.status} onChange={(e) => setStatus(r.id, e.target.value)}>{STATUSES.map((s) => <option key={s}>{s}</option>)}</select></td>
              </tr>))}</tbody>
          </table>
        </div>
      </Panel>
    </div>
  );
}
