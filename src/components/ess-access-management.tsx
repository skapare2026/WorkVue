import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Copy, KeyRound, Loader2, RefreshCw, ShieldOff, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Inp, Panel, Tag } from "@/components/kit";
import { supabase } from "@/integrations/supabase/client";
import { useCompany } from "@/hooks/use-workspace";
import { useMyRoles } from "@/hooks/use-my-roles";
import { createEssInvitation, essAccessStatus, setEssAccess } from "@/lib/ess-access";
import { invitationError, invitationStatus } from "@/lib/invitations";

const LABELS = { active: "Active", deactivated: "Deactivated", invitation_pending: "Invitation pending", not_linked: "Not invited / not linked" } as const;

/** HR-only controls; the RPCs independently enforce company, role and access rules. */
export function EssAccessManagement() {
  const company = useCompany().data; const me = useMyRoles(); const qc = useQueryClient();
  const companyId = company?.id;
  const q = useQuery({
    queryKey: ["ess-access", companyId], enabled: !!companyId && me.isHR,
    queryFn: async () => {
      const [employees, invitations] = await Promise.all([
        supabase.from("employees").select("id,name,email,user_id,ess_access_disabled_at").eq("company_id", companyId!).order("name").limit(1000),
        supabase.from("company_invitations").select("id,email,role,employee_id,created_at,expires_at,accepted_at,revoked_at").eq("company_id", companyId!).eq("role", "employee").order("created_at", { ascending: false }).limit(300),
      ]);
      if (employees.error) throw employees.error; if (invitations.error) throw invitations.error;
      return { employees: employees.data ?? [], invitations: invitations.data ?? [] };
    },
  });
  const [busy, setBusy] = useState<string | null>(null);
  const [latest, setLatest] = useState<{ id: string; url: string } | null>(null);
  const refresh = async () => { await q.refetch(); await qc.invalidateQueries({ queryKey: ["org-employees", companyId] }); };
  const copy = async (url: string) => { try { await navigator.clipboard.writeText(url); toast.success("Secure activation link copied"); } catch { toast.message("Select and copy the activation link shown above."); } };
  const run = async (key: string, fn: () => Promise<void>) => { if (busy) return; setBusy(key); try { await fn(); await refresh(); } catch (error) { toast.error(invitationError(error)); } finally { setBusy(null); } };
  const createInvite = (employeeId: string, email: string) => run(`invite-${employeeId}`, async () => {
    if (!companyId) throw new Error("No company found");
    const created = await createEssInvitation(companyId, employeeId, email); setLatest(created);
    toast.success("Activation link created for 48 hours. Email was not sent.");
  });
  const resend = (id: string) => run(`resend-${id}`, async () => {
    const { data, error } = await supabase.rpc("resend_invitation", { _id: id }); if (error) throw error;
    const url = `${window.location.origin}/accept-invite?token=${encodeURIComponent(data)}`; setLatest({ id, url });
    toast.success("New activation link created. The previous link no longer works; email was not sent.");
  });
  const toggle = (employeeId: string, name: string, enable: boolean) => run(`toggle-${employeeId}`, async () => {
    if (!enable && !window.confirm(`Immediately block ${name}'s ESS and organization access? Employee and payroll records will be preserved.`)) return;
    await setEssAccess(employeeId, enable); setLatest(null); toast.success(enable ? "ESS access activated" : "ESS access deactivated immediately");
  });

  if (!me.isHR) return null;
  if (!companyId || company?.is_demo) return <Panel title="ESS Access Management"><p className="text-sm text-muted-foreground">ESS invitations and access controls apply to real customer accounts, not fictional demo employees.</p></Panel>;
  return <Panel title="ESS Access Management" className="space-y-4">
    <p className="text-sm text-muted-foreground">Activate or immediately deactivate employee app access, or create a secure 48-hour activation link. Deactivation preserves employee and payroll records. Email delivery is not configured; share links manually.</p>
    {latest && <div className="flex min-w-0 items-center gap-2"><Inp aria-label="New ESS activation link" readOnly value={latest.url} /><Button size="icon" variant="outline" aria-label="Copy ESS activation link" onClick={() => void copy(latest.url)}><Copy className="size-4" /></Button></div>}
    {q.isLoading && <p className="text-sm text-muted-foreground">Loading employee access…</p>}
    {q.isError && <div className="space-y-2"><p className="text-sm text-destructive">Employee access could not be loaded. No access status has been inferred.</p><Button size="sm" variant="outline" onClick={() => void q.refetch()}>Retry</Button></div>}
    {q.data && <div className="overflow-x-auto"><table className="w-full min-w-[940px] text-sm"><thead className="bg-muted/60 text-left text-xs text-muted-foreground"><tr>{["Employee", "Account link", "Invitation", "ESS access", "Actions"].map((h) => <th key={h} className="px-3 py-2.5 font-medium">{h}</th>)}</tr></thead><tbody className="divide-y">
      {q.data.employees.map((employee) => {
        const invitations = q.data.invitations.filter((i) => i.employee_id === employee.id || (!i.employee_id && i.email.toLowerCase() === employee.email.toLowerCase()));
        const invite = invitations[0]; const inviteState = invite ? invitationStatus(invite) : null;
        const state = essAccessStatus({ linked: !!employee.user_id, disabledAt: employee.ess_access_disabled_at, invitation: inviteState });
        const regenerable = invite && (inviteState === "Pending" || inviteState === "Expired");
        return <tr key={employee.id}>
          <td className="px-3 py-3"><b>{employee.name}</b><span className="block text-xs text-muted-foreground">{employee.id} · {employee.email}</span></td>
          <td className="px-3 py-3">{employee.user_id ? "Linked" : "Not linked"}</td>
          <td className="px-3 py-3">{inviteState ?? "None"}{invite && <span className="block text-xs text-muted-foreground">Expires {new Date(invite.expires_at).toLocaleString()}</span>}</td>
          <td className="px-3 py-3"><Tag>{LABELS[state]}</Tag></td>
          <td className="px-3 py-3"><div className="flex flex-wrap gap-2">
            {!employee.user_id && !employee.ess_access_disabled_at && (regenerable && invite ? <Button size="sm" variant="outline" disabled={!!busy} onClick={() => void resend(invite.id)}>{busy === `resend-${invite.id}` ? <Loader2 className="size-4 animate-spin" /> : <RefreshCw className="size-4" />}Resend link</Button> : <Button size="sm" variant="outline" disabled={!!busy} onClick={() => void createInvite(employee.id, employee.email)}>{busy === `invite-${employee.id}` ? <Loader2 className="size-4 animate-spin" /> : <KeyRound className="size-4" />}Create invitation</Button>)}
            {latest && invite?.id === latest.id && <Button size="sm" variant="ghost" onClick={() => void copy(latest.url)}><Copy className="size-4" />Copy link</Button>}
            <Button size="sm" variant={employee.ess_access_disabled_at ? "default" : "outline"} disabled={!!busy || (!employee.ess_access_disabled_at && me.employeeId === employee.id)} title={!employee.ess_access_disabled_at && me.employeeId === employee.id ? "You cannot deactivate your own access" : undefined} onClick={() => void toggle(employee.id, employee.name, !!employee.ess_access_disabled_at)}>
              {busy === `toggle-${employee.id}` ? <Loader2 className="size-4 animate-spin" /> : employee.ess_access_disabled_at ? <ShieldCheck className="size-4" /> : <ShieldOff className="size-4" />}{employee.ess_access_disabled_at ? "Activate ESS" : "Deactivate ESS"}
            </Button>
          </div></td>
        </tr>;
      })}
      {!q.data.employees.length && <tr><td colSpan={5} className="p-6 text-center text-muted-foreground">No employees found.</td></tr>}
    </tbody></table></div>}
  </Panel>;
}
