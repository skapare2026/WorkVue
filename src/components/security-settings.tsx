import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Loader2, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Panel } from "@/components/kit";
import { AdminMfa, RecoveryCodes } from "@/components/admin-mfa";
import { generateRecoveryCodes, mfaStatus, staffResetMfa } from "@/lib/mfa.functions";
import { NativeNotifications } from "@/components/native-notifications";

const msg = (e: unknown) => toast.error(e instanceof Error ? e.message : "Something went wrong");

/** The signed-in user's own two-factor controls. */
export function MySecurityPanel() {
  const status = useServerFn(mfaStatus);
  const issue = useServerFn(generateRecoveryCodes);
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["mfa-status"], queryFn: async () => {
    const [{ data: aal }, { data: f }, s] = await Promise.all([supabase.auth.mfa.getAuthenticatorAssuranceLevel(), supabase.auth.mfa.listFactors(), status()]);
    return { level: aal?.currentLevel ?? "aal1", factor: f?.totp.find((x) => x.status === "verified") ?? null, ...s };
  } });
  const [codes, setCodes] = useState<string[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [setup, setSetup] = useState(false);
  const d = q.data;
  if (setup) return <div className="space-y-3"><Button variant="outline" onClick={() => { setSetup(false); void qc.invalidateQueries(); }}>Back to Security</Button><AdminMfa force><div className="space-y-3"><p>Authenticator verified.</p><Button onClick={() => { setSetup(false); void qc.invalidateQueries(); }}>Return to Security</Button></div></AdminMfa></div>;
  return (
    <Panel title="Account Settings · Security">
      {codes ? <RecoveryCodes codes={codes} onDone={() => { setCodes(null); void q.refetch(); }} /> : !d ? <Loader2 className="animate-spin" /> : (
        <div className="space-y-3 text-sm">
          <p className="flex items-center gap-2"><ShieldCheck className="size-4 text-accent" />{d.factor ? <>Authenticator active{d.level === "aal2" ? " · verified this session" : ""}</> : "No authenticator set up"}</p>
          <p className="text-muted-foreground">MFA is optional unless your organization requires it. Existing authenticator and recovery codes are retained.</p>
          {(!d.factor || d.level !== "aal2") && <Button variant="outline" onClick={() => setSetup(true)}>{d.factor ? "Verify or recover authenticator" : "Set up optional MFA"}</Button>}
          {d.factor && <p className="text-muted-foreground">Recovery codes remaining: <b>{d.recoveryRemaining}</b></p>}
          {d.factor && d.level === "aal2" && <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" disabled={busy} onClick={async () => { if (!confirm("Create new recovery codes? Your current codes will stop working.")) return; setBusy(true); try { setCodes((await issue()).codes); } catch (e) { msg(e); } finally { setBusy(false); } }}>New recovery codes</Button>
            <Button variant="outline" size="sm" disabled={busy} onClick={async () => { if (!d.factor || !confirm("Remove your authenticator? You can set up another from Security. Organization requirements still apply.")) return; setBusy(true); try { const r = await supabase.auth.mfa.unenroll({ factorId: d.factor.id }); if (r.error) throw r.error; await supabase.auth.refreshSession(); await qc.invalidateQueries(); } catch (e) { msg(e); } finally { setBusy(false); } }}>Remove authenticator</Button>
          </div>}
        </div>
      )}
      <NativeNotifications />
    </Panel>
  );
}

/** HR Admin: require two-factor sign-in for employees of this organization. */
export function EmployeeMfaPolicy({ required }: { required: boolean }) {
  const qc = useQueryClient();
  const [on, setOn] = useState(required);
  const [busy, setBusy] = useState(false);
  return (
    <Panel title="Employee two-factor policy">
      <label className="flex items-center justify-between gap-3 text-sm"><span>Require an authenticator app for all employees</span>
        <Switch checked={on} disabled={busy} onCheckedChange={async (v) => { setBusy(true); try { const { error } = await supabase.rpc("set_employee_mfa_required", { _on: v }); if (error) throw error; setOn(v); toast.success(v ? "Employees must now use two-factor sign-in" : "Employee two-factor sign-in is optional"); await qc.invalidateQueries({ queryKey: ["my-company"] }); } catch (e) { msg(e); } finally { setBusy(false); } }} />
      </label>
      <p className="mt-2 text-xs text-muted-foreground">Applies only to employee accounts in your organization. Other roles follow the organization-wide policy.</p>
    </Panel>
  );
}

export function OrganizationMfaPolicy({ required }: { required: boolean }) {
  const qc = useQueryClient();
  const [on, setOn] = useState(required);
  const [busy, setBusy] = useState(false);
  return <Panel title="Organization MFA policy"><label className="flex items-center justify-between gap-3 text-sm"><span>Require MFA for every account in this organization</span><Switch checked={on} disabled={busy} onCheckedChange={async (value) => {
    if (value && !confirm("Require MFA for everyone in this organization, including HR and Finance? Users will need an authenticator at their next access.")) return;
    setBusy(true);
    try { const { error } = await supabase.rpc("set_organization_mfa_required", { _on: value }); if (error) throw error; setOn(value); toast.success(value ? "Organization MFA required" : "Organization MFA optional"); await qc.invalidateQueries({ queryKey: ["my-company"] }); await qc.invalidateQueries({ queryKey: ["mfa-requirement"] }); }
    catch (e) { msg(e); } finally { setBusy(false); }
  }} /></label><p className="mt-2 text-xs text-muted-foreground">Optional by default. Only your authorized HR Administrator can change this policy; changes are recorded. The Platform Super Admin portal is independent.</p></Panel>;
}

/** Platform staff: reset two-factor for a user who lost both device and recovery codes. */
export function StaffMfaReset() {
  const reset = useServerFn(staffResetMfa);
  const [email, setEmail] = useState("");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <Panel title="Two-factor account recovery">
      <p className="mb-3 text-sm text-muted-foreground">Only after verifying the person’s identity outside WORKVUE. Removes their authenticator and recovery codes, signs them out everywhere and records the reset.</p>
      <div className="grid gap-2 sm:grid-cols-2"><Input aria-label="Account email" placeholder="Account email" value={email} onChange={(e) => setEmail(e.target.value)} /><Input aria-label="Reason" placeholder="Reason and how identity was verified" value={reason} onChange={(e) => setReason(e.target.value)} /></div>
      <Button className="mt-3" variant="destructive" size="sm" disabled={busy || !email.includes("@") || reason.trim().length < 10} onClick={async () => { if (!confirm(`Reset two-factor authentication for ${email}?`)) return; setBusy(true); try { await reset({ data: { email, reason } }); toast.success("Authenticator reset. Organization requirements remain unchanged."); setEmail(""); setReason(""); } catch (e) { msg(e); } finally { setBusy(false); } }}>{busy && <Loader2 className="animate-spin" />}Reset two-factor</Button>
    </Panel>
  );
}
