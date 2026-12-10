import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { todayISO } from "@/lib/hr-store";

export type GpsSettings = { company_id: string; enabled: boolean; interval_minutes: number; accuracy_threshold_m: number; retention_days: number; tracked_categories: string[]; checkin_categories: string[]; geofence_enforced: boolean; geofence_policy: string; geofence_categories: string[]; notice: string; tracking_start: string | null; tracking_end: string | null; signal_timeout_minutes: number; manager_access: boolean };

export function useGpsSettings() {
  return useQuery({ queryKey: ["gps-settings"], queryFn: async () => {
    const [s, f, t] = await Promise.all([
      supabase.from("gps_settings").select("*").maybeSingle(),
      supabase.from("geofences").select("*").order("name").limit(1000),
      supabase.from("gps_tests").select("*").order("created_at", { ascending: false }).limit(20),
    ]);
    for (const response of [s, f, t]) if (response.error) throw response.error;
    return { settings: s.data as GpsSettings | null, fences: f.data ?? [], tests: t.data ?? [] };
  } });
}

/** Locations the caller is authorized to see (RLS: HR all, managers their reports, self). */
export function useTracking(date: string) {
  return useQuery({ queryKey: ["tracking", date], refetchInterval: 60000, queryFn: async () => {
    const [sessions, employees, devices, attendance] = await Promise.all([
      supabase.from("tracking_sessions").select("*").eq("work_date", date),
      supabase.rpc("gps_tracking_employees"),
      supabase.from("gps_devices").select("*").is("revoked_at", null).order("last_seen_at", { ascending: false }),
      supabase.from("attendance_records").select("employee_id,check_in,check_out").eq("work_date", date),
    ]);
    for (const response of [sessions, employees, devices, attendance]) if (response.error) throw response.error;
    const points = [];
    for (let offset = 0; ; offset += 1000) {
      const response = await supabase.from("location_points").select("*").gte("captured_at", `${date}T00:00:00+05:30`).lte("captured_at", `${date}T23:59:59.999+05:30`).order("captured_at").order("id").range(offset, offset + 999);
      if (response.error) throw response.error;
      points.push(...(response.data ?? []));
      if ((response.data?.length ?? 0) < 1000) break;
    }
    return { sessions: sessions.data ?? [], points, employees: employees.data ?? [], devices: devices.data ?? [], attendance: attendance.data ?? [], fetchedAt: Date.now() };
  } });
}

export function useMySession(empId: string | null, includeClosed = false) {
  return useQuery({ queryKey: ["my-session", empId, includeClosed], enabled: !!empId, refetchInterval: 60000, queryFn: async () => {
    if (!empId) return null;
    let request = supabase.from("tracking_sessions").select("*").eq("employee_id", empId).eq("work_date", todayISO());
    if (!includeClosed) request = request.is("ended_at", null).gt("authorized_until", new Date().toISOString());
    const { data, error } = await request.maybeSingle();
    if (error) throw error;
    return data;
  } });
}

export const useRefreshGps = () => { const qc = useQueryClient(); return () => { qc.invalidateQueries({ queryKey: ["tracking"] }); qc.invalidateQueries({ queryKey: ["my-session"] }); qc.invalidateQueries({ queryKey: ["gps-settings"] }); qc.invalidateQueries({ queryKey: ["attendance-locations"] }); }; };

export function useMyDeviceStatus(empId: string | null, platform: "android" | "ios") {
  return useQuery({ queryKey: ["my-gps-device", empId, platform], enabled: !!empId, refetchInterval: 60000, queryFn: async () => {
    if (!empId) return null;
    const { data, error } = await supabase.from("gps_devices").select("*").eq("employee_id", empId).eq("device_os", platform).is("revoked_at", null).order("last_seen_at", { ascending: false }).limit(1).maybeSingle();
    if (error) throw error;
    return data;
  } });
}
