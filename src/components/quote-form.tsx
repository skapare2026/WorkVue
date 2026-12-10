import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { CheckCircle2, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { submitQuoteEnquiry } from "@/lib/pricing.functions";
import { INDUSTRIES } from "@/lib/demo-roles";
import { QUOTE_MODULES } from "@/lib/pricing";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

const selectClass = "h-9 w-full rounded-md border border-input bg-background px-3 text-sm";
const initial = { companyName: "", contactPerson: "", designation: "", email: "", mobile: "", industry: INDUSTRIES[0]!, country: "India", employeeCount: "50", fieldEmployeeCount: "0", currentHrms: "", customizationRequirements: "", preferredDemoDate: "", additionalComments: "" };

export function QuoteForm({ addon }: { addon?: string }) {
  const send = useServerFn(submitQuoteEnquiry);
  const [values, setValues] = useState(initial);
  const [modules, setModules] = useState<string[]>(["Core HR and employee records"]);
  const [busy, setBusy] = useState(false);
  const [reference, setReference] = useState("");
  const update = (key: keyof typeof initial) => (event: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setValues({ ...values, [key]: event.target.value });

  if (reference) return <div className="py-8 text-center" role="status"><CheckCircle2 className="mx-auto size-11 text-accent" /><h3 className="mt-4 font-display text-2xl font-bold">Enquiry submitted successfully</h3><p className="mt-2 text-sm text-muted-foreground">Your reference is <strong className="text-foreground">{reference}</strong>. The Skapare team will contact you using the details provided.</p></div>;

  return <form className="grid gap-4 sm:grid-cols-2" onSubmit={async (event) => {
    event.preventDefault();
    if (!modules.length) { toast.error("Select at least one required module"); return; }
    if (Number(values.fieldEmployeeCount) > Number(values.employeeCount)) { toast.error("Field employees cannot exceed total employees"); return; }
    setBusy(true);
    try {
      const result = await send({ data: { ...values, employeeCount: Number(values.employeeCount), fieldEmployeeCount: Number(values.fieldEmployeeCount), requiredModules: modules as typeof QUOTE_MODULES[number][], preferredDemoDate: values.preferredDemoDate, ...(addon ? { addon } : {}) } });
      setReference(result.reference);
    } catch (error) { toast.error(error instanceof Error ? error.message : "Could not submit your enquiry"); }
    finally { setBusy(false); }
  }}>
    <div><Label htmlFor="qc">Company name</Label><Input id="qc" required maxLength={150} value={values.companyName} onChange={update("companyName")} /></div>
    <div><Label htmlFor="qp">Contact person</Label><Input id="qp" required maxLength={100} value={values.contactPerson} onChange={update("contactPerson")} /></div>
    <div><Label htmlFor="qd">Designation</Label><Input id="qd" required maxLength={100} value={values.designation} onChange={update("designation")} /></div>
    <div><Label htmlFor="qe">Business email</Label><Input id="qe" required type="email" maxLength={255} placeholder="you@company.com" value={values.email} onChange={update("email")} /></div>
    <div><Label htmlFor="qm">Mobile number</Label><Input id="qm" required type="tel" pattern="[+0-9 ()-]{7,20}" value={values.mobile} onChange={update("mobile")} /></div>
    <div><Label htmlFor="qi">Industry</Label><select id="qi" className={selectClass} value={values.industry} onChange={update("industry")}>{INDUSTRIES.map((item) => <option key={item}>{item}</option>)}</select></div>
    <div><Label htmlFor="qco">Country</Label><Input id="qco" required maxLength={80} value={values.country} onChange={update("country")} /></div>
    <div><Label htmlFor="qcur">Current HRMS provider</Label><Input id="qcur" maxLength={150} placeholder="Optional" value={values.currentHrms} onChange={update("currentHrms")} /></div>
    <div><Label htmlFor="qemp">Total employees</Label><Input id="qemp" required type="number" min={1} max={1000000} value={values.employeeCount} onChange={update("employeeCount")} /></div>
    <div><Label htmlFor="qfemp">Number of field employees</Label><Input id="qfemp" required type="number" min={0} max={1000000} value={values.fieldEmployeeCount} onChange={update("fieldEmployeeCount")} /></div>
    <fieldset className="sm:col-span-2"><legend className="text-sm font-medium">Required modules</legend><div className="mt-2 grid gap-2 sm:grid-cols-2">{QUOTE_MODULES.map((module) => <label key={module} className="flex items-start gap-2 rounded-md border p-2 text-sm"><input type="checkbox" className="mt-1" checked={modules.includes(module)} onChange={(event) => setModules(event.target.checked ? [...modules, module] : modules.filter((item) => item !== module))} />{module}</label>)}</div></fieldset>
    {addon && <p className="rounded-md bg-accent/10 p-3 text-sm sm:col-span-2">Add-on enquiry: <strong>{addon}</strong></p>}
    <div className="sm:col-span-2"><Label htmlFor="qcustom">Customization requirements</Label><Textarea id="qcustom" maxLength={3000} value={values.customizationRequirements} onChange={update("customizationRequirements")} /></div>
    <div><Label htmlFor="qdate">Preferred demonstration date</Label><Input id="qdate" type="date" min={new Date().toISOString().slice(0, 10)} value={values.preferredDemoDate} onChange={update("preferredDemoDate")} /></div>
    <div className="sm:col-span-2"><Label htmlFor="qcomments">Additional comments</Label><Textarea id="qcomments" maxLength={2000} value={values.additionalComments} onChange={update("additionalComments")} /></div>
    <div className="sm:col-span-2"><Button disabled={busy}>{busy && <Loader2 className="animate-spin" />}{addon ? "Contact Sales" : "Request Custom Quote"}</Button><p className="mt-2 text-xs text-muted-foreground">Your details are stored securely and visible only to authorized Skapare administrators. Confirmation appears only after successful submission.</p></div>
  </form>;
}
