import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Inp, Lbl, Notice, Panel, Sel, Tag } from "@/components/kit";
import { supabase } from "@/integrations/supabase/client";
import { validSubdomain, workspaceIssue } from "@/lib/tenant-host";

const STATUS: [string, string][] = [["pending_configuration", "Pending DNS Configuration"], ["pending_verification", "Pending Verification"], ["active", "Active"], ["failed", "Failed"], ["suspended", "Suspended"]];
const label = (s: string) => STATUS.find(([v]) => v === s)?.[1] ?? s;

/** Platform staff only (RLS): customer subdomain registry, resolution diagnostics and DNS steps. */
export function DomainAdmin({ companies }: { companies: { id: string; name: string; is_demo: boolean }[] }) {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["company-domains"], queryFn: async () => {
    const { data, error } = await supabase.from("company_domains").select("*").order("created_at");
    if (error) throw error;
    return data ?? [];
  } });
  const failures = useQuery({ queryKey: ["workspace-resolution-failures"], queryFn: async () => {
    const { data, error } = await supabase.from("workspace_resolution_failures").select("id,hostname,reason,company_id,occurrences,last_seen_at,last_error").order("last_seen_at", { ascending: false }).limit(100);
    if (error) throw error;
    return data ?? [];
  } });
  const [f, setF] = useState({ company_id: "", subdomain: "" });
  const refresh = () => { void qc.invalidateQueries({ queryKey: ["company-domains"] }); void qc.invalidateQueries({ queryKey: ["workspace-resolution-failures"] }); };
  async function add() {
    if (!f.company_id || !validSubdomain(f.subdomain)) { toast.error("Choose a customer and a valid, non-reserved subdomain"); return; }
    const { error } = await supabase.from("company_domains").insert({ company_id: f.company_id, subdomain: f.subdomain.toLowerCase(), hostname: "pending" });
    if (error) { toast.error(error.message.includes("duplicate") ? "That subdomain is already taken" : error.message); return; }
    toast.success("Domain registered as Pending Configuration"); setF({ company_id: "", subdomain: "" }); refresh();
  }
  async function update(id: string, patch: { status?: string; dns_verified_at?: string; https_verified_at?: string }) {
    const { error } = await supabase.from("company_domains").update(patch).eq("id", id);
    if (error) toast.error(error.message); else { toast.success("Saved"); refresh(); }
  }
  return (
    <div className="space-y-4">
      <Notice>Mark a domain <b>Active</b> only after it shows Active in Lovable's Domains page (DNS verified and HTTPS certificate issued). The database refuses Active without both checks recorded.</Notice>
      <Panel title="Register a customer subdomain">
        <div className="flex flex-wrap items-end gap-2">
          <Lbl label="Customer"><Sel value={f.company_id} onChange={(e) => setF({ ...f, company_id: e.target.value })} options={[["", "Select…"], ...companies.map((c) => [c.id, c.name + (c.is_demo ? " (demo)" : "")] as [string, string])]} /></Lbl>
          <Lbl label="Subdomain"><Inp value={f.subdomain} onChange={(e) => setF({ ...f, subdomain: e.target.value })} placeholder="acme" /></Lbl>
          <span className="pb-2 text-sm text-muted-foreground">.skapare.app</span>
          <Button onClick={add}>Add domain</Button>
        </div>
      </Panel>
      <Panel title="Domain registry">
        {q.isError && <Notice>Could not load the domain registry. {q.error instanceof Error ? q.error.message : "Please retry."} <Button size="sm" variant="outline" onClick={() => void q.refetch()}>Retry</Button></Notice>}
        {(q.data ?? []).map((d) => (
          <div key={d.id} className="flex flex-wrap items-center gap-2 border-t py-2 text-sm">
            <b className="min-w-48">{d.hostname}</b>
            <span className="text-muted-foreground">{companies.find((c) => c.id === d.company_id)?.name}</span>
            <Tag>{label(d.status)}</Tag>
            <span className="text-xs text-muted-foreground">DNS {d.dns_verified_at ? "✓" : "—"} · HTTPS {d.https_verified_at ? "✓" : "—"}</span>
            <div className="ml-auto flex flex-wrap gap-1">
              <Button size="sm" variant="ghost" onClick={() => { void navigator.clipboard.writeText(`https://${d.hostname}/login`); toast.success("Customer login URL copied"); }}>Copy login URL</Button>
              {!d.dns_verified_at && <Button size="sm" variant="outline" onClick={() => update(d.id, { dns_verified_at: new Date().toISOString(), status: "pending_verification" })}>DNS verified</Button>}
              {d.dns_verified_at && !d.https_verified_at && <Button size="sm" variant="outline" onClick={() => update(d.id, { https_verified_at: new Date().toISOString() })}>HTTPS verified</Button>}
              <Sel aria-label={`Status for ${d.hostname}`} value={d.status} onChange={(e) => update(d.id, { status: e.target.value })} options={STATUS} />
            </div>
          </div>
        ))}
        {!q.isLoading && !q.isError && !q.data?.length && <p className="text-sm text-muted-foreground">No customer domains yet.</p>}
      </Panel>
      <Panel title="Workspace resolution failures" action={<Button size="sm" variant="outline" onClick={() => void failures.refetch()}>Refresh</Button>}>
        <p className="mb-2 text-xs text-muted-foreground">Aggregated by address and reason. No passwords, invitation tokens or customer records are logged.</p>
        {failures.isError && <Notice>Could not load resolution diagnostics. Administrator second-factor verification may be required.</Notice>}
        {(failures.data ?? []).map((failure) => <div key={failure.id} className="grid gap-1 border-t py-2 text-sm md:grid-cols-[1fr_auto]">
          <div><b>{failure.hostname}</b><div className="text-xs text-muted-foreground">{workspaceIssue(failure.reason).title} · {companies.find((c) => c.id === failure.company_id)?.name ?? "No active organization mapping"}{failure.last_error ? ` · ${failure.last_error}` : ""}</div></div>
          <div className="text-xs text-muted-foreground md:text-right">{failure.occurrences} occurrence{failure.occurrences === 1 ? "" : "s"}<br />{new Date(failure.last_seen_at).toLocaleString("en-IN")}</div>
        </div>)}
        {!failures.isLoading && !failures.isError && !failures.data?.length && <p className="text-sm text-muted-foreground">No workspace resolution failures logged.</p>}
      </Panel>
      <Panel title="How to connect a customer subdomain">
        <ol className="list-decimal space-y-1 pl-5 text-sm text-muted-foreground">
          <li>Register the subdomain above (status Pending Configuration). Customer approval also creates this entry automatically.</li>
          <li>In Lovable: Project Settings → Domains → Connect Domain, enter e.g. <b>acme.skapare.app</b>.</li>
          <li>At the skapare.app DNS provider add the A record and the <b>_lovable.acme</b> TXT record Lovable shows.</li>
          <li>When Lovable shows the domain Active, click <b>DNS verified</b> then <b>HTTPS verified</b>, then set status Active.</li>
          <li>Add <b>https://acme.skapare.app</b> to the allowed sign-in redirect URLs before inviting users.</li>
        </ol>
      </Panel>
    </div>
  );
}
