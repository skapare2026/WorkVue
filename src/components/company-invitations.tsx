import { useRef, useState } from "react";
import { Copy, Loader2, RefreshCw, Mail, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Inp, Lbl, Sel, Tag } from "@/components/kit";
import { supabase } from "@/integrations/supabase/client";
import { invitationError, invitationStatus, type InvitationState } from "@/lib/invitations";
import { toast } from "sonner";
import type { Database } from "@/integrations/supabase/types";

type Role = Database["public"]["Enums"]["app_role"];
type Invitation = InvitationState & { id: string; email: string; role: Role; created_at: string };
const roles: [Role, string][] = [["hr_admin", "HR Admin"], ["finance_manager", "Finance Manager"], ["technical_manager", "Technical Manager"], ["manager", "Reporting Manager"], ["employee", "Employee"]];
type CreatedInvitation = { id: string; token: string };
function isCreatedInvitation(value: unknown): value is CreatedInvitation {
  return !!value && typeof value === "object" && "id" in value && typeof value.id === "string" && "token" in value && typeof value.token === "string";
}

export function CompanyInvitations({ companyId, invites, refresh }: { companyId: string; invites: Invitation[]; refresh: () => void }) {
  const [form, setForm] = useState({ email: "", role: "hr_admin" as Role, employee: "" });
  const [busy, setBusy] = useState<string | null>(null);
  const submitting = useRef(false);
  // Hash-only storage means existing links cannot be recovered. Raw links stay in this dialog's memory only.
  const [links, setLinks] = useState<Record<string, string>>({});
  const [latest, setLatest] = useState("");
  const remember = (id: string, token: string) => {
    const url = `${window.location.origin}/accept-invite?token=${encodeURIComponent(token)}`;
    setLinks((old) => ({ ...old, [id]: url })); setLatest(url);
  };
  const copy = async (url: string) => {
    try { await navigator.clipboard.writeText(url); toast.success("Invitation link copied"); }
    catch { toast.message("Select and copy the invitation link shown below."); }
  };
  const perform = async (key: string, fn: () => Promise<void>) => {
    if (submitting.current) return;
    submitting.current = true; setBusy(key);
    try { await fn(); refresh(); } catch (error) { toast.error(invitationError(error)); }
    finally { submitting.current = false; setBusy(null); }
  };
  const create = () => perform("create", async () => {
    const { data, error } = await supabase.rpc("create_company_invitation", { _company: companyId, _email: form.email.trim(), _role: form.role, ...(form.employee.trim() ? { _employee: form.employee.trim() } : {}) });
    if (error) throw error;
    if (!isCreatedInvitation(data)) throw new Error("No invitation returned");
    remember(data.id, data.token); setForm({ ...form, email: "", employee: "" });
    toast.success("Invitation created — valid for 48 hours. Email was not sent; sender setup is required.");
  });
  const regenerate = (id: string) => perform(id, async () => {
    const { data, error } = await supabase.rpc("resend_invitation", { _id: id });
    if (error) throw error;
    remember(id, data); toast.success("New invitation created — valid for 48 hours. The previous link no longer works.");
  });
  const revoke = (id: string) => perform(id, async () => {
    const { error } = await supabase.rpc("revoke_company_invitation", { _id: id });
    if (error) throw error;
    setLinks((old) => { const next = { ...old }; if (next[id] === latest) setLatest(""); delete next[id]; return next; });
    toast.success("Invitation revoked");
  });
  return <div className="min-w-0 space-y-3">
    <h3 className="text-sm font-semibold">Invite a user</h3>
    <div className="grid min-w-0 gap-2 sm:grid-cols-2">
      <Lbl label="Email address"><Inp type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></Lbl>
      <Lbl label="Role"><Sel value={form.role} onChange={(e) => { const role = roles.find(([value]) => value === e.target.value)?.[0]; if (role) setForm({ ...form, role }); }} options={roles} /></Lbl>
      <Lbl label="Employee ID (optional)"><Inp value={form.employee} onChange={(e) => setForm({ ...form, employee: e.target.value })} /></Lbl>
      <div className="flex items-end"><Button disabled={busy !== null || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())} onClick={() => void create()}>{busy === "create" && <Loader2 className="size-4 animate-spin" />}Create link</Button></div>
    </div>
    {latest && <div className="flex items-center gap-2"><Inp aria-label="Invitation link" readOnly value={latest} /><Button size="icon" variant="outline" aria-label="Copy new invitation link" title="Copy new invitation link" onClick={() => void copy(latest)}><Copy className="size-4" /></Button></div>}
    <p className="text-xs text-muted-foreground">Email sending: not configured. Links can be shared manually. For security, saved links cannot be recovered; regenerate a link if it is no longer available here.</p>
    <div className="min-w-0 max-w-full overflow-x-auto"><table className="w-full text-sm"><thead className="text-left text-xs text-muted-foreground"><tr>{["Email Address", "Role", "Created Date", "Expiry Date", "Invitation Status", "Email Delivery", "Actions"].map((label) => <th className="whitespace-nowrap p-2" key={label}>{label}</th>)}</tr></thead>
      <tbody>{invites.map((invite) => { const status = invitationStatus(invite); const actionable = status === "Pending" || status === "Expired"; const link = links[invite.id]; return <tr key={invite.id} className="border-t">
        <td className="p-2">{invite.email}</td><td className="whitespace-nowrap p-2">{roles.find(([value]) => value === invite.role)?.[1] ?? invite.role}</td><td className="whitespace-nowrap p-2">{new Date(invite.created_at).toLocaleString()}</td><td className="whitespace-nowrap p-2">{new Date(invite.expires_at).toLocaleString()}</td><td className="p-2"><Tag>{status}</Tag></td><td className="p-2 text-muted-foreground">Not tracked</td>
        <td className="p-2"><div className="flex gap-1">{actionable && <>
          <Button size="icon" variant="ghost" disabled={busy !== null || status !== "Pending" || !link} title={link ? "Copy invitation link" : "Regenerate to obtain a new secure link"} aria-label={`Copy invitation for ${invite.email}`} onClick={() => link && void copy(link)}><Copy className="size-4" /></Button>
          <Button size="icon" variant="ghost" disabled title="Email sender setup required" aria-label={`Resend email to ${invite.email}`}><Mail className="size-4" /></Button>
          <Button size="icon" variant="ghost" disabled={busy !== null} title="Regenerate invitation (invalidates the previous link)" aria-label={`Regenerate invitation for ${invite.email}`} onClick={() => void regenerate(invite.id)}>{busy === invite.id ? <Loader2 className="size-4 animate-spin" /> : <RefreshCw className="size-4" />}</Button>
          <Button size="icon" variant="ghost" disabled={busy !== null} title="Revoke invitation" aria-label={`Revoke invitation for ${invite.email}`} onClick={() => void revoke(invite.id)}><X className="size-4" /></Button>
        </>}</div></td>
      </tr>; })}{!invites.length && <tr><td colSpan={7} className="p-4 text-center text-muted-foreground">No invitations yet.</td></tr>}</tbody></table></div>
  </div>;
}