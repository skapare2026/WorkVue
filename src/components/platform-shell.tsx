import { Link, useNavigate, useSearch } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { Bell, ChevronsLeft, ChevronsRight, LogOut, Menu, Search, ShieldCheck, X } from "lucide-react";
import { BrandCrest } from "@/components/brand-crest";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { supabase } from "@/integrations/supabase/client";
import { adminOverview } from "@/lib/admin.functions";
import { clearTenant } from "@/lib/hr-store";
import { PLATFORM_NAV, parseSection, supportContext } from "@/lib/platform-nav";
import { cn } from "@/lib/utils";

/* Independent console layout for Platform Super Admins. Shares nothing with the customer HR sidebar. */
export function PlatformShell({ children }: { children: ReactNode }) {
  const search = useSearch({ strict: false }) as Record<string, unknown>;
  const active = parseSection(search["section"]);
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [term, setTerm] = useState("");
  const navigate = useNavigate();
  const qc = useQueryClient();
  const fetchOv = useServerFn(adminOverview);
  const ov = useQuery({ queryKey: ["admin-overview"], queryFn: () => fetchOv(), refetchInterval: 60_000, refetchOnWindowFocus: true });
  useEffect(() => { void supabase.auth.getUser().then(({ data }) => setEmail(data.user?.email ?? "")); }, []);
  useEffect(() => { setMobileOpen(false); }, [active]);
  const pendingRegs = ov.data?.registrations.filter((r) => r.status === "pending").length ?? 0;
  const openTickets = ov.data?.tickets.filter((t) => t.status !== "closed").length ?? 0;
  const newLeads = ov.data?.leads.filter((l) => l.status === "new").length ?? 0;
  const badges: Record<string, number> = { onboarding: pendingRegs, support: openTickets, leads: newLeads };
  const signOut = async () => { supportContext.set(null); await qc.cancelQueries(); qc.clear(); clearTenant(); await supabase.auth.signOut(); navigate({ to: "/staff-login", replace: true }); };
  const onSearch = (e: FormEvent) => { e.preventDefault(); navigate({ to: "/super-admin", search: { section: "companies", q: term.trim() } }); };

  const nav = (compact: boolean) => (
    <nav aria-label="Platform administration" className="flex h-full flex-col">
      <div className={cn("flex items-center gap-3 border-b border-white/10 px-4 py-4", compact && "justify-center px-2")}>
        <BrandCrest className="size-9 shrink-0" />
        {!compact && <div className="min-w-0"><div className="text-base font-bold tracking-wide text-platform-nav-foreground">WorkVue</div><div className="text-[11px] font-medium text-platform-nav-muted">Platform Administration</div></div>}
      </div>
      <div className="flex-1 space-y-5 overflow-y-auto px-2 py-4">
        {PLATFORM_NAV.map((g) => (
          <div key={g.group}>
            {!compact && <div className="px-3 pb-1.5 text-[10px] font-semibold uppercase tracking-wider text-platform-nav-muted">{g.group}</div>}
            <ul className="space-y-0.5">{g.items.map((it) => { const on = it.id === active; const Icon = it.icon; const b = badges[it.id] ?? 0; return (
              <li key={it.id}><Link to="/super-admin" search={{ section: it.id }} title={it.title} aria-current={on ? "page" : undefined}
                className={cn("flex items-center gap-3 rounded-md px-3 py-2 text-sm text-platform-nav-foreground/85 transition-colors hover:bg-platform-nav-active hover:text-platform-nav-foreground", on && "bg-platform-nav-active font-semibold text-platform-nav-foreground shadow-[inset_3px_0_0_var(--platform-accent)]", compact && "justify-center px-2")}>
                <Icon className={cn("size-4 shrink-0", on && "text-platform-accent")} />{!compact && <span className="min-w-0 flex-1 truncate">{it.title}</span>}
                {!compact && b > 0 && <span className="rounded-full bg-platform-accent px-1.5 text-[10px] font-semibold text-platform-accent-foreground">{b}</span>}
              </Link></li>); })}</ul>
          </div>
        ))}
      </div>
      <div className={cn("border-t border-white/10 px-4 py-3 text-[11px] text-platform-nav-muted", compact && "px-2 text-center")}>{compact ? "SG" : "Powered by Skapare Group"}</div>
    </nav>
  );

  return (
    <div className="flex min-h-screen w-full bg-platform-bg font-platform text-foreground">
      <aside className={cn("sticky top-0 hidden h-screen shrink-0 bg-platform-nav transition-[width] lg:block", collapsed ? "w-16" : "w-64")}>{nav(collapsed)}</aside>
      {mobileOpen && <div className="fixed inset-0 z-40 lg:hidden"><button aria-label="Close menu" className="absolute inset-0 bg-foreground/40" onClick={() => setMobileOpen(false)} /><aside className="relative h-full w-72 max-w-[85vw] bg-platform-nav"><button aria-label="Close menu" className="absolute right-2 top-3 rounded p-1 text-platform-nav-foreground" onClick={() => setMobileOpen(false)}><X className="size-5" /></button>{nav(false)}</aside></div>}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center gap-2 border-b bg-card px-3 md:px-5">
          <Button variant="ghost" size="icon" className="lg:hidden" aria-label="Open menu" onClick={() => setMobileOpen(true)}><Menu className="size-5" /></Button>
          <Button variant="ghost" size="icon" className="hidden lg:inline-flex" aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"} onClick={() => setCollapsed(!collapsed)}>{collapsed ? <ChevronsRight className="size-4" /> : <ChevronsLeft className="size-4" />}</Button>
          <form onSubmit={onSearch} role="search" className="relative min-w-0 flex-1 md:max-w-md">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <input aria-label="Search companies" value={term} onChange={(e) => setTerm(e.target.value)} placeholder="Search companies by name, code or email" className="h-9 w-full rounded-md border bg-platform-bg pl-9 pr-3 text-sm outline-hidden focus:ring-2 focus:ring-platform-accent" />
          </form>
          <div className="ml-auto flex items-center gap-1">
            <span className="hidden items-center gap-1.5 rounded-full border border-platform-accent/40 bg-platform-accent/10 px-2.5 py-1 text-xs font-semibold text-primary sm:inline-flex"><ShieldCheck className="size-3.5 text-platform-accent" /> Super Admin</span>
            <DropdownMenu>
              <DropdownMenuTrigger asChild><Button variant="ghost" size="icon" aria-label="Notifications" className="relative"><Bell className="size-4" />{pendingRegs + openTickets > 0 && <span className="absolute right-1.5 top-1.5 size-2 rounded-full bg-platform-accent" />}</Button></DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-64">
                <DropdownMenuLabel>Notifications</DropdownMenuLabel><DropdownMenuSeparator />
                <DropdownMenuItem onSelect={() => navigate({ to: "/super-admin", search: { section: "onboarding" } })}>{pendingRegs} pending company approval{pendingRegs === 1 ? "" : "s"}</DropdownMenuItem>
                <DropdownMenuItem onSelect={() => navigate({ to: "/super-admin", search: { section: "support" } })}>{openTickets} open support ticket{openTickets === 1 ? "" : "s"}</DropdownMenuItem>
                <DropdownMenuItem onSelect={() => navigate({ to: "/super-admin", search: { section: "leads" } })}>{newLeads} new sales lead{newLeads === 1 ? "" : "s"}</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
            <DropdownMenu>
              <DropdownMenuTrigger asChild><Button variant="ghost" size="sm" className="max-w-[14rem] gap-2"><span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">{(email[0] ?? "S").toUpperCase()}</span><span className="hidden truncate text-xs md:inline">{email}</span></Button></DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-60">
                <DropdownMenuLabel><span className="block truncate">{email}</span><span className="text-xs font-normal text-muted-foreground">Platform Super Admin</span></DropdownMenuLabel><DropdownMenuSeparator />
                <DropdownMenuItem onSelect={() => void signOut()}><LogOut /> Sign out</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>
        <main className="min-w-0 flex-1 p-4 md:p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
