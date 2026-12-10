import { createFileRoute, Link } from "@tanstack/react-router";
import { BriefcaseBusiness, Building2, Factory, Fuel, HardHat, HeartPulse, Laptop, ShoppingBag, Truck, Users, Wrench } from "lucide-react";
import { Button } from "@/components/ui/button";
import { MarketingShell, SectionTitle } from "@/components/marketing";

export const Route = createFileRoute("/solutions")({
  head: () => ({
    meta: [
      { title: "HRMS and Workforce Solutions Across Industries — WORKVUE" },
      { name: "description", content: "Universal HRMS and workforce management for IT, manufacturing, engineering, healthcare, retail, construction, oil and gas, logistics, staffing and professional services." },
      { property: "og:title", content: "WORKVUE workforce solutions across industries" },
      { property: "og:description", content: "Configurable HR operations and connected workforce workflows for diverse organizations." },
      { property: "og:type", content: "website" }, { property: "og:url", content: "https://www.skapare.app/solutions" },
      { name: "twitter:card", content: "summary" },
    ],
    links: [{ rel: "canonical", href: "https://www.skapare.app/solutions" }],
  }),
  component: Solutions,
});

const INDUSTRIES = [
  { icon: Laptop, t: "IT & technology", d: "Unify employee records, hybrid attendance, leave, onboarding and workforce reporting." },
  { icon: Factory, t: "Manufacturing", d: "Coordinate shifts, plant attendance, leave policies and role-based operational reporting." },
  { icon: Wrench, t: "Engineering", d: "Connect office and project teams with skills, assignments, approvals and workforce visibility." },
  { icon: HeartPulse, t: "Healthcare", d: "Support diverse staff roles, attendance policies, documents and controlled self-service." },
  { icon: ShoppingBag, t: "Retail", d: "Manage distributed teams, shifts, leave and consistent HR processes across locations." },
  { icon: HardHat, t: "Construction", d: "Coordinate project-based teams, field availability, certifications and attendance workflows." },
  { icon: Fuel, t: "Oil & gas", d: "Configure workforce policies and controlled field operations for complex environments." },
  { icon: Truck, t: "Logistics", d: "Connect office and mobile employees with attendance, claims and operational reporting." },
  { icon: Users, t: "Staffing", d: "Maintain employee records, documents, deployments and role-based HR administration." },
  { icon: BriefcaseBusiness, t: "Professional services", d: "Simplify employee lifecycle, leave, reimbursements and management reporting." },
  { icon: Building2, t: "Other industries", d: "Configure WORKVUE modules, policies and workflows around your organization's requirements." },
];

function Solutions() {
  return <MarketingShell><section className="mx-auto max-w-6xl px-4 py-20">
    <SectionTitle eyebrow="Universal workforce management" title="One platform. Configured for your business." desc="WORKVUE is designed for organizations across industries, not restricted to a single customer, sector or workforce model." />
    <div className="mt-12 grid gap-4 md:grid-cols-2 lg:grid-cols-3">{INDUSTRIES.map((industry) => <div key={industry.t} className="rounded-xl border bg-card p-6 shadow-card"><industry.icon className="size-6 text-accent" /><h3 className="mt-3 font-display text-lg font-bold">{industry.t}</h3><p className="mt-2 text-sm text-muted-foreground">{industry.d}</p></div>)}</div>
    <div className="mt-12 text-center"><Button asChild size="lg"><Link to="/contact">Talk to sales</Link></Button></div>
  </section></MarketingShell>;
}
