import { Link } from "@tanstack/react-router";
import { BrandCrest } from "@/components/brand-crest";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { LegalFooterLinks } from "@/components/legal-page";

const LINKS = [
  { to: "/", label: "Product" },
  { to: "/solutions", label: "Solutions" },
  { to: "/pricing", label: "Pricing" },
  { to: "/contact", label: "Contact sales" },
] as const;

export function MarketingShell({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="sticky top-0 z-30 border-b bg-card/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-3 px-4 lg:gap-6">
          <Link to="/" className="flex items-center gap-2">
            <BrandCrest className="size-10 shrink-0 rounded-md" />
            <span className="min-w-0 leading-tight"><span className="block font-display text-lg font-extrabold">WORKVUE</span><span className="hidden whitespace-nowrap text-[10px] text-muted-foreground sm:block">Smarter HR. Connected Workforce. Better Business.</span></span>
          </Link>
          <nav className="hidden gap-5 text-sm font-medium text-muted-foreground lg:flex">
            {LINKS.map((l) => <Link key={l.to} to={l.to} className="hover:text-foreground" activeOptions={{ exact: true }} activeProps={{ className: "text-foreground" }}>{l.label}</Link>)}
          </nav>
          <div className="ml-auto flex items-center gap-2">
            <Button asChild variant="ghost" size="sm"><Link to="/auth" aria-label="Customer login"><span className="hidden sm:inline">Customer </span>login</Link></Button>
            <Button asChild size="sm" className="bg-accent text-accent-foreground hover:bg-accent/90"><Link to="/demo" aria-label="Live demo"><span className="hidden sm:inline">Live </span>demo</Link></Button>
          </div>
        </div>
        <nav className="flex gap-4 overflow-x-auto border-t px-4 py-2 text-sm text-muted-foreground lg:hidden">
          {LINKS.map((l) => <Link key={l.to} to={l.to} className="whitespace-nowrap">{l.label}</Link>)}
        </nav>
      </header>
      <main>{children}</main>
      <footer className="border-t bg-card">
        <div className="mx-auto grid max-w-6xl gap-6 px-4 py-10 text-sm text-muted-foreground md:grid-cols-4">
          <div><div className="font-display font-bold text-foreground">WORKVUE — Powered by Skapare Group</div><p className="mt-1 font-medium text-foreground">Smarter HR. Connected Workforce. Better Business.</p><p className="mt-2">Integrated HRMS and Workforce Management for organizations across industries.</p><p className="mt-3 font-medium text-foreground">India | USA | UAE</p></div>
          <div className="space-y-1"><div className="font-semibold text-foreground">Product</div><Link to="/" className="block">Features</Link><Link to="/pricing" className="block">Pricing</Link><Link to="/demo" className="block">Live demo</Link><Link to="/download-android" className="block">Android app</Link></div>
          <div className="space-y-1"><div className="font-semibold text-foreground">Company</div><Link to="/solutions" className="block">Industries</Link><Link to="/contact" className="block">Contact sales</Link><Link to="/contact" search={{ intent: "book_demo" }} className="block">Book a demo</Link><a href="mailto:support@skaparegroup.com" className="block break-all">support@skaparegroup.com</a></div>
          <div><div className="font-semibold text-foreground">Note</div><p className="mt-1">Payroll figures are illustrative and not an Indian statutory payroll engine. Demo uses synthetic data only.</p></div>
        </div>
        <LegalFooterLinks />
        <p className="pb-6 text-center text-xs text-muted-foreground">© 2026 Skapare Group</p>
      </footer>
    </div>
  );
}

export function SectionTitle({ eyebrow, title, desc }: { eyebrow: string; title: string; desc?: string }) {
  return (
    <div className="mx-auto max-w-2xl text-center">
      <p className="text-xs font-bold uppercase tracking-[0.2em] text-accent">{eyebrow}</p>
      <h2 className="mt-2 font-display text-3xl font-extrabold tracking-tight md:text-4xl">{title}</h2>
      {desc && <p className="mt-3 text-muted-foreground">{desc}</p>}
    </div>
  );
}
