import { useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { EMPLOYEE_COUNTS, INDUSTRIES, isOfficialEmail } from "@/lib/demo-roles";

export type LeadValues = { fullName: string; companyName: string; email: string; phone: string; industry: string; employeeCount: string; message?: string };

const sel = "h-9 w-full rounded-md border border-input bg-background px-3 text-sm";

export function LeadForm({ submitLabel, withMessage, extra, onSubmit }: {
  submitLabel: string; withMessage?: boolean; extra?: React.ReactNode;
  onSubmit: (v: LeadValues) => Promise<void>;
}) {
  const [v, setV] = useState<LeadValues>({ fullName: "", companyName: "", email: "", phone: "", industry: INDUSTRIES[0]!, employeeCount: EMPLOYEE_COUNTS[0]!, message: "" });
  const [busy, setBusy] = useState(false);
  const f = (k: keyof LeadValues) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setV({ ...v, [k]: e.target.value });
  return (
    <form className="grid gap-4 sm:grid-cols-2" onSubmit={async (e) => {
      e.preventDefault();
      if (!isOfficialEmail(v.email)) { toast.error("Please use your official company email (not Gmail, Yahoo, etc.)"); return; }
      setBusy(true);
      try { await onSubmit(v); } catch (err) { toast.error(err instanceof Error ? err.message : "Something went wrong"); } finally { setBusy(false); }
    }}>
      <div className="space-y-1.5"><Label htmlFor="fn">Full name</Label><Input id="fn" required maxLength={100} value={v.fullName} onChange={f("fullName")} /></div>
      <div className="space-y-1.5"><Label htmlFor="cn">Company name</Label><Input id="cn" required maxLength={150} value={v.companyName} onChange={f("companyName")} /></div>
      <div className="space-y-1.5"><Label htmlFor="em">Official email</Label><Input id="em" type="email" required maxLength={255} placeholder="you@company.com" value={v.email} onChange={f("email")} /></div>
      <div className="space-y-1.5"><Label htmlFor="ph">Phone number</Label><Input id="ph" type="tel" required pattern="[+0-9 \(\)\-]{7,20}" value={v.phone} onChange={f("phone")} /></div>
      <div className="space-y-1.5"><Label htmlFor="in">Industry</Label><select id="in" className={sel} value={v.industry} onChange={f("industry")}>{INDUSTRIES.map((x) => <option key={x}>{x}</option>)}</select></div>
      <div className="space-y-1.5"><Label htmlFor="ec">Employees</Label><select id="ec" className={sel} value={v.employeeCount} onChange={f("employeeCount")}>{EMPLOYEE_COUNTS.map((x) => <option key={x}>{x}</option>)}</select></div>
      {withMessage && <div className="space-y-1.5 sm:col-span-2"><Label htmlFor="ms">What would you like to discuss?</Label><Textarea id="ms" maxLength={2000} value={v.message} onChange={f("message")} /></div>}
      {extra && <div className="sm:col-span-2">{extra}</div>}
      <div className="sm:col-span-2">
        <Button type="submit" className="w-full sm:w-auto" disabled={busy}>{busy && <Loader2 className="animate-spin" />}{submitLabel}</Button>
        <p className="mt-2 text-xs text-muted-foreground">We use these details only to contact you about WORKVUE.</p>
      </div>
    </form>
  );
}
