import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { TabsContent } from "@/components/ui/tabs";
import { Inp, Lbl, Notice, Panel, Sel, Tag } from "@/components/kit";
import { MODULES } from "@/lib/nav";
import type { Plan } from "@/lib/billing";
import { saveCustomerQuotation, savePremiumAddon, savePublicPlan } from "@/lib/pricing.functions";

export type AdminAddon = { id: string; code: string; name: string; description: string; icon: string; public_visible: boolean; sort: number };
export type AdminLead = { id: string; reference: string; kind: string; full_name: string; company_name: string; email: string; phone: string; industry: string; employee_count: string; designation: string | null; country: string | null; field_employee_count: string | null; current_hrms: string | null; required_modules: string[]; customization_requirements: string | null; preferred_demo_date: string | null; additional_comments: string | null; message: string | null; status: string; created_at: string };
export type AdminQuotation = { id: string; enquiry_id: string | null; quote_number: string; company_name: string; contact_email: string; status: "Draft" | "Sent" | "Accepted" | "Expired"; annual_per_employee: number; monthly_per_employee: number; minimum_monthly: number; implementation_fee: number; customization_fee: number; recurring_charge: number; discount_pct: number; contract_months: number; valid_until: string | null; tax_terms: string; payment_terms: string; feature_availability: string; notes: string };

export function PricingAdmin({ plans, addons, leads, quotations, refresh }: { plans: Plan[]; addons: AdminAddon[]; leads: AdminLead[]; quotations: AdminQuotation[]; refresh: () => void }) {
  const [quote, setQuote] = useState<AdminQuotation | null>(null);
  const enquiries = leads.filter((lead) => ["quote", "addon"].includes(lead.kind));
  return <>
    <TabsContent value="plans"><div className="space-y-4"><Notice><b>Approved public pricing control.</b> Changes to public plan fields update the pricing page. Existing customer subscriptions retain their negotiated overrides. All amounts exclude applicable GST and taxes.</Notice><div className="grid gap-4 xl:grid-cols-3">{plans.map((plan) => <PlanEditor key={plan.code} plan={plan} refresh={refresh} />)}</div></div></TabsContent>
    <TabsContent value="addons"><div className="grid gap-4 lg:grid-cols-2">{addons.map((addon) => <AddonEditor key={addon.id} addon={addon} refresh={refresh} />)}</div></TabsContent>
    <TabsContent value="quotations" className="space-y-4">
      <Notice>Enquiries and quotations are visible only to authorized Skapare staff. Negotiated customer prices are never included in the public pricing response.</Notice>
      <Panel title={`Enterprise & add-on enquiries (${enquiries.length})`}><div className="space-y-3">{enquiries.map((lead) => <div key={lead.id} className="rounded-lg border p-3 text-sm"><div className="flex flex-wrap items-center justify-between gap-2"><span><b>{lead.reference}</b> · {lead.company_name} <Tag>{lead.status}</Tag></span><Button size="sm" variant="outline" onClick={() => setQuote(newQuote(lead))}>Prepare quotation</Button></div><p className="mt-1 text-xs text-muted-foreground">{lead.full_name}{lead.designation ? `, ${lead.designation}` : ""} · {lead.email} · {lead.phone} · {lead.industry} · {lead.country ?? "—"}</p><p className="mt-1 text-xs">Employees: {lead.employee_count}; field: {lead.field_employee_count ?? "0"}; modules: {lead.required_modules.join(", ") || "—"}</p>{lead.message && <p className="mt-1 text-xs">{lead.message}</p>}{lead.customization_requirements && <p className="mt-1 text-xs">Customization: {lead.customization_requirements}</p>}{lead.preferred_demo_date && <p className="mt-1 text-xs">Preferred demo: {lead.preferred_demo_date}</p>}</div>)}{!enquiries.length && <p className="text-sm text-muted-foreground">No quote enquiries yet.</p>}</div></Panel>
      <Panel title={`Confidential customer quotations (${quotations.length})`}><div className="space-y-2">{quotations.map((item) => <button key={item.id} type="button" onClick={() => setQuote(item)} className="flex w-full flex-wrap items-center justify-between gap-2 border-t py-2 text-left text-sm"><span><b>{item.quote_number}</b> · {item.company_name}</span><span><Tag>{item.status}</Tag> · {item.contract_months} months</span></button>)}{!quotations.length && <p className="text-sm text-muted-foreground">No customer quotations created.</p>}</div></Panel>
      {quote && <QuotationEditor initial={quote} onClose={() => setQuote(null)} refresh={refresh} />}
    </TabsContent>
  </>;
}

function PlanEditor({ plan, refresh }: { plan: Plan; refresh: () => void }) {
  const save = useServerFn(savePublicPlan);
  const [busy, setBusy] = useState(false);
  const [p, setP] = useState({ ...plan, annual_price: plan.annual_price ?? plan.price_per_employee, monthly_price: plan.monthly_price ?? plan.price_per_employee, annual_min_monthly: plan.annual_min_monthly ?? plan.min_monthly, monthly_min_invoice: plan.monthly_min_invoice ?? plan.min_monthly, public_features: plan.public_features ?? [], public_visible: plan.public_visible ?? false, public_recommended: plan.public_recommended ?? false, public_description: plan.public_description ?? "", promotional_offer: plan.promotional_offer ?? "", pricing_disclaimer: plan.pricing_disclaimer ?? "", volume_discounts: (plan.volume_discounts as { min_employees: number; discount_pct: number }[] | undefined) ?? [] });
  const [features, setFeatures] = useState(p.public_features.join("\n"));
  const [discounts, setDiscounts] = useState(JSON.stringify(p.volume_discounts));
  const num = (key: keyof typeof p) => (event: React.ChangeEvent<HTMLInputElement>) => setP({ ...p, [key]: Number(event.target.value) });
  const submit = async () => {
    setBusy(true);
    try {
      const volumeDiscounts = JSON.parse(discounts || "[]") as { min_employees: number; discount_pct: number }[];
      await save({ data: { code: p.code, name: p.name, price_per_employee: Number(p.price_per_employee), min_monthly: Number(p.min_monthly), implementation_fee: Number(p.implementation_fee), employee_limit: Number(p.employee_limit), modules: p.modules, annual_price: Number(p.annual_price), monthly_price: Number(p.monthly_price), annual_min_monthly: Number(p.annual_min_monthly), monthly_min_invoice: Number(p.monthly_min_invoice), public_description: p.public_description, public_features: features.split("\n").map((item) => item.trim()).filter(Boolean), public_visible: p.public_visible, public_recommended: p.public_recommended, promotional_offer: p.promotional_offer, pricing_disclaimer: p.pricing_disclaimer, volume_discounts: volumeDiscounts } });
      toast.success(`${p.name} saved`); refresh();
    } catch (error) { toast.error(error instanceof Error ? error.message : "Check plan values and volume-discount JSON"); }
    finally { setBusy(false); }
  };
  return <Panel title={p.code}><div className="grid gap-2">
    <Lbl label="Public plan name"><Inp value={p.name} onChange={(e) => setP({ ...p, name: e.target.value })} /></Lbl>
    <div className="grid grid-cols-2 gap-2"><Lbl label="Annual ₹/employee/month"><Inp type="number" min="0" value={p.annual_price ?? 0} onChange={num("annual_price")} /></Lbl><Lbl label="Monthly ₹/employee/month"><Inp type="number" min="0" value={p.monthly_price ?? 0} onChange={num("monthly_price")} /></Lbl><Lbl label="Annual minimum/month"><Inp type="number" min="0" value={p.annual_min_monthly ?? 0} onChange={num("annual_min_monthly")} /></Lbl><Lbl label="Monthly minimum invoice"><Inp type="number" min="0" value={p.monthly_min_invoice ?? 0} onChange={num("monthly_min_invoice")} /></Lbl></div>
    <div className="grid grid-cols-2 gap-2"><Lbl label="Internal billing rate"><Inp type="number" min="0" value={p.price_per_employee} onChange={num("price_per_employee")} /></Lbl><Lbl label="Internal monthly minimum"><Inp type="number" min="0" value={p.min_monthly} onChange={num("min_monthly")} /></Lbl><Lbl label="Implementation charges"><Inp type="number" min="0" value={p.implementation_fee} onChange={num("implementation_fee")} /></Lbl><Lbl label="Employee limit"><Inp type="number" min="1" value={p.employee_limit} onChange={num("employee_limit")} /></Lbl></div>
    <Lbl label="Public description"><Inp maxLength={500} value={p.public_description} onChange={(e) => setP({ ...p, public_description: e.target.value })} /></Lbl>
    <Lbl label="Public features (one per line)"><textarea className="min-h-32 w-full rounded-md border bg-background p-2 text-sm" value={features} onChange={(e) => setFeatures(e.target.value)} /></Lbl>
    <Lbl label="Promotional offer"><Inp maxLength={500} value={p.promotional_offer} onChange={(e) => setP({ ...p, promotional_offer: e.target.value })} /></Lbl>
    <Lbl label='Volume discounts JSON, e.g. [{"min_employees":500,"discount_pct":10}]'><textarea className="min-h-16 w-full rounded-md border bg-background p-2 font-mono text-xs" value={discounts} onChange={(e) => setDiscounts(e.target.value)} /></Lbl>
    <Lbl label="Pricing disclaimer"><textarea className="min-h-16 w-full rounded-md border bg-background p-2 text-sm" value={p.pricing_disclaimer} onChange={(e) => setP({ ...p, pricing_disclaimer: e.target.value })} /></Lbl>
    <div className="grid grid-cols-2 gap-1 text-xs font-semibold">Included modules {MODULES.map((module) => <label key={module.key} className="flex items-center gap-2 font-normal"><input type="checkbox" checked={p.modules.includes(module.key)} onChange={(e) => setP({ ...p, modules: e.target.checked ? [...p.modules, module.key] : p.modules.filter((item) => item !== module.key) })} />{module.label}</label>)}</div>
    <div className="flex flex-wrap gap-5 text-sm"><label className="flex items-center gap-2"><Switch checked={p.public_visible} onCheckedChange={(value) => setP({ ...p, public_visible: value })} /> Public</label><label className="flex items-center gap-2"><Switch checked={p.public_recommended} onCheckedChange={(value) => setP({ ...p, public_recommended: value })} /> Recommended</label></div>
    <Button disabled={busy} onClick={submit}>Save plan</Button>
  </div></Panel>;
}

function AddonEditor({ addon, refresh }: { addon: AdminAddon; refresh: () => void }) {
  const save = useServerFn(savePremiumAddon);
  const [value, setValue] = useState(addon);
  return <Panel title={addon.name}><div className="grid gap-2"><Lbl label="Name"><Inp value={value.name} onChange={(e) => setValue({ ...value, name: e.target.value })} /></Lbl><Lbl label="Description"><textarea className="min-h-20 w-full rounded-md border bg-background p-2 text-sm" value={value.description} onChange={(e) => setValue({ ...value, description: e.target.value })} /></Lbl><div className="grid grid-cols-2 gap-2"><Lbl label="Icon key"><Inp value={value.icon} onChange={(e) => setValue({ ...value, icon: e.target.value })} /></Lbl><Lbl label="Display order"><Inp type="number" value={value.sort} onChange={(e) => setValue({ ...value, sort: Number(e.target.value) })} /></Lbl></div><label className="flex items-center gap-2 text-sm"><Switch checked={value.public_visible} onCheckedChange={(checked) => setValue({ ...value, public_visible: checked })} /> Visible on public pricing</label><Button onClick={async () => { try { await save({ data: value }); toast.success("Add-on saved"); refresh(); } catch (error) { toast.error(error instanceof Error ? error.message : "Could not save"); } }}>Save add-on</Button></div></Panel>;
}

function newQuote(lead: AdminLead): AdminQuotation {
  return { id: "", enquiry_id: lead.id, quote_number: "New quotation", company_name: lead.company_name, contact_email: lead.email, status: "Draft", annual_per_employee: 0, monthly_per_employee: 0, minimum_monthly: 0, implementation_fee: 0, customization_fee: 0, recurring_charge: 0, discount_pct: 0, contract_months: 12, valid_until: null, tax_terms: "Prices exclude applicable GST and taxes.", payment_terms: "", feature_availability: lead.required_modules.join(", "), notes: "" };
}

function QuotationEditor({ initial, onClose, refresh }: { initial: AdminQuotation; onClose: () => void; refresh: () => void }) {
  const save = useServerFn(saveCustomerQuotation);
  const [q, setQ] = useState(initial);
  const num = (key: keyof AdminQuotation) => (event: React.ChangeEvent<HTMLInputElement>) => setQ({ ...q, [key]: Number(event.target.value) });
  const submit = async () => {
    const { id, ...values } = q;
    try {
      await save({ data: { ...values, ...(id ? { id } : {}), valid_until: q.valid_until || null } });
      toast.success("Confidential quotation saved"); onClose(); refresh();
    } catch (error) { toast.error(error instanceof Error ? error.message : "Could not save quotation"); }
  };
  return <Panel title={`${q.quote_number} · ${q.company_name}`} action={<Button size="sm" variant="ghost" onClick={onClose}>Close</Button>}><div className="grid gap-3 md:grid-cols-3">
    <Lbl label="Contact email"><Inp value={q.contact_email} onChange={(e) => setQ({ ...q, contact_email: e.target.value })} /></Lbl><Lbl label="Status"><Sel value={q.status} onChange={(e) => setQ({ ...q, status: e.target.value as AdminQuotation["status"] })} options={["Draft", "Sent", "Accepted", "Expired"]} /></Lbl><Lbl label="Contract duration (months)"><Inp type="number" min="1" value={q.contract_months} onChange={num("contract_months")} /></Lbl>
    <Lbl label="Annual ₹/employee"><Inp type="number" min="0" value={q.annual_per_employee} onChange={num("annual_per_employee")} /></Lbl><Lbl label="Monthly ₹/employee"><Inp type="number" min="0" value={q.monthly_per_employee} onChange={num("monthly_per_employee")} /></Lbl><Lbl label="Minimum monthly"><Inp type="number" min="0" value={q.minimum_monthly} onChange={num("minimum_monthly")} /></Lbl>
    <Lbl label="Implementation fee"><Inp type="number" min="0" value={q.implementation_fee} onChange={num("implementation_fee")} /></Lbl><Lbl label="Customization fee"><Inp type="number" min="0" value={q.customization_fee} onChange={num("customization_fee")} /></Lbl><Lbl label="Recurring subscription charge"><Inp type="number" min="0" value={q.recurring_charge} onChange={num("recurring_charge")} /></Lbl>
    <Lbl label="Discount %"><Inp type="number" min="0" max="100" value={q.discount_pct} onChange={num("discount_pct")} /></Lbl><Lbl label="Quotation valid until"><Inp type="date" value={q.valid_until ?? ""} onChange={(e) => setQ({ ...q, valid_until: e.target.value || null })} /></Lbl>
    <Lbl label="Payment terms"><Inp value={q.payment_terms} onChange={(e) => setQ({ ...q, payment_terms: e.target.value })} /></Lbl><Lbl label="Tax terms"><Inp value={q.tax_terms} onChange={(e) => setQ({ ...q, tax_terms: e.target.value })} /></Lbl>
    <div className="md:col-span-3"><Lbl label="Feature availability"><textarea className="min-h-20 w-full rounded-md border bg-background p-2 text-sm" value={q.feature_availability} onChange={(e) => setQ({ ...q, feature_availability: e.target.value })} /></Lbl></div><div className="md:col-span-3"><Lbl label="Confidential notes"><textarea className="min-h-20 w-full rounded-md border bg-background p-2 text-sm" value={q.notes} onChange={(e) => setQ({ ...q, notes: e.target.value })} /></Lbl></div>
    <Button onClick={submit}>Save quotation</Button>
  </div></Panel>;
}
