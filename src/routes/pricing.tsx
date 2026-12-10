import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { BarChart3, BookOpen, Check, Database, Headphones, MapPin, Plug, Receipt, Route as RouteIcon, Sparkles, Smartphone, Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { MarketingShell, SectionTitle } from "@/components/marketing";
import { getPublicPricing } from "@/lib/pricing.functions";
import { calculateSubscription, inr, type BillingCycle, type PublicPlan } from "@/lib/pricing";

const pricingQuery = queryOptions({ queryKey: ["public-pricing"], queryFn: () => getPublicPricing(), staleTime: 60_000 });

export const Route = createFileRoute("/pricing")({
  loader: ({ context }) => context.queryClient.ensureQueryData(pricingQuery),
  head: () => ({
    meta: [
      { title: "Flexible Pricing. Powerful HR Solutions. — WORKVUE" },
      { name: "description", content: "Essential, Professional and Enterprise HRMS pricing for organizations across industries, with annual and monthly billing options." },
      { property: "og:title", content: "Flexible Pricing. Powerful HR Solutions. — WORKVUE" },
      { property: "og:description", content: "Choose the right workforce management solution for your business with WORKVUE." },
      { property: "og:type", content: "website" }, { property: "og:url", content: "https://www.skapare.app/pricing" },
      { name: "twitter:card", content: "summary" },
    ],
    links: [{ rel: "canonical", href: "https://www.skapare.app/pricing" }],
  }),
  component: Pricing,
});

const iconMap: Record<string, typeof MapPin> = { "map-pin": MapPin, route: RouteIcon, "book-open": BookOpen, wallet: Wallet, receipt: Receipt, smartphone: Smartphone, chart: BarChart3, sparkles: Sparkles, plug: Plug, database: Database, headphones: Headphones };
const COMPARISON: { group: string; rows: [string, string, string, string][] }[] = [
  { group: "Core HR Management", rows: [["Employee database and directory", "Included", "Included", "Included"], ["Documents and onboarding", "Documents", "Included", "Custom"]] },
  { group: "Attendance and Leave", rows: [["Standard attendance, leave and holidays", "Included", "Included", "Included"], ["Shifts and advanced attendance reports", "Not Included", "Included", "Custom"], ["Custom attendance, leave and LOP policies", "Add-on", "Add-on", "Custom"]] },
  { group: "Payroll", rows: [["Payroll, payslips and HR analytics", "Not Included", "Included", "Included"], ["Customized payroll policies", "Not Included", "Add-on", "Custom"]] },
  { group: "Employee Self-Service", rows: [["Self-service and employee handbook", "Self-service", "Included", "Included"]] },
  { group: "Claims and Reimbursements", rows: [["Standard claims and reimbursements", "Not Included", "Included", "Included"], ["Customized multi-level claims workflows", "Not Included", "Add-on", "Custom"]] },
  { group: "Cash Book and Advances", rows: [["Cash book, advances and carry-forward", "Not Included", "Add-on", "Custom"]] },
  { group: "Field Workforce Management", rows: [["Field allocation and skills", "Not Included", "Add-on", "Custom"], ["Continuous field GPS, geo-fencing and route history", "Not Included", "Add-on", "Custom"]] },
  { group: "Reporting and Analytics", rows: [["Standard reports", "Included", "Included", "Included"], ["Custom dashboards and advanced analytics", "Not Included", "Add-on", "Custom"]] },
  { group: "Customization and Integrations", rows: [["Native mobile, APIs and third-party integrations", "Not Included", "Add-on", "Custom — subject to testing"], ["AI-powered HR capabilities", "Not Included", "Add-on", "Planned / custom"]] },
  { group: "Technical Support", rows: [["Email or priority support", "Standard", "Priority", "Dedicated"], ["Migration, implementation and customized SLA", "Add-on", "Add-on", "Custom"]] },
];

function Pricing() {
  const { plans, addons } = useSuspenseQuery(pricingQuery).data;
  const [cycle, setCycle] = useState<BillingCycle>("annual");
  const [employees, setEmployees] = useState(50);
  const [calculatorCode, setCalculatorCode] = useState("professional");
  const typedPlans = plans as unknown as PublicPlan[];
  const calculatorPlan = typedPlans.find((p) => p.code.toLowerCase() === calculatorCode) ?? typedPlans.find((p) => p.code.toLowerCase() === "professional");
  const calculation = calculatorPlan && Number.isInteger(employees) && employees > 0 ? calculateSubscription(calculatorPlan, employees, cycle) : null;

  return <MarketingShell>
    <section className="border-b bg-card">
      <div className="mx-auto max-w-6xl px-4 py-16 md:py-20">
        <SectionTitle eyebrow="WORKVUE Pricing" title="Flexible Pricing. Powerful HR Solutions." desc="Choose the right workforce management solution for your business. From essential HR operations to fully customized enterprise solutions, WORKVUE grows with your organization." />
        <div className="mx-auto mt-8 flex w-fit rounded-lg border bg-background p-1" role="group" aria-label="Billing frequency">
          {(["annual", "monthly"] as const).map((value) => <button key={value} type="button" aria-pressed={cycle === value} onClick={() => setCycle(value)} className={`rounded-md px-4 py-2 text-sm font-semibold ${cycle === value ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}>{value === "annual" ? "Annual Billing" : "Monthly Billing"}</button>)}
        </div>
        <div className="mt-10 grid items-stretch gap-5 lg:grid-cols-3">
          {typedPlans.map((plan) => <PlanCard key={plan.code} plan={plan} cycle={cycle} />)}
        </div>
        <div className="mt-8 rounded-xl border border-accent/30 bg-accent/5 p-5 text-sm leading-6">
          <strong>Commercial disclaimer:</strong> Published prices apply to standard WORKVUE HRMS configurations. Enterprise solutions, customer-specific customization, premium integrations and advanced workforce management capabilities are commercially quoted based on business requirements.
          <ul className="mt-3 grid gap-1 text-muted-foreground sm:grid-cols-2">
            <li>• Published per-employee pricing is based on the selected billing frequency.</li><li>• Minimum subscription values apply to standard packages.</li>
            <li>• Monthly billing arrangements are subject to separate commercial terms.</li><li>• One-time implementation and onboarding charges may apply.</li>
            <li>• Customized workflows and integrations are separately chargeable.</li><li>• Enterprise pricing depends on employee count, modules, customization, usage and support commitments.</li>
            <li>• All prices exclude applicable GST and taxes.</li><li>• Volume-based pricing is available through the sales team.</li>
          </ul>
        </div>
      </div>
    </section>

    <section className="mx-auto max-w-6xl px-4 py-16">
      <SectionTitle eyebrow="Subscription calculator" title="Estimate your standard subscription" desc="Choose Essential or Professional and enter your employee strength. Enterprise requires a confidential custom quote." />
      <div className="mx-auto mt-8 grid max-w-4xl gap-6 rounded-2xl border bg-card p-6 shadow-card md:grid-cols-2">
        <div className="space-y-4">
          <label className="block text-sm font-medium" htmlFor="calc-plan">Subscription plan</label>
          <select id="calc-plan" className="h-10 w-full rounded-md border bg-background px-3 text-sm" value={calculatorCode} onChange={(e) => setCalculatorCode(e.target.value)}>{typedPlans.filter((p) => ["essential", "professional"].includes(p.code.toLowerCase())).map((p) => <option key={p.code} value={p.code.toLowerCase()}>{p.name}</option>)}</select>
          <label className="block text-sm font-medium" htmlFor="calc-employees">Number of employees</label>
          <Input id="calc-employees" type="number" min={1} step={1} value={employees} onChange={(e) => setEmployees(Number(e.target.value))} />
          <p className="text-sm text-muted-foreground">Billing frequency: <strong className="text-foreground">{cycle === "annual" ? "Annual" : "Monthly"}</strong></p>
          <Button asChild variant="outline"><Link to="/contact" search={{ intent: "quote" }}>Request Enterprise Custom Quote</Link></Button>
        </div>
        {calculation ? <dl className="space-y-3 rounded-xl bg-muted/50 p-5 text-sm">
          <div className="flex justify-between gap-4"><dt>Employees</dt><dd className="font-semibold">{calculation.employees}</dd></div>
          <div className="flex justify-between gap-4"><dt>Applicable per-employee rate</dt><dd className="font-semibold">{inr(calculation.rate)} / month</dd></div>
          <div className="flex justify-between gap-4"><dt>Minimum subscription amount</dt><dd className="font-semibold">{inr(calculation.minimum)}</dd></div>
          <div className="flex justify-between gap-4"><dt>Monthly subscription equivalent</dt><dd className="font-semibold">{inr(calculation.monthlyEquivalent)}</dd></div>
          <div className="flex justify-between gap-4"><dt>Annual subscription value</dt><dd className="font-semibold">{inr(calculation.annualValue)}</dd></div>
          <div className="flex justify-between gap-4 border-t pt-3"><dt>{cycle === "annual" ? "Annual invoice" : "Monthly invoice"}</dt><dd className="font-display text-xl font-bold text-accent">{inr(calculation.invoiceValue)}</dd></div>
          <p className="text-xs text-muted-foreground">{calculation.commitment}. Excludes GST, implementation and customization.</p>
        </dl> : <p className="self-center text-sm text-muted-foreground">Enter a positive whole-number employee strength.</p>}
      </div>
    </section>

    <section className="border-y bg-card"><div className="mx-auto max-w-6xl px-4 py-16">
      <SectionTitle eyebrow="Premium add-ons" title="Extend WORKVUE to Match Your Business Needs" desc="Add specialized capabilities around your operational requirements. Add-ons are commercially quoted; no fixed add-on prices are published." />
      <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{addons.map((addon) => { const Icon = iconMap[addon.icon] ?? Sparkles; return <article key={addon.id} className="flex flex-col rounded-xl border bg-background p-5 shadow-card"><Icon className="size-5 text-accent" /><h3 className="mt-3 font-display font-bold">{addon.name}</h3><p className="mt-2 flex-1 text-sm leading-6 text-muted-foreground">{addon.description}</p><Button asChild variant="outline" className="mt-5"><Link to="/contact" search={{ intent: "addon", addon: addon.name }}>Contact Sales</Link></Button></article>; })}</div>
      <p className="mt-6 text-center text-xs text-muted-foreground">Advanced native mobile GPS tracking is available subject to implementation and successful integration testing.</p>
    </div></section>

    <section className="mx-auto max-w-6xl px-4 py-16">
      <SectionTitle eyebrow="Compare plans" title="The right capabilities for every stage" desc="Standard claims are distinct from customized multi-level workflows; standard attendance is distinct from continuous field GPS tracking." />
      <div className="mt-10 overflow-x-auto rounded-xl border bg-card shadow-card"><table className="w-full min-w-[760px] text-sm"><thead className="bg-primary text-primary-foreground"><tr><th className="p-4 text-left">Capability</th><th className="p-4 text-left">Essential</th><th className="p-4 text-left">Professional</th><th className="p-4 text-left">Enterprise</th></tr></thead><tbody>{COMPARISON.map((group) => <ComparisonGroup key={group.group} group={group} />)}</tbody></table></div>
    </section>

    <section className="border-t bg-card"><div className="mx-auto max-w-4xl px-4 py-12 text-center"><h2 className="font-display text-2xl font-bold">Implementation and Customization</h2><p className="mt-3 text-muted-foreground">One-time implementation, onboarding, data migration, customized development and premium integrations are quoted separately based on organizational requirements.</p><p className="mt-2 text-sm text-muted-foreground">Implementation charges are not included in standard subscription rates.</p></div></section>
  </MarketingShell>;
}

function PlanCard({ plan, cycle }: { plan: PublicPlan; cycle: BillingCycle }) {
  const enterprise = plan.code.toLowerCase() === "enterprise";
  const annual = cycle === "annual";
  const price = annual ? plan.annual_price : plan.monthly_price;
  const minimum = annual ? plan.annual_min_monthly : plan.monthly_min_invoice;
  return <article className={`relative flex flex-col rounded-2xl border bg-background p-6 shadow-card ${plan.public_recommended ? "border-accent ring-2 ring-accent/25" : ""}`}>
    {plan.public_recommended && <span className="absolute right-5 top-5 rounded-full bg-accent px-3 py-1 text-xs font-bold text-accent-foreground">Recommended</span>}
    <h2 className="font-display text-2xl font-bold">{plan.name}</h2><p className="mt-2 min-h-12 text-sm text-muted-foreground">{plan.public_description}</p>
    {enterprise ? <div className="mt-6 font-display text-3xl font-extrabold">Custom Pricing</div> : <div className="mt-6"><span className="font-display text-4xl font-extrabold">{inr(Number(price))}</span><span className="ml-1 text-sm text-muted-foreground">per employee / month</span><p className="mt-2 text-sm font-medium">{annual ? `Minimum monthly billing equivalent: ${inr(Number(minimum))}` : `Minimum monthly invoice: ${inr(Number(minimum))}`}</p><p className="mt-1 text-xs text-muted-foreground">{annual ? "Annual commitment: applicable monthly equivalent × 12, invoiced annually." : "Applicable monthly amount invoiced monthly."}</p></div>}
    {plan.promotional_offer && <p className="mt-3 rounded-md bg-accent/10 p-2 text-xs text-accent">{plan.promotional_offer}</p>}
    <ul className="mt-6 flex-1 space-y-2.5 text-sm">{plan.public_features.map((feature) => <li key={feature} className="flex gap-2"><Check className="mt-0.5 size-4 shrink-0 text-accent" /><span>{feature}</span></li>)}</ul>
    {plan.pricing_disclaimer && <p className="mt-4 text-xs leading-5 text-muted-foreground">{plan.pricing_disclaimer}</p>}
    <Button asChild className="mt-6" variant={plan.public_recommended ? "default" : "outline"}><Link to="/contact" search={enterprise ? { intent: "quote" } : { intent: "book_demo" }}>{enterprise ? "Request Custom Quote" : "Request Demo"}</Link></Button>
    {enterprise && <Button asChild variant="ghost" className="mt-2"><Link to="/contact" search={{ intent: "book_demo" }}>Schedule Personalized Demo</Link></Button>}
  </article>;
}

function ComparisonGroup({ group }: { group: typeof COMPARISON[number] }) {
  return <><tr className="bg-muted/60"><th colSpan={4} className="p-3 text-left font-display font-bold">{group.group}</th></tr>{group.rows.map((row) => <tr key={row[0]} className="border-t"><td className="p-3">{row[0]}</td>{row.slice(1).map((value, index) => <td key={index} className={`p-3 text-xs font-medium ${value === "Included" ? "text-accent" : "text-muted-foreground"}`}>{value}</td>)}</tr>)}</>;
}
