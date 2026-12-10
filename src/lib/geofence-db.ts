import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export function useGeofenceAssignments() {
  return useQuery({ queryKey: ["geofence-assignments"], queryFn: async () => {
    const [assignments, employees] = await Promise.all([
      supabase.from("geofence_assignments").select("*").order("created_at", { ascending: false }).limit(1000),
      supabase.from("employees").select("id,name,classification,attendance_location_mode").order("name").limit(1000),
    ]);
    if (assignments.error) throw assignments.error;
    if (employees.error) throw employees.error;
    return { assignments: assignments.data, employees: employees.data };
  } });
}

export function useAttendanceLocations(date: string) {
  return useQuery({ queryKey: ["attendance-locations", date], refetchInterval: 60000, queryFn: async () => {
    const events = [];
    for (let offset = 0; ; offset += 1000) {
      const response = await supabase.from("attendance_location_events").select("*,regularization_requests(status)").eq("work_date", date).order("recorded_at", { ascending: false }).order("id").range(offset, offset + 999);
      if (response.error) throw response.error;
      events.push(...(response.data ?? []));
      if ((response.data?.length ?? 0) < 1000) break;
    }
    return events;
  } });
}

export function useRefreshGeofences() {
  const qc = useQueryClient();
  return () => {
    void qc.invalidateQueries({ queryKey: ["gps-settings"] });
    void qc.invalidateQueries({ queryKey: ["geofence-assignments"] });
    void qc.invalidateQueries({ queryKey: ["attendance-locations"] });
    void qc.invalidateQueries({ queryKey: ["tracking"] });
  };
}