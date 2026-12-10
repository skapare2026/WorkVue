import { useState, type ReactNode } from "react";
import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { BarChart3, BookOpen, CalendarCheck, CalendarOff, ChevronDown, FileText, FlaskConical, LayoutDashboard, LogOut, MapPin, Receipt, Settings, Users, Wallet, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { endDemo, switchDemoRole } from "@/lib/demo.functions";
import type { DemoSession } from "@/lib/demo-view";
import { BrandCrest } from "@/components/brand-crest";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";

const NAV = [
  { section: "dashboard", label: "Dashboard", icon: LayoutDashboard, roles: ["hr_admin", "employee"] },
  { section: "employees", label: "Employees", icon: Users, roles: ["hr_admin"], module: "employees" },
  { section: "attendance", label: "Attendance", icon: CalendarCheck, roles: ["hr_admin", "employee"], module: "attendance" },
  { section: "leave", label: "Leave", icon: CalendarOff, roles: ["hr_admin", "employee"], module: "leave" },
  { section: "payroll", label: "Payroll", icon: Wallet, roles: ["hr_admin", "employee"], module: "payroll" },
  { section: "claims", label: "Claims", icon: Receipt, roles: ["hr_admin", "employee"], module: "claims" },
  { section: "cashbook", label: "Cash Book", icon: BookOpen, roles: ["hr_admin", "employee"], module: "cashbook" },
  { section: "field", label: "Field Workforce Tracking", icon: MapPin, roles: ["hr_admin", "employee"], module: "field" },
  { section: "documents", label: "Employee Documents", icon: FileText, roles: ["hr_admin", "employee"], module: "documents" },
  { section: "handbook", label: "Employee Handbook", icon: BookOpen, roles: ["hr_admin", "employee"], module: "handbook" },
  { section: "reports", label: "Reports", icon: BarChart3, roles: ["hr_admin"], module: "reports" },
  { section: "settings", label: "HR Settings", icon: Settings, roles: ["hr_admin"], module: "settings" },
] as const;

export function DemoShell({ session, children }: { session: DemoSession; children: ReactNode }) {
  const path = useRouterState({ select: (r) => r.location.pathname });
  const navigate = useNavigate();
  const qc = useQueryClient();
  const switchRole = useServerFn(switchDemoRole);
  const finish = useServerFn(endDemo);
  const [busy, setBusy] = useState(false);
  const items = NAV.filter((n) => (n.roles as readonly string[]).includes(session.role) && (!("module" in n) || session.modules.includes(n.module)));

  async function changeRole(role: "hr_admin" | "employee") {
    if (role === session.role) return;
    setBusy(true);
    try {
      const result = await switchRole({ data: { role } });
      const { error } = await supabase.auth.verifyOtp({ token_hash: result.tokenHash, type: "magiclink" });
      if (error) throw error;
      qc.clear();
      await navigate({ to: "/demo-workspace/$section", params: { section: "dashboard" } });
      window.location.reload();
      toast.success(`Switched to the ${role === "hr_admin" ? "HR Administrator" : "Employee"} demo`);
    } catch (error) { toast.error(error instanceof Error ? error.message : "Could not switch roles"); }
    finally { setBusy(false); }
  }

  async function exit() {
    setBusy(true);
    try { await finish(); } catch { /* local sign-out still ends access on this device */ }
    await supabase.auth.signOut();
    qc.clear();
    await navigate({ to: "/auth" });
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-40 border-b bg-card/95 backdrop-blur">
        <div className="flex min-h-16 flex-wrap items-center gap-2 px-3 py-2 sm:px-5">
          <Link to="/demo-workspace/$section" params={{ section: "dashboard" }} className="flex items-center gap-2">
            <BrandCrest className="size-9" />
            <span><span className="block font-display text-sm font-extrabold">WORKVUE</span><span className="hidden text-[10px] text-muted-foreground sm:block">Smarter HR. Connected Workforce.</span></span>
          </Link>
          <span className="ml-1 inline-flex items-center gap-1.5 rounded-full border border-accent/30 bg-accent/10 px-2.5 py-1 text-[11px] font-semibold text-accent sm:px-3 sm:text-xs"><FlaskConical className="size-3.5" /> Demo Mode — Sample Data</span>
          <div className="ml-auto flex items-center gap-1.5">
            <DropdownMenu>
              <DropdownMenuTrigger asChild><Button variant="outline" size="sm" disabled={busy}>{busy ? <Loader2 className="animate-spin" /> : <Users />}<span className="max-w-28 truncate sm:max-w-none">{session.role === "hr_admin" ? "HR Administrator" : "Employee"}</span><ChevronDown /></Button></DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-64">
                <DropdownMenuLabel>Switch Demo Role</DropdownMenuLabel>
                <DropdownMenuItem onSelect={() => changeRole("hr_admin")}>HR Administrator {session.role === "hr_admin" && <span className="ml-auto text-accent">✓</span>}</DropdownMenuItem>
                <DropdownMenuItem onSelect={() => changeRole("employee")}>Employee {session.role === "employee" && <span className="ml-auto text-accent">✓</span>}</DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onSelect={exit}><LogOut /> Exit Demo</DropdownMenuItem>
                <DropdownMenuItem onSelect={exit}>Return to Login</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
            <Button variant="ghost" size="sm" onClick={exit} disabled={busy}><LogOut /><span className="hidden md:inline">Exit Demo</span></Button>
          </div>
        </div>
        <nav aria-label="Demo modules" className="flex gap-1 overflow-x-auto px-3 pb-2 lg:hidden">
          {items.map((item) => <Link key={item.section} to="/demo-workspace/$section" params={{ section: item.section }} className={`whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium ${path.endsWith(`/${item.section}`) ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"}`}>{item.label}</Link>)}
        </nav>
      </header>
      <div className="flex">
        <aside className="sticky top-16 hidden h-[calc(100vh-4rem)] w-64 shrink-0 overflow-y-auto border-r bg-sidebar p-3 text-sidebar-foreground lg:block">
          <div className="mb-4 rounded-lg border border-sidebar-border bg-sidebar-accent/50 p-3">
            <p className="text-xs text-sidebar-foreground/70">Private demo workspace</p>
            <p className="mt-1 truncate text-sm font-semibold">{session.workspace_name}</p>
            <p className="mt-1 text-[11px] text-sidebar-foreground/60">{session.workspace_code} · expires {new Date(session.expires_at).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}</p>
          </div>
          <nav className="space-y-1" aria-label="Demo modules desktop">
            {items.map((item) => <Link key={item.section} to="/demo-workspace/$section" params={{ section: item.section }} className={`flex items-center gap-3 rounded-md px-3 py-2.5 text-sm transition ${path.endsWith(`/${item.section}`) ? "bg-sidebar-primary text-sidebar-primary-foreground" : "hover:bg-sidebar-accent"}`}><item.icon className="size-4" />{item.label}</Link>)}
          </nav>
          <p className="mt-5 px-3 text-[11px] leading-5 text-sidebar-foreground/60">Fictional records only. No real GPS, emails, SMS, salary payments or confidential documents.</p>
        </aside>
        <main className="min-w-0 flex-1 p-3 sm:p-5 lg:p-7">{children}</main>
      </div>
    </div>
  );
}
