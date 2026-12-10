import { useEffect, useRef, useState, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Copy, Download, KeyRound, Loader2, LogOut, RefreshCw, ShieldCheck, Smartphone } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp";
import { BrandCrest } from "@/components/brand-crest";
import { authenticatorLabel } from "@/lib/mfa-rules";
import { needsMfaChallenge } from "@/lib/mfa-policy";
import { clearTenant } from "@/lib/hr-store";
import { generateRecoveryCodes, redeemRecoveryCode, verifyAuthenticatorCode } from "@/lib/mfa.functions";

const err = (e: unknown, f: string) => (e instanceof Error ? e.message : f);

export function useMfaRequirement() {
  return useQuery({
    queryKey: ["mfa-requirement"],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("my_mfa_requirement");
      if (error) throw error;
      const v = (data ?? {}) as { required?: boolean; account?: string };
      return { required: v.required === true, account: v.account ?? "Account" };
    },
  });
}

function useMfaState() {
  return useQuery({
    queryKey: ["admin-mfa"],
    staleTime: 0,
    queryFn: async () => {
      const [{ data: aal, error: e1 }, { data: f, error: e2 }] = await Promise.all([supabase.auth.mfa.getAuthenticatorAssuranceLevel(), supabase.auth.mfa.listFactors()]);
      if (e1) throw e1;
      if (e2) throw e2;
      const verified = f.totp.find((x) => x.status === "verified") ?? null;
      return { level: aal.currentLevel, verifiedId: verified?.id ?? null };
    },
  });
}

async function secureSignOut(qc: ReturnType<typeof useQueryClient>) {
  await qc.cancelQueries();
  qc.clear();
  clearTenant();
  await supabase.auth.signOut();
  window.location.assign("/auth");
}

/** Organization policy gate; force is used only when opening optional Account Security. */
export function AdminMfa({ children, account, force = false }: { children: ReactNode; account?: string; force?: boolean }) {
  const state = useMfaState();
  const req = useMfaRequirement();
  const [codes, setCodes] = useState<string[] | null>(null);
  const label = account ?? (req.data?.account && req.data.account !== "Account" ? req.data.account : "Super Admin");
  if (codes) return <Shell><RecoveryCodes codes={codes} onDone={() => setCodes(null)} /></Shell>;
  if (!force && req.data && !needsMfaChallenge(req.data.required, state.data?.level)) return <>{children}</>;
  if (!force && req.isPending) return <Shell><Loader2 className="mx-auto animate-spin" /></Shell>;
  if (!force && req.isError) return <Shell><p role="alert">Could not check organization security policy.</p><Button onClick={() => void req.refetch()}>Retry</Button></Shell>;
  if (state.data?.level === "aal2") return <>{children}</>;
  return (
    <Shell>
      {state.isError ? <p className="text-sm text-destructive">Could not check your verification status. <button className="underline" onClick={() => void state.refetch()}>Retry</button></p>
        : state.isPending ? <div className="flex justify-center py-10"><Loader2 className="size-6 animate-spin text-accent" /></div>
        : state.data.verifiedId ? <VerifyLogin factorId={state.data.verifiedId} />
        : <Enroll label={label} onEnrolled={setCodes} />}
    </Shell>
  );
}

function Shell({ children }: { children: ReactNode }) {
  const qc = useQueryClient();
  return (
    <div className="flex min-h-[70vh] items-center justify-center bg-linear-to-b from-primary/5 to-transparent px-4 py-10">
      <section className="w-full max-w-xl overflow-hidden rounded-2xl border bg-card shadow-lg">
        <header className="flex items-center gap-3 bg-primary px-6 py-4 text-primary-foreground">
          <BrandCrest className="size-9 shrink-0" />
          <div className="min-w-0"><p className="truncate text-sm font-semibold tracking-wide">WORKVUE</p><p className="truncate text-xs opacity-80">Two-factor authentication</p></div>
          <ShieldCheck className="ml-auto size-5 shrink-0 text-accent" />
        </header>
        <div className="space-y-5 p-6">{children}</div>
        <footer className="flex flex-wrap items-center justify-between gap-2 border-t bg-muted/40 px-6 py-3 text-xs text-muted-foreground">
          <span>Need help? support@skaparegroup.com</span>
          <Button variant="ghost" size="sm" onClick={() => void secureSignOut(qc)}><LogOut /> Sign out securely</Button>
        </footer>
      </section>
    </div>
  );
}

function CodeInput({ value, onChange, onComplete, disabled }: { value: string; onChange: (v: string) => void; onComplete: (v: string) => void; disabled: boolean }) {
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => { if (!disabled) ref.current?.focus(); }, [disabled]);
  return (
    <div className="flex justify-center">
      <InputOTP ref={ref} autoFocus maxLength={6} inputMode="numeric" pattern="^[0-9]*$" autoComplete="one-time-code" aria-label="Six-digit verification code" value={value} disabled={disabled}
        onChange={(v) => onChange(v.replace(/\D/g, ""))} onComplete={(x: string) => onComplete(x)}>
        <InputOTPGroup>{[0, 1, 2, 3, 4, 5].map((i) => <InputOTPSlot key={i} index={i} className="size-11 text-lg sm:size-12" />)}</InputOTPGroup>
      </InputOTP>
    </div>
  );
}

function useVerify(factorId: string | null, enrolling: boolean, onOk: () => void | Promise<void>) {
  const verify = useServerFn(verifyAuthenticatorCode);
  const qc = useQueryClient();
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const submit = async (value = code) => {
    if (!factorId || value.length !== 6 || busy) return;
    setBusy(true); setMsg("");
    try {
      const r = await verify({ data: { factorId, code: value, enrolling } });
      if (!r.ok) { setMsg(r.error); setCode(""); return; }
      const s = await supabase.auth.setSession({ access_token: r.access_token, refresh_token: r.refresh_token });
      if (s.error) throw s.error;
      await onOk();
      await qc.invalidateQueries();
    } catch (e) { setMsg(err(e, "Verification failed")); } finally { setBusy(false); }
  };
  return { code, setCode, busy, msg, submit };
}

function VerifyLogin({ factorId }: { factorId: string }) {
  const [recover, setRecover] = useState(false);
  const v = useVerify(factorId, false, () => { toast.success("Sign-in verified"); });
  if (recover) return <Recover onBack={() => setRecover(false)} />;
  return (
    <div className="space-y-5 text-center">
      <div><h1 className="text-xl font-semibold">Verify it’s you</h1><p className="mt-1 text-sm text-muted-foreground">Open Microsoft Authenticator or Google Authenticator and enter the 6-digit code for <b>WORKVUE</b>.</p></div>
      <CodeInput value={v.code} onChange={v.setCode} onComplete={(x) => void v.submit(x)} disabled={v.busy} />
      {v.msg && <p role="alert" className="text-sm text-destructive">{v.msg}</p>}
      <Button className="w-full" disabled={v.busy || v.code.length !== 6} onClick={() => void v.submit()}>{v.busy && <Loader2 className="animate-spin" />}Verify</Button>
      <button className="text-sm text-accent underline-offset-4 hover:underline" onClick={() => setRecover(true)}>Lost your device? Use a recovery code</button>
    </div>
  );
}

function Recover({ onBack }: { onBack: () => void }) {
  const redeem = useServerFn(redeemRecoveryCode);
  const qc = useQueryClient();
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const go = async () => {
    setBusy(true); setMsg("");
    try {
      const r = await redeem({ data: { code } });
      if (!r.ok) { setMsg(r.error); return; }
      await supabase.auth.refreshSession();
      toast.success("Recovery code accepted. Set up your new authenticator now.");
      await qc.invalidateQueries();
    } catch (e) { setMsg(err(e, "Recovery failed")); } finally { setBusy(false); }
  };
  return (
    <div className="space-y-4">
      <div><h1 className="text-xl font-semibold">Account recovery</h1><p className="mt-1 text-sm text-muted-foreground">Enter one of the recovery codes you saved when you set up two-factor authentication. Each code works once. Your old authenticator will be removed and you will set up a new one.</p></div>
      <Input autoFocus aria-label="Recovery code" placeholder="XXXXX-XXXXX" value={code} onChange={(e) => setCode(e.target.value)} className="text-center font-mono tracking-widest" maxLength={20} />
      {msg && <p role="alert" className="text-sm text-destructive">{msg}</p>}
      <Button className="w-full" disabled={busy || code.trim().length < 10} onClick={() => void go()}>{busy && <Loader2 className="animate-spin" />}Use recovery code</Button>
      <p className="text-xs text-muted-foreground">No recovery codes? Email support@skaparegroup.com from your registered address. A Skapare administrator verifies your identity and resets two-factor authentication; every reset is recorded.</p>
      <Button variant="ghost" className="w-full" onClick={onBack}>Back to code entry</Button>
    </div>
  );
}

type Enrollment = { id: string; qr: string; secret: string };

function Enroll({ label, onEnrolled }: { label: string; onEnrolled: (codes: string[]) => void }) {
  const issue = useServerFn(generateRecoveryCodes);
  const [e, setE] = useState<Enrollment | null>(null);
  const [busy, setBusy] = useState(false);
  const [manual, setManual] = useState(false);
  const name = authenticatorLabel(label);
  const start = async () => {
    setBusy(true);
    try {
      const { data: list, error: le } = await supabase.auth.mfa.listFactors();
      if (le) throw le;
      // Discard any earlier unfinished setup so its secret can never be activated.
      for (const f of list.all.filter((f) => f.factor_type === "totp" && f.status === "unverified")) {
        const r = await supabase.auth.mfa.unenroll({ factorId: f.id });
        if (r.error) throw r.error;
      }
      const { data, error } = await supabase.auth.mfa.enroll({ factorType: "totp", friendlyName: name, issuer: name });
      if (error) throw error;
      setE({ id: data.id, qr: data.totp.qr_code, secret: data.totp.secret });
    } catch (x) { toast.error(err(x, "Could not start setup")); } finally { setBusy(false); }
  };
  useEffect(() => { void start(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const v = useVerify(e?.id ?? null, true, async () => {
    const r = await issue();
    toast.success("Two-factor authentication is on");
    onEnrolled(r.codes);
  });
  const steps = [
    "Install Microsoft Authenticator or Google Authenticator on your phone.",
    "In the app, tap + (Add account), then choose Scan a QR code.",
    "Scan the code below, or enter the setup key manually.",
    `The account appears as “${name}”. Enter the 6-digit code it shows.`,
  ];
  return (
    <div className="space-y-5">
      <div><p className="text-xs font-semibold uppercase tracking-widest text-accent">First-time setup</p><h1 className="mt-1 text-xl font-semibold">Set up your authenticator</h1><p className="mt-1 text-sm text-muted-foreground">Add an authenticator to protect your WORKVUE account.</p></div>
      <ol className="space-y-2 text-sm">{steps.map((s, i) => <li key={s} className="grid grid-cols-[auto_minmax(0,1fr)] gap-3"><span className="flex size-6 items-center justify-center rounded-full bg-accent/15 text-xs font-semibold text-accent">{i + 1}</span><span>{s}</span></li>)}</ol>
      <div className="flex flex-wrap gap-2 text-xs text-muted-foreground"><span className="inline-flex items-center gap-1 rounded-full border px-2 py-1"><Smartphone className="size-3" />Microsoft Authenticator</span><span className="inline-flex items-center gap-1 rounded-full border px-2 py-1"><Smartphone className="size-3" />Google Authenticator</span></div>
      <div className="rounded-xl border bg-muted/30 p-4">
        {!e ? <div className="flex justify-center py-12"><Loader2 className="size-6 animate-spin text-accent" /></div> : (
          <div className="space-y-3 text-center">
            <img className="mx-auto size-48 rounded-lg bg-white p-2" src={e.qr} alt={`QR code to add ${name} to your authenticator`} />
            <p className="text-sm font-medium">{name}</p>
            {manual ? (
              <div className="space-y-1"><p className="text-xs text-muted-foreground">Setup key (time-based, 6 digits)</p><div className="flex items-center justify-center gap-2"><code className="break-all rounded bg-background px-2 py-1 text-sm tracking-wider">{e.secret.replace(/(.{4})/g, "$1 ").trim()}</code><Button size="icon" variant="ghost" aria-label="Copy setup key" onClick={() => void navigator.clipboard.writeText(e.secret).then(() => toast.success("Setup key copied"))}><Copy /></Button></div></div>
            ) : <button className="text-sm text-accent underline-offset-4 hover:underline" onClick={() => setManual(true)}><KeyRound className="mr-1 inline size-3.5" />Can’t scan? Enter a setup key</button>}
            <div><Button variant="outline" size="sm" disabled={busy || v.busy} onClick={() => { setE(null); setManual(false); v.setCode(""); void start(); }}><RefreshCw />Generate a new QR code</Button><p className="mt-1 text-xs text-muted-foreground">A new code cancels the previous one.</p></div>
          </div>
        )}
      </div>
      <CodeInput value={v.code} onChange={v.setCode} onComplete={(x) => void v.submit(x)} disabled={!e || v.busy} />
      {v.msg && <p role="alert" className="text-center text-sm text-destructive">{v.msg}</p>}
      <Button className="w-full" disabled={!e || v.busy || v.code.length !== 6} onClick={() => void v.submit()}>{v.busy && <Loader2 className="animate-spin" />}Activate two-factor authentication</Button>
    </div>
  );
}

export function RecoveryCodes({ codes, onDone }: { codes: string[]; onDone: () => void }) {
  const [saved, setSaved] = useState(false);
  const text = `WORKVUE recovery codes\nEach code can be used once.\n\n${codes.join("\n")}\n`;
  return (
    <div className="space-y-4">
      <div><h1 className="text-xl font-semibold">Save your recovery codes</h1><p className="mt-1 text-sm text-muted-foreground">If you lose your phone, each code lets you sign in once and set up a new authenticator. They will not be shown again.</p></div>
      <ul className="grid grid-cols-2 gap-2 rounded-xl border bg-muted/30 p-4 font-mono text-sm">{codes.map((c) => <li key={c} className="text-center">{c}</li>)}</ul>
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" size="sm" onClick={() => void navigator.clipboard.writeText(text).then(() => toast.success("Codes copied"))}><Copy />Copy</Button>
        <Button variant="outline" size="sm" onClick={() => { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([text], { type: "text/plain" })); a.download = "workvue-recovery-codes.txt"; a.click(); URL.revokeObjectURL(a.href); }}><Download />Download</Button>
      </div>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={saved} onChange={(e) => setSaved(e.target.checked)} />I have stored these codes somewhere safe</label>
      <Button className="w-full" disabled={!saved} onClick={onDone}>Continue</Button>
    </div>
  );
}
