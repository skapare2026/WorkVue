import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useMyRoles } from "@/hooks/use-my-roles";

/** The signed-in user's own company (via their membership row; staff can see other companies, so never "first row"). */
export function useCompany() {
  return useQuery({ queryKey: ["my-company"], staleTime: 60_000, queryFn: async () => {
    const { data: u } = await supabase.auth.getUser();
    if (!u.user) return null;
    // Organization comes only from the verified membership row — never a default or client-supplied ID.
    const { data: m } = await supabase.from("user_roles").select("company_id").eq("user_id", u.user.id).limit(1).maybeSingle();
    if (!m) return null;
    const { data } = await supabase.from("companies").select("id,name,company_code,is_demo,logo_url,status,archived_at,employee_mfa_required,organization_mfa_required").eq("id", m.company_id).maybeSingle();
    if (data) return data;
    // Suspended/archived companies are not readable; fetch only the status so the user sees why.
    const { data: st } = await supabase.rpc("my_company_status");
    const v = st as { id?: string; status?: string; archived_at?: string | null; is_demo?: boolean } | null;
    if (!v?.id) return null;
    return { id: v.id, name: "", company_code: "", is_demo: v.is_demo ?? false, logo_url: null, status: v.status ?? "suspended", archived_at: v.archived_at ?? null, employee_mfa_required: false, organization_mfa_required: false };
  } });
}

/** Modules unavailable to the user's company: switched off, or not in the subscribed plan. (UI only — the database enforces the same rule.) */
export function useDisabledModules() {
  const co = useCompany().data;
  const q = useQuery({ queryKey: ["company-modules", co?.id], enabled: !!co?.id, queryFn: async () => {
    const [m, s] = await Promise.all([
      supabase.from("company_modules").select("module,enabled").eq("company_id", co!.id),
      supabase.from("company_subscriptions").select("plan").eq("company_id", co!.id).maybeSingle(),
    ]);
    const off = (m.data ?? []).filter((x) => !x.enabled).map((x) => x.module);
    if (s.data?.plan) {
      const { data: p } = await supabase.from("subscription_plans").select("modules").eq("code", s.data.plan).maybeSingle();
      const inc = p?.modules ?? [];
      if (inc.length) for (const k of ["employees","organization","attendance","leave","field","payroll","claims","cashbook","self_service","approvals","documents","announcements","reports","assistant"]) if (!inc.includes(k)) off.push(k);
    }
    return off;
  } });
  return q.data ?? [];
}

/** The company's subscription with its plan, for status banners. */
export function useSubscription() {
  const co = useCompany().data;
  return useQuery({ queryKey: ["my-subscription", co?.id], enabled: !!co?.id, queryFn: async () => (await supabase.from("company_subscriptions").select("plan,status,trial_ends_on,renewal_date").eq("company_id", co!.id).maybeSingle()).data });
}

/** Pending approval counts for staff (RLS-scoped to the user's company). */
export function usePendingCounts() {
  const me = useMyRoles();
  const q = useQuery({ queryKey: ["pending-counts"], enabled: me.isStaff, refetchInterval: 60_000, queryFn: async () => {
    const c = (t: "leave_requests" | "regularization_requests" | "lop_proposals", s: string) =>
      supabase.from(t).select("id", { count: "exact", head: true }).eq("status", s).then((r) => r.count ?? 0);
    const [leave, reg, lop] = await Promise.all([c("leave_requests", "Pending"), c("regularization_requests", "Pending"), me.isHR ? c("lop_proposals", "Proposed") : Promise.resolve(0)]);
    return { leave, attendance: reg + lop, approvals: leave + reg + lop };
  } });
  return q.data ?? { leave: 0, attendance: 0, approvals: 0 };
}
