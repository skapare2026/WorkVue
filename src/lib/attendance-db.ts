// Attendance data from the backend (Phase 2). Rules live in hr-logic; this only loads/saves.
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { addDays, dateRange, evaluateMonth, DEFAULT_POLICY, type AttRecord, type DayEval, type ShiftPolicy } from "@/lib/hr-logic";
import { onLeave } from "@/lib/hr-logic";
import { todayISO, type State } from "@/lib/hr-store";

export type RegRequest = { id: string; employee_id: string; work_date: string; reason: string; status: string; created_at: string };
export type Lop = { id: string; employee_id: string; work_date: string; days: number; reason: string; status: string };
export type AttData = { policy: ShiftPolicy; records: AttRecord[]; regs: RegRequest[]; lops: Lop[]; from: string };

export const ATT_KEY = ["attendance-data"] as const;
export const windowStart = (today = todayISO()) => addDays(today, -40).slice(0, 8) + "01";

async function load(): Promise<AttData> {
  await supabase.rpc("auto_close_attendance");
  const from = windowStart();
  const [{ data: p }, { data: regs }, { data: lops }] = await Promise.all([
    supabase.from("shift_policies").select("*").maybeSingle(),
    supabase.from("regularization_requests").select("id,employee_id,work_date,reason,status,created_at").order("created_at", { ascending: false }),
    supabase.from("lop_proposals").select("id,employee_id,work_date,days,reason,status").order("work_date", { ascending: false }),
  ]);
  const rows: AttRecord[] = [];
  for (let i = 0; ; i += 1000) {
    const { data, error } = await supabase.from("attendance_records").select("employee_id,work_date,check_in,check_out,auto_closed,corrected_status,correction_reason").gte("work_date", from).range(i, i + 999);
    if (error) throw error;
    rows.push(...(data ?? []).map((r) => ({ empId: r.employee_id, date: r.work_date, checkIn: r.check_in?.slice(0, 5) ?? null, checkOut: r.check_out?.slice(0, 5) ?? null, autoClosed: r.auto_closed, correctedStatus: r.corrected_status, correctionReason: r.correction_reason })));
    if (!data || data.length < 1000) break;
  }
  const policy = p ? { start: p.start_time.slice(0, 5), end: p.end_time.slice(0, 5), graceMinutes: p.grace_minutes, maxGrace: p.max_grace_per_cycle } : DEFAULT_POLICY;
  return { policy, records: rows, regs: (regs ?? []) as RegRequest[], lops: (lops ?? []).map((l) => ({ ...l, days: Number(l.days) })), from };
}

export function useAttendanceData() {
  return useQuery({ queryKey: ATT_KEY, queryFn: load });
}
export function useRefreshAttendance() {
  const qc = useQueryClient();
  return () => qc.invalidateQueries({ queryKey: ATT_KEY });
}

/** Returns a lookup (empId, date) → evaluated day, computed with the shared grace/LOP rules. */
export function buildEvaluator(st: State, data: AttData | undefined, today = todayISO()) {
  const cache = new Map<string, Map<string, DayEval>>();
  const dates = dateRange(data?.from ?? windowStart(today), today);
  return (empId: string, date: string): DayEval => {
    let m = cache.get(empId);
    if (!m) {
      const approved = new Set((data?.regs ?? []).filter((r) => r.employee_id === empId && r.status === "Approved").map((r) => r.work_date));
      const leaveDates = new Set(dates.filter((d) => onLeave(st.leaves, empId, d)));
      const joined = st.employees.find((e) => e.id === empId)?.joiningDate ?? "";
      m = evaluateMonth({ policy: data?.policy ?? DEFAULT_POLICY, empId, dates: dates.filter((d) => d >= joined), records: data?.records ?? [], regularizedDates: approved, leaveDates, today }).days;
      cache.set(empId, m);
    }
    return m.get(date) ?? { status: "Not checked in", lateMinutes: 0, usedGrace: false, needsRegularization: false, autoClosed: false };
  };
}
export const countsAsPresent = (s: string) => s === "Present" || s === "Late" || s === "Half Day";
