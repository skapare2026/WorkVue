import { createFileRoute, Outlet, redirect, useNavigate, useRouterState } from "@tanstack/react-router";
import { Bell, Building2, ChevronDown, FlaskConical, KeyRound, LifeBuoy, LogOut, ShieldOff, UserCircle2 } from "lucide-react";
import { toast } from "sonner";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { BrandCrest } from "@/components/brand-crest";
import { useEffect, useLayoutEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/app-sidebar";
import { DemoMode } from "@/components/demo-mode";
import { Button } from "@/components/ui/button";
import { LeaveSync } from "@/lib/leave-db";
import { GpsTracker } from "@/components/gps-tracker";
import { Crumbs } from "@/components/crumbs";
import { SubscriptionBanner } from "@/components/subscription-banner";
import { useMyRoles } from "@/hooks/use-my-roles";
import { useCompany } from "@/hooks/use-workspace";
import { hr, useHR, bindTenant, boundTenant, clearTenant, type Employee } from "@/lib/hr-store";
import { useDemoSession } from "@/lib/demo-view";
import { DemoShell } from "@/components/demo-shell";
import { useHostTenant } from "@/hooks/use-host-tenant";
import { PlatformShell } from "@/components/platform-shell";
import { AdminMfa, useMfaRequirement } from "@/components/admin-mfa";
import { WORKSPACE_SUPPORT_EMAIL, workspaceIssue } from "@/lib/tenant-host";

const ROLE_LABELS: Record<string, string> = {
  hr_admin: "HR Admin",
  finance_manager: "Finance Manager",
  technical_manager: "Technical Manager",
  manager: "Reporting Manager",
  employee: "Employee",
};

// Client-only gate: the session lives in browser storage, so SSR cannot see it.
export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async () => {
    const { data } = await supabase.auth.getUser();
    if (!data.user) {
      throw redirect({ to: "/auth" });
    }
  },
  component: AuthenticatedLayout,
});

/** Only an explicitly configured organization policy requires a second factor. */
function AuthenticatedLayout() {
  const req = useMfaRequirement();
  if (req.isPending) return <CenterNote text="Checking account security…" />;
  if (req.isError) return <CenterNote text="Could not verify account security. Please refresh." />;
  if (req.data.required) return <AdminMfa account={req.data.account}><WorkspaceLayout /></AdminMfa>;
  return <WorkspaceLayout />;
}

function WorkspaceLayout() {
  const demo = useDemoSession();
  const companyQ = useCompany();
  const company = companyQ.data;
  const me = useMyRoles();
  const host = useHostTenant();
  const path = useRouterState({ select: (r) => r.location.pathname });
  const ess = useQuery({ queryKey: ["my-ess-access"], refetchInterval: 30_000, refetchOnWindowFocus: true, queryFn: async () => {
    const { data, error } = await supabase.rpc("my_ess_access");
    if (error) throw error;
    return data as { state?: string } | null;
  } });
  const [bound, setBound] = useState<string | null>(null);
  const navigate = useNavigate();
  const platformView = path.startsWith("/super-admin") && me.isPlatformStaff;
  useLayoutEffect(() => {
    // The platform console never selects or loads a customer workspace.
    if (platformView) { clearTenant(); setBound(null); return; }
    if (company) { bindTenant(company.id, company.is_demo); setBound(company.id); }
    else if (!companyQ.isLoading) { clearTenant(); setBound(null); }
  }, [company, companyQ.isLoading, platformView]);
  if (path.startsWith("/super-admin") && me.loading) return <CenterNote text="Verifying platform access…" />;
  if (platformView) return <PlatformShell><Outlet /></PlatformShell>;
  if (demo.data) return <DemoShell session={demo.data}><Outlet /></DemoShell>;
  if (ess.isLoading) return <CenterNote text="Verifying employee access…" />;
  if (ess.isError) return <AccessStopped title="Access could not be verified" text="Your employee access status could not be checked. Organization data remains protected; please retry or sign out." />;
  if (ess.data?.state === "deactivated") return <AccessStopped title="ESS access deactivated" text="HR has deactivated your Employee Self-Service access. Your employee and payroll records are preserved. Contact HR to reactivate access." />;
  if (company && (company.status !== "active" && company.status !== "trial" || company.archived_at)) return <NoOrganization staff={me.isPlatformStaff} status={company.status} />;
  if (!path.startsWith("/demo-workspace")) {
    if (companyQ.isLoading || me.loading || demo.isLoading) return <CenterNote text="Verifying your organization…" />;
    if (!company) {
      return <NoOrganization staff={me.isPlatformStaff} />;
    }
    if (host.kind.kind === "tenant" && host.tenant?.company_id !== company.id) return <NoOrganization staff={false} mismatch />;
    if (bound !== company.id || boundTenant() !== company.id) return <CenterNote text="Loading your workspace…" />;
  }
  if (path.startsWith("/demo-workspace")) return <div className="min-h-screen bg-background">{demo.isLoading ? <div className="flex min-h-screen items-center justify-center"><div className="text-center"><FlaskConical className="mx-auto size-8 animate-pulse text-accent" /><p className="mt-3 text-sm text-muted-foreground">Verifying your private demo session…</p></div></div> : <main className="p-4 md:p-8"><Outlet /></main>}</div>;
  return (
    <SidebarProvider>
      <LeaveSync />
      <RoleSync />
      {company && !company.is_demo && <EmployeeSync companyId={company.id} />}
      <div className="flex min-h-screen w-full">
        <AppSidebar />
        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-20 flex h-14 items-center gap-3 border-b bg-card/90 px-3 backdrop-blur md:px-6">
            <SidebarTrigger />
            <span className="hidden items-center gap-2 md:inline-flex"><BrandCrest className="size-6" /><span className="font-display text-sm font-bold tracking-wide text-primary">WORKVUE</span><span className="text-muted-foreground">/</span></span>
            {company?.is_demo ? (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-accent/30 bg-accent/10 px-3 py-1 text-xs font-semibold text-accent"><FlaskConical className="size-3.5" /> {company.name} — Sample Data</span>
            ) : (
              <span className="inline-flex min-w-0 items-center gap-2 text-sm font-semibold text-foreground">
                {company?.logo_url ? <img src={company.logo_url} alt="" className="size-7 rounded object-contain" /> : <span className="flex size-7 items-center justify-center rounded bg-primary/10 text-primary"><Building2 className="size-4" /></span>}
                <span className="truncate">{company?.name ?? "Organization Workspace"}</span>
              </span>
            )}
            <div className="ml-auto flex items-center gap-2">
              <GpsTracker />
              {company?.is_demo && <DemoMode />}
              <Button variant="ghost" size="icon" aria-label="Notifications" onClick={() => navigate({ to: "/announcements" })}><Bell className="size-4" /></Button>
              <UserMenu />
            </div>
          </header>
          <main className="flex-1 p-4 md:p-6 lg:p-8">
            <SubscriptionBanner />
            <Crumbs />
            <Outlet />
          </main>
        </div>
      </div>
    </SidebarProvider>
  );
}

function UserMenu() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [info, setInfo] = useState<{ name: string; email: string; role: string } | null>(null);
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { data: u } = await supabase.auth.getUser();
      if (!u.user) return;
      const [{ data: roles }, { data: emp }] = await Promise.all([
        supabase.from("user_roles").select("role").eq("user_id", u.user.id),
        supabase.from("employees").select("name").eq("user_id", u.user.id).limit(1).maybeSingle(),
      ]);
      if (cancelled) return;
      const meta = u.user.user_metadata as { full_name?: string; name?: string } | undefined;
      const labels = (roles ?? []).map((r) => ROLE_LABELS[r.role] ?? r.role);
      setInfo({ name: emp?.name ?? meta?.full_name ?? meta?.name ?? u.user.email ?? "User", email: u.user.email ?? "", role: labels.length ? labels.join(" · ") : "Employee" });
    })();
    return () => { cancelled = true; };
  }, []);
  const signOut = async () => {
    await queryClient.cancelQueries();
    queryClient.clear();
    clearTenant();
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  };
  const resetPassword = async () => {
    if (!info?.email) return;
    const { error } = await supabase.auth.resetPasswordForEmail(info.email, { redirectTo: `${window.location.origin}/reset-password` });
    if (error) toast.error(error.message); else toast.success(`A secure password reset link was sent to ${info.email}.`);
  };
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="sm" className="gap-2">
          <UserCircle2 className="size-5" />
          <span className="hidden text-left leading-tight sm:block"><span className="block max-w-[10rem] truncate text-xs font-semibold">{info?.name ?? "…"}</span><span className="block text-[10px] text-muted-foreground">{info?.role ?? ""}</span></span>
          <ChevronDown className="size-3.5" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuLabel><span className="block truncate">{info?.name}</span><span className="block truncate text-xs font-normal text-muted-foreground">{info?.email}</span><span className="mt-1 inline-block rounded-full bg-primary px-2 py-0.5 text-[10px] font-semibold text-primary-foreground">{info?.role}</span></DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => navigate({ to: "/self-service" })}><UserCircle2 /> My Profile</DropdownMenuItem>
        <DropdownMenuItem onSelect={() => navigate({ to: "/announcements" })}><Bell /> Notifications</DropdownMenuItem>
        <DropdownMenuItem onSelect={resetPassword}><KeyRound /> Change Password</DropdownMenuItem>
        <DropdownMenuItem asChild><a href="mailto:support@skaparegroup.com"><LifeBuoy /> Help &amp; Support</a></DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={signOut}><LogOut /> Sign Out</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function CenterNote({ text }: { text: string }) {
  return <div className="flex min-h-screen items-center justify-center bg-background"><div className="text-center"><Building2 className="mx-auto size-8 animate-pulse text-accent" /><p className="mt-3 text-sm text-muted-foreground">{text}</p></div></div>;
}

function AccessStopped({ title, text }: { title: string; text: string }) {
  return <div className="flex min-h-screen items-center justify-center bg-background p-4"><div className="max-w-md rounded-lg border bg-card p-6 text-center shadow-sm"><ShieldOff className="mx-auto size-8 text-destructive" /><h1 className="mt-3 text-lg font-semibold">{title}</h1><p className="mt-2 text-sm text-muted-foreground">{text}</p><div className="mt-5 flex justify-center"><SignOutButton /></div></div></div>;
}

/** Signed in, but no verified organization membership: never fall back to another organization. */
function NoOrganization({ staff, mismatch, status }: { staff: boolean; mismatch?: boolean; status?: string }) {
  const navigate = useNavigate();
  const reason = status === "pending" ? "pending_approval" : status === "expired" ? "inactive_subscription" : status === "suspended" || status === "cancelled" ? "suspended_workspace" : status === "archived" ? "inactive_organization" : "unavailable";
  const issue = status ? workspaceIssue(reason) : null;
  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-4">
      <div className="max-w-md rounded-lg border bg-card p-6 text-center shadow-sm">
        <h1 className="text-lg font-semibold">{issue?.title ?? (mismatch ? "Access denied" : "Account configuration error")}</h1>
        {issue ? <p className="mt-2 text-sm text-muted-foreground">{issue.description}</p> : mismatch ? <p className="mt-2 text-sm text-muted-foreground">Your account does not belong to the organization at this address. Sign out and use your own company's WORKVUE address.</p> :
        <p className="mt-2 text-sm text-muted-foreground">This account is not linked to an active organization yet. Ask your company HR Admin for an invitation, or contact WORKVUE support to complete your setup.</p>}
        <div className="mt-5 flex flex-wrap justify-center gap-2">
          {staff && <Button onClick={() => navigate({ to: "/super-admin" })}>Open Super Admin</Button>}
          <Button asChild variant="outline"><a href={`mailto:${WORKSPACE_SUPPORT_EMAIL}`}>Contact support</a></Button>
          <SignOutButton />
        </div>
      </div>
    </div>
  );
}

/** Real customer workspaces read employees from the database (RLS-scoped to the verified organization). */
function EmployeeSync({ companyId }: { companyId: string }) {
  const q = useQuery({ queryKey: ["org-employees", companyId], queryFn: async () => {
    const { data, error } = await supabase.from("employees").select("id,name,designation,department,manager_id,joining_date,location,employment_type,status,email,phone").eq("company_id", companyId).order("id").limit(1000);
    if (error) throw error;
    return (data ?? []).map((e): Employee => ({ id: e.id, name: e.name, designation: e.designation, department: e.department, managerId: e.manager_id, joiningDate: e.joining_date, location: e.location, employmentType: e.employment_type, status: e.status === "Inactive" ? "Inactive" : "Active", email: e.email, phone: e.phone }));
  } });
  useEffect(() => { if (q.data && boundTenant() === companyId) hr.setEmployees(q.data); }, [q.data, companyId]);
  return null;
}

function SignOutButton() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  return (
    <Button
      variant="ghost"
      size="sm"
      aria-label="Sign out"
      onClick={async () => {
        await queryClient.cancelQueries();
        queryClient.clear();
        clearTenant();
        await supabase.auth.signOut();
        navigate({ to: "/auth", replace: true });
      }}
    >
      <LogOut className="size-4" />
      <span className="hidden sm:inline">Sign out</span>
    </Button>
  );
}

/** Screen permissions (e.g. salary visibility) follow the signed-in account's real role, not a browser setting. */
function RoleSync() {
  const me = useMyRoles();
  const st = useHR();
  const want = me.isHR ? "HR Admin" : me.roles.some((r) => ["manager", "technical_manager", "finance_manager"].includes(r)) ? "Manager" : "Employee";
  useEffect(() => {
    if (!me.loading && st.role !== want) hr.setRole(want);
  }, [me.loading, want, st.role]);
  return null;
}
