import { createFileRoute } from "@tanstack/react-router";
import { RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { PageHeader, Panel, Tag } from "@/components/kit";
import { GpsSettingsPanel } from "@/components/gps-settings";
import { useCompany } from "@/hooks/use-workspace";
import { EmployeeMfaPolicy, OrganizationMfaPolicy, MySecurityPanel } from "@/components/security-settings";
import { useMyRoles } from "@/hooks/use-my-roles";
import { DEPARTMENTS, hr, useHR } from "@/lib/hr-store";

export const Route = createFileRoute("/_authenticated/settings")({
  head: () => ({ meta: [{ property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }, { title: "Settings — WORKVUE" }, { name: "description", content: "Demo role, integrations and data reset." }, { property: "og:title", content: "Settings — WORKVUE" }, { property: "og:description", content: "Demo settings." }] }),
  component: Settings,
});

function Settings() {
  const st = useHR();
  const company = useCompany().data;
  const me = useMyRoles();
  if (me.loading) return <Panel title="Settings"><p className="text-sm text-muted-foreground">Verifying HR access…</p></Panel>;
  if (!me.isHR) return <Panel title="HR Admin access required"><p className="text-sm text-muted-foreground">Employee accounts cannot open organization administration. Use Employee Self-Service for your own attendance, leave, claims, cash book and notifications.</p></Panel>;
  return (
    <div className="space-y-5">
      <PageHeader title="Settings" desc={`${company?.name ?? "Your Organization"} · organization workspace`} />
      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="Your access">
          <p className="text-sm">Screens follow your account role: <b>{st.role}</b>.</p>
          <p className="mt-2 text-xs text-muted-foreground">Roles are assigned by HR Admin and checked by the server. Only HR Admin can see salary data. Employees cannot approve leave.</p>
        </Panel>
        <Panel title="Integrations">
          <ul className="space-y-2 text-sm">
            <li className="flex justify-between">GPS location tracking (browser)<span className="text-xs text-muted-foreground">see GPS Integration below</span></li>
            <li className="flex justify-between">Biometric attendance devices<Tag>Disabled</Tag></li>
            {["Mobile attendance app (Android)", "Email / SMS notifications", "Live AI model"].map((n) => <li key={n} className="flex justify-between">{n}<Tag>Not Connected</Tag></li>)}
            <li className="flex justify-between">AI HR Assistant<Tag>Simulated</Tag></li>
          </ul>
        </Panel>
        <MySecurityPanel />
        {me.isHR && company && !company.is_demo && <><OrganizationMfaPolicy required={company.organization_mfa_required} /><EmployeeMfaPolicy required={company.employee_mfa_required} /></>}
        <GpsSettingsPanel />
        <Panel title="Departments"><div className="flex flex-wrap gap-1">{DEPARTMENTS.map((d) => <Tag key={d}>{d}</Tag>)}</div></Panel>
        <Panel title="Demo data">
          <p className="text-sm text-muted-foreground">All records are fictional and stored only in this browser.</p>
          <Button variant="destructive" className="mt-3" onClick={() => { if (confirm("Reset all demo data to the original sample records?")) { hr.reset(); toast.success("Demo data reset"); } }}><RotateCcw /> Reset Demo Data</Button>
        </Panel>
      </div>
    </div>
  );
}
