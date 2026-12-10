import { Activity, BarChart3, Building2, ClipboardList, CreditCard, Globe, LayoutDashboard, LifeBuoy, ListChecks, Settings, ShieldCheck, Tags, UserPlus, Users, Wallet } from "lucide-react";
import { useSyncExternalStore } from "react";

/* Navigation for the independent Platform Super Admin console (never shown to customer users). */
export const PLATFORM_NAV = [
  { group: "Platform Overview", items: [
    { id: "dashboard", title: "Dashboard", icon: LayoutDashboard },
    { id: "companies", title: "Companies", icon: Building2 },
    { id: "users", title: "Platform Users", icon: Users },
    { id: "onboarding", title: "Customer Onboarding", icon: UserPlus },
  ] },
  { group: "Business Management", items: [
    { id: "plans", title: "Plans & Pricing", icon: Tags },
    { id: "subscriptions", title: "Subscriptions", icon: CreditCard },
    { id: "billing", title: "Billing & Payments", icon: Wallet },
    { id: "leads", title: "Sales Leads", icon: ClipboardList },
  ] },
  { group: "Platform Operations", items: [
    { id: "domains", title: "Domains & Subdomains", icon: Globe },
    { id: "support", title: "Support Tickets", icon: LifeBuoy },
    { id: "analytics", title: "Analytics & Reports", icon: BarChart3 },
    { id: "health", title: "System Health", icon: Activity },
  ] },
  { group: "Administration", items: [
    { id: "roles", title: "Roles & Permissions", icon: ShieldCheck },
    { id: "legal", title: "Legal & Compliance", icon: ShieldCheck },
    { id: "audit", title: "Audit Logs", icon: ListChecks },
    { id: "settings", title: "Platform Settings", icon: Settings },
  ] },
] as const;
export type PlatformSection = (typeof PLATFORM_NAV)[number]["items"][number]["id"];
export const PLATFORM_SECTIONS = PLATFORM_NAV.flatMap((g) => g.items.map((i) => i.id)) as PlatformSection[];
export const parseSection = (v: unknown): PlatformSection => (PLATFORM_SECTIONS as string[]).includes(String(v)) ? (v as PlatformSection) : "dashboard";
const ITEMS: readonly { id: string; title: string }[] = PLATFORM_NAV.flatMap((g): readonly { id: string; title: string }[] => g.items);
export const sectionTitle = (id: PlatformSection) => ITEMS.find((i) => i.id === id)?.title ?? "Dashboard";

/* Temporary, in-memory support-workspace context. Never persisted, cleared on exit and sign-out. */
export type SupportView = {
  company: { id: string; name: string; code: string; status: string; is_demo: boolean; logo_url: string | null; created_at: string };
  counts: Record<string, number>; subscription: Record<string, string | number | null> | null; domains: { hostname: string; status: string }[];
  reason: string; openedAt: string;
};
let current: SupportView | null = null;
const subs = new Set<() => void>();
export const supportContext = {
  get: () => current,
  set: (v: SupportView | null) => { current = v; subs.forEach((f) => f()); },
  subscribe: (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; },
};
export const useSupportView = () => useSyncExternalStore(supportContext.subscribe, supportContext.get, () => null);
