import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { CheckCircle2 } from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { AuthCard } from "@/components/auth-card";

export const Route = createFileRoute("/register")({
  head: () => ({ meta: [{ title: "Register your company — WORKVUE" }, { name: "description", content: "Request a WORKVUE workspace for your company. Skapare reviews every registration before activation." }, { property: "og:title", content: "Register your company — WORKVUE" }, { property: "og:description", content: "Request a WORKVUE HRMS workspace." }, { property: "og:type", content: "website" }, { property: "og:url", content: "https://www.skapare.app/register" }, { name: "twitter:card", content: "summary" }], links: [{ rel: "canonical", href: "https://www.skapare.app/register" }] }),
  component: Register,
});

const schema = z.object({
  company_name: z.string().trim().min(2).max(150), industry: z.string().trim().min(2).max(80),
  employee_strength: z.coerce.number().int().min(1, "Employee strength must be at least 1").max(100000),
  contact_person: z.string().trim().min(2).max(100), designation: z.string().trim().min(1).max(100),
  email: z.string().trim().email("Enter a valid official email").max(255), mobile: z.string().trim().regex(/^[+\d][\d\s-]{5,19}$/, "Enter a valid mobile number"),
  address: z.string().trim().min(5).max(500), gstin: z.string().trim().toUpperCase().regex(/^[0-9A-Z]{15}$/, "GSTIN must be 15 letters/digits").optional().or(z.literal("")),
  preferred_plan: z.enum(["essential", "professional", "field_pro", "enterprise"]), requirements: z.string().trim().max(2000).optional(),
  accepted_terms: z.literal(true, { errorMap: () => ({ message: "Please accept the Terms and Privacy Policy" }) }),
});
const PLANS = [["essential", "Essential"], ["professional", "Professional"], ["enterprise", "Enterprise"]];

function Register() {
  const [f, setF] = useState<Record<string, string | boolean>>({ preferred_plan: "professional", accepted_terms: false });
  const [done, setDone] = useState(false); const [busy, setBusy] = useState(false);
  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value });
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const r = schema.safeParse(f);
    if (!r.success) { toast.error(r.error.issues[0]?.message ?? "Check the form"); return; }
    setBusy(true);
    const { error } = await supabase.from("company_registrations").insert({ ...r.data, gstin: r.data.gstin || null, requirements: r.data.requirements || null, email: r.data.email.toLowerCase() });
    setBusy(false);
    if (error) { toast.error("Could not submit. Please check the details and try again."); return; }
    setDone(true);
  };
  if (done) return <AuthCard title="Registration received"><div className="text-center"><CheckCircle2 className="mx-auto size-10 text-accent" /><p className="mt-3 text-sm">Your request is <b>Pending Approval</b>. The Skapare team will review it and send your HR Administrator a secure activation link. No access is granted until approval.</p><Button asChild className="mt-5"><Link to="/">Back to home</Link></Button></div></AuthCard>;
  const field = (k: string, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => <div className="space-y-1.5"><Label htmlFor={k}>{label}</Label><Input id={k} value={(f[k] as string) ?? ""} onChange={set(k)} {...props} /></div>;
  return (
    <AuthCard wide title="Register your company" subtitle="Reviewed by Skapare before activation">
      <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
        {field("company_name", "Company name", { required: true, maxLength: 150 })}
        {field("industry", "Industry", { required: true, maxLength: 80, placeholder: "e.g. professional services" })}
        {field("employee_strength", "Employee strength", { required: true, type: "number", min: 1 })}
        {field("contact_person", "Contact person", { required: true, maxLength: 100 })}
        {field("designation", "Designation", { required: true, maxLength: 100 })}
        {field("email", "Official email address", { required: true, type: "email", maxLength: 255 })}
        {field("mobile", "Mobile number", { required: true, maxLength: 20, inputMode: "tel" })}
        {field("gstin", "GSTIN (optional)", { maxLength: 15 })}
        <div className="space-y-1.5 sm:col-span-2"><Label htmlFor="address">Company address</Label><Textarea id="address" required maxLength={500} value={(f["address"] as string) ?? ""} onChange={set("address")} /></div>
        <div className="space-y-1.5"><Label htmlFor="plan">Preferred subscription plan</Label><select id="plan" className="h-9 w-full rounded-md border bg-background px-2 text-sm" value={f["preferred_plan"] as string} onChange={set("preferred_plan")}>{PLANS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></div>
        <div className="space-y-1.5 sm:col-span-2"><Label htmlFor="req">Additional customization requirements</Label><Textarea id="req" maxLength={2000} value={(f["requirements"] as string) ?? ""} onChange={set("requirements")} /></div>
        <label className="flex items-start gap-2 text-sm sm:col-span-2"><input type="checkbox" className="mt-1" checked={f["accepted_terms"] === true} onChange={(e) => setF({ ...f, accepted_terms: e.target.checked })} /> I accept the WORKVUE Terms of Service and Privacy Policy.</label>
        <Button className="sm:col-span-2" disabled={busy}>Submit for approval</Button>
      </form>
    </AuthCard>
  );
}
