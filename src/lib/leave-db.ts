// Leave requests & policy from the backend (Phase 3). Rules live in hr-logic.
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { DEFAULT_LEAVE_POLICY, type Leave, type LeavePolicy, type LeaveType } from "@/lib/hr-logic";
import { hr } from "@/lib/hr-store";

export const LEAVE_KEY = ["leave-data"] as const;
async function load(): Promise<{ policy: LeavePolicy; leaves: Leave[] }> {
  const [{ data: p }, { data: rows, error }] = await Promise.all([
    supabase.from("leave_policies").select("*").maybeSingle(),
    supabase.from("leave_requests").select("id,employee_id,leave_type,from_date,to_date,reason,status").order("from_date", { ascending: false }),
  ]);
  if (error) throw error;
  const policy = p ? { monthlyCredit: Number(p.monthly_credit), expiry: (p.expiry === "year" ? "year" : "month") as LeavePolicy["expiry"], maternityDays: p.maternity_days } : DEFAULT_LEAVE_POLICY;
  return { policy, leaves: (rows ?? []).map((r) => ({ id: r.id, empId: r.employee_id, type: r.leave_type as LeaveType, from: r.from_date, to: r.to_date, reason: r.reason, status: r.status as Leave["status"] })) };
}
export const useLeaveData = () => useQuery({ queryKey: LEAVE_KEY, queryFn: load });
export function useRefreshLeave() { const qc = useQueryClient(); return () => qc.invalidateQueries({ queryKey: LEAVE_KEY }); }

/** Mounted once in the signed-in layout: mirrors backend leave into the shared store. */
export function LeaveSync() {
  const q = useLeaveData();
  useEffect(() => { if (q.data) hr.setLeaves(q.data.leaves); }, [q.data]);
  return null;
}
