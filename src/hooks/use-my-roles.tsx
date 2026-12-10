import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

/** Signed-in user's roles from the protected roles table (never from browser storage). */
export function useMyRoles() {
  const q = useQuery({
    queryKey: ["my-roles"],
    queryFn: async () => {
      const { data: u } = await supabase.auth.getUser();
      if (!u.user) return { roles: [] as string[], employeeId: null as string | null, platformStaff: false };
      const [{ data: r }, { data: e }, { data: s }] = await Promise.all([
        supabase.from("user_roles").select("role").eq("user_id", u.user.id),
        supabase.from("employees").select("id").eq("user_id", u.user.id).maybeSingle(),
        supabase.rpc("is_platform_staff", { _uid: u.user.id }),
      ]);
      return { roles: (r ?? []).map((x) => x.role as string), employeeId: e?.id ?? null, platformStaff: s === true };
    },
  });
  const roles = q.data?.roles ?? [];
  return {
    roles, employeeId: q.data?.employeeId ?? null, isHR: roles.includes("hr_admin"),
    isStaff: roles.some((r) => ["hr_admin", "manager", "technical_manager"].includes(r)),
    isPlatformStaff: q.data?.platformStaff ?? false, loading: q.isLoading,
  };
}
