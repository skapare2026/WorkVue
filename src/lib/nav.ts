import {
  LayoutDashboard, Users, UserPlus, CalendarCheck, CalendarOff, Clock, MapPin, Award, Wallet, Bot, BarChart3,
  ShieldCheck, Settings, Inbox, Network, Receipt, BookOpen, UserCircle, CheckSquare, FileText, Megaphone, Building2, type LucideIcon,
} from "lucide-react";

export type Role = "hr_admin" | "finance_manager" | "technical_manager" | "manager" | "employee";
export type ModuleKey = "employees" | "organization" | "attendance" | "leave" | "field" | "payroll" | "claims" | "cashbook" | "self_service" | "approvals" | "documents" | "announcements" | "reports" | "assistant";
export type NavItem = { title: string; url: string; icon: LucideIcon; desc: string; roles?: Role[]; module?: ModuleKey; counter?: "approvals" | "leave" | "attendance"; children?: NavItem[] };
export type NavGroup = { key: string; title: string; items: NavItem[]; staffOnly?: boolean };

const STAFF: Role[] = ["hr_admin", "manager", "technical_manager"];
const MANAGERS: Role[] = ["hr_admin", "manager", "technical_manager", "finance_manager"];

/** Workspace menu. Every url maps to an existing route file. Filtering: role (missing = everyone) + company module switch. */
export const NAV_GROUPS: NavGroup[] = [
  { key: "overview", title: "Overview", items: [
    { title: "Dashboard", url: "/dashboard", icon: LayoutDashboard, desc: "Executive overview" },
  ] },
  { key: "people", title: "People Management", items: [
    { title: "Employees", url: "/employees", icon: Users, desc: "Directory, profiles and records.", module: "employees", children: [
      { title: "Onboarding", url: "/onboarding", icon: UserPlus, desc: "Joining checklists and documents.", roles: STAFF },
    ] },
    { title: "Organization", url: "/organization", icon: Network, desc: "Departments, locations and reporting lines.", module: "organization" },
    { title: "Attendance", url: "/attendance", icon: CalendarCheck, desc: "Check-ins, regularization and LOP.", module: "attendance", counter: "attendance", children: [
      { title: "Shift Management", url: "/shifts", icon: Clock, desc: "Rosters and shift assignment.", roles: STAFF },
    ] },
    { title: "Leave Management", url: "/leave", icon: CalendarOff, desc: "Requests, balances and approvals.", module: "leave", counter: "leave" },
    { title: "Field Workforce", url: "/field", icon: MapPin, desc: "Field engineer availability and assignments.", module: "field", children: [
      { title: "Skills & Certifications", url: "/skills", icon: Award, desc: "Licences and renewals." },
    ] },
  ] },
  { key: "finance", title: "Finance and Payroll", items: [
    { title: "Payroll", url: "/payroll", icon: Wallet, desc: "Illustrative payroll preview.", module: "payroll", roles: ["hr_admin"] },
    { title: "Claims & Reimbursements", url: "/claims", icon: Receipt, desc: "Expense claims and approvals.", module: "claims" },
    { title: "Employee Cash Book", url: "/cashbook", icon: BookOpen, desc: "Advances and reconciliation.", module: "cashbook" },
  ] },
  { key: "experience", title: "Employee Experience", items: [
    { title: "Employee Self-Service", url: "/self-service", icon: UserCircle, desc: "My profile, attendance and leave.", module: "self_service" },
    { title: "Approval Centre", url: "/approvals", icon: CheckSquare, desc: "Everything waiting for your decision.", module: "approvals", roles: MANAGERS, counter: "approvals" },
    { title: "Policy & Privacy", url: "/policy-privacy", icon: ShieldCheck, desc: "Acknowledgments, privacy requests and confidential reporting." },
    { title: "Documents & Policies", url: "/documents", icon: FileText, desc: "Company handbook and policies.", module: "documents" },
    { title: "Announcements", url: "/announcements", icon: Megaphone, desc: "Company news.", module: "announcements" },
    { title: "AI HR Assistant", url: "/assistant", icon: Bot, desc: "Policy and workforce questions (simulation).", module: "assistant" },
  ] },
  { key: "admin", title: "Administration", items: [
    { title: "Reports & Analytics", url: "/reports", icon: BarChart3, desc: "Headcount and attendance analytics.", module: "reports", roles: MANAGERS },
    { title: "Compliance Centre", url: "/compliance", icon: ShieldCheck, desc: "Statutory settings, calendar and governance.", roles: ["hr_admin"] },
    { title: "Settings & Administration", url: "/settings", icon: Settings, desc: "Company, roles and integrations.", roles: ["hr_admin"] },
  ] },
  { key: "platform", title: "Skapare Platform", staffOnly: true, items: [
    { title: "Super Admin", url: "/super-admin", icon: Building2, desc: "Customers, subscriptions, modules, billing, support." },
    { title: "Sales Leads", url: "/sales-leads", icon: Inbox, desc: "Demo and sales enquiries." },
  ] },
];

export const MODULES: { key: ModuleKey; label: string }[] = [
  { key: "employees", label: "Employees" }, { key: "organization", label: "Organization" }, { key: "attendance", label: "Attendance" },
  { key: "leave", label: "Leave" }, { key: "field", label: "Field Workforce" }, { key: "payroll", label: "Payroll" },
  { key: "claims", label: "Claims" }, { key: "cashbook", label: "Cash Book" }, { key: "self_service", label: "Self-Service" },
  { key: "approvals", label: "Approval Centre" }, { key: "documents", label: "Documents" }, { key: "announcements", label: "Announcements" },
  { key: "reports", label: "Reports" }, { key: "assistant", label: "AI HR Assistant" },
];

/** Pure: which groups/items a user sees. disabled = modules switched off for the company. */
export function visibleNav(roles: string[], disabled: string[], platformStaff: boolean): NavGroup[] {
  const ok = (i: NavItem) => (!i.roles || i.roles.some((r) => roles.includes(r))) && (!i.module || !disabled.includes(i.module));
  const prune = (items: NavItem[]): NavItem[] => items.filter(ok).map((i) => (i.children ? { ...i, children: prune(i.children) } : i));
  return NAV_GROUPS.filter((g) => !g.staffOnly || platformStaff)
    .map((g) => ({ ...g, items: prune(g.items) }))
    .filter((g) => g.items.length > 0);
}

/** Breadcrumb trail for a pathname: [group, item, child?]. */
export function crumbsFor(path: string): string[] {
  for (const g of NAV_GROUPS) for (const i of g.items) {
    if (path === i.url) return [g.title, i.title];
    for (const c of i.children ?? []) if (path === c.url) return [g.title, i.title, c.title];
    if (i.url === "/employees" && path.startsWith("/employees/")) return [g.title, i.title, "Profile"];
  }
  return [];
}

/** Legacy flat list (kept for any consumer expecting it). */
export const NAV: NavItem[] = NAV_GROUPS.flatMap((g) => g.items.flatMap((i) => [i, ...(i.children ?? [])]));
