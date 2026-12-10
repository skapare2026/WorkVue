import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, Bot, CalendarCheck, CalendarOff, LineChart, MapPin, ShieldCheck, Users, Wallet, Workflow } from "lucide-react";
import { Button } from "@/components/ui/button";
import { MarketingShell, SectionTitle } from "@/components/marketing";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "WORKVUE — Smarter HR. Connected Workforce. Better Business." },
      { name: "description", content: "An integrated HRMS and Workforce Management platform designed to simplify HR operations, automate business workflows and enhance employee productivity across industries." },
      { property: "og:title", content: "WORKVUE — Smarter HR. Connected Workforce. Better Business." },
      { property: "og:description", content: "Integrated HRMS and Workforce Management for organizations across industries, powered by Skapare Group." },
      { property: "og:type", content: "website" }, { property: "og:url", content: "https://www.skapare.app/" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: "https://www.skapare.app/" }],
  }),
  component: Landing,
});

const FEATURES = [
  { icon: Users, t: "Employee management", d: "Directory, profiles, reporting hierarchy, onboarding and document checklists." },
  { icon: CalendarCheck, t: "Attendance & leave", d: "Configurable attendance rules, regularization, leave balances and approval workflows." },
  { icon: Wallet, t: "Payroll & finance", d: "Payroll previews, payslips, reimbursements, employee advances and cash book controls." },
  { icon: MapPin, t: "Field workforce", d: "Skills, availability, assignments and organization-controlled location capabilities." },
  { icon: Workflow, t: "Business workflows", d: "Role-based approvals and configurable policies that reflect each organization's operations." },
  { icon: Bot, t: "AI Workflow Simulation", d: "A clearly labelled rule-based assistant for policy answers and suggested next actions." },
  { icon: ShieldCheck, t: "Roles & tenant security", d: "Company-level data isolation, server authorization and auditable administrative actions." },
  { icon: LineChart, t: "Reports & analytics", d: "Operational dashboards, exception reports and exports derived from workforce records." },
];

function Landing() {
  return <MarketingShell>
    <section className="relative overflow-hidden text-primary-foreground" style={{ background: "var(--gradient-hero)" }}>
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-20 md:grid-cols-[1.2fr_1fr] md:py-28">
        <div>
          <p className="inline-flex rounded-full border border-primary-foreground/25 px-3 py-1 text-xs font-semibold tracking-wide">HRMS & Workforce Management · Across Industries</p>
          <h1 className="mt-5 font-display text-4xl font-extrabold leading-[1.05] tracking-tight md:text-6xl">WORKVUE</h1>
          <p className="mt-4 font-display text-xl font-semibold md:text-2xl">Smarter HR. Connected Workforce. Better Business.</p>
          <p className="mt-5 max-w-xl text-lg text-primary-foreground/80">An integrated HRMS and Workforce Management platform designed to simplify HR operations, automate business workflows and enhance employee productivity across industries.</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button asChild size="lg" className="bg-accent text-accent-foreground hover:bg-accent/90"><Link to="/auth">Customer Login <ArrowRight /></Link></Button>
            <Button asChild size="lg" variant="outline" className="border-primary-foreground/40 bg-transparent text-primary-foreground hover:bg-primary-foreground/10 hover:text-primary-foreground"><Link to="/register">Register Your Company</Link></Button>
            <Button asChild size="lg" variant="outline" className="border-primary-foreground/40 bg-transparent text-primary-foreground hover:bg-primary-foreground/10 hover:text-primary-foreground"><Link to="/demo">Explore Live Demo</Link></Button>
          </div>
        </div>
        <div className="rounded-2xl border border-primary-foreground/15 bg-primary-foreground/5 p-5 backdrop-blur">
          <p className="text-xs font-semibold uppercase tracking-widest text-primary-foreground/60">One connected organization view</p>
          <div className="mt-4 grid grid-cols-2 gap-3">{[["People", "One directory"], ["Attendance", "Live status"], ["Approvals", "Clear ownership"], ["Reports", "Shared records"]].map(([key, value]) => <div key={key} className="rounded-xl bg-primary-foreground/10 p-4"><div className="font-display text-lg font-extrabold">{value}</div><div className="mt-1 text-xs text-primary-foreground/70">{key}</div></div>)}</div>
          <div className="mt-3 flex items-center gap-2 rounded-xl bg-primary-foreground/10 p-3 text-sm"><CalendarOff className="size-4 text-accent" /> Leave, attendance and approvals work from the same records</div>
          <p className="mt-3 text-xs text-primary-foreground/50">Product workflow illustration</p>
        </div>
      </div>
    </section>

    <section className="mx-auto max-w-6xl px-4 py-20">
      <SectionTitle eyebrow="One universal platform" title="Connected workforce operations for every industry" desc="WORKVUE supports IT, manufacturing, engineering, healthcare, retail, construction, oil and gas, logistics, staffing, professional services and other industries." />
      <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{FEATURES.map((feature) => <div key={feature.t} className="rounded-xl border bg-card p-5 shadow-card"><feature.icon className="size-5 text-accent" /><h3 className="mt-3 font-display font-bold">{feature.t}</h3><p className="mt-1 text-sm text-muted-foreground">{feature.d}</p></div>)}</div>
    </section>

    <section className="border-y bg-card"><div className="mx-auto grid max-w-6xl gap-8 px-4 py-16 md:grid-cols-3">{[["Isolated by organization", "Each customer's data is separated at the database level, with organization-specific branding, modules and policies."], ["Configurable by role", "HR Administrators and Employees see the workflows and records appropriate to their authorized access."], ["Honest about capability", "Simulated AI is labelled, payroll previews are illustrative, and native mobile GPS remains subject to implementation and device testing."]].map(([title, description]) => <div key={title}><h3 className="font-display text-lg font-bold">{title}</h3><p className="mt-2 text-sm text-muted-foreground">{description}</p></div>)}</div></section>

    <section className="mx-auto max-w-6xl px-4 py-20 text-center"><h2 className="font-display text-3xl font-extrabold tracking-tight">See WORKVUE from both sides of HR</h2><p className="mx-auto mt-3 max-w-xl text-muted-foreground">Choose the HR Administrator or Employee demo in an isolated WORKVUE Demo Company with fictional records.</p><div className="mt-6 flex flex-wrap justify-center gap-3"><Button asChild size="lg"><Link to="/auth">Explore live demo</Link></Button><Button asChild size="lg" variant="outline"><Link to="/pricing">View pricing</Link></Button></div></section>
  </MarketingShell>;
}
