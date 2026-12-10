/** Which attendance location events count as exceptions needing an AI reason, and the privacy-safe facts sent to the model. Pure; tested. */
export type LocationEventFacts = { id: string; punch_kind: string; allowed: boolean; inside_geofence: boolean | null; suspicious: boolean; exception_reason: string | null; distance_m: number | null; accuracy_m: number | null; ai_summary: string | null };

export const isLocationException = (e: LocationEventFacts) => !e.allowed || e.inside_geofence === false || e.suspicious || !!e.exception_reason;
export const needsAiSummary = (e: LocationEventFacts) => isLocationException(e) && !e.ai_summary;

/** No names, employee IDs, coordinates or addresses leave the app — only the exception facts. */
export function exceptionFacts(e: LocationEventFacts) {
  return { id: e.id, punch: e.punch_kind === "in" ? "check-in" : "check-out", accepted: e.allowed, inside_geofence: e.inside_geofence, suspicious_jump: e.suspicious, system_reason: e.exception_reason, distance_m: e.distance_m == null ? null : Math.round(e.distance_m), accuracy_m: e.accuracy_m == null ? null : Math.round(e.accuracy_m) };
}

export const cleanSummary = (s: unknown) => typeof s === "string" ? s.replace(/\s+/g, " ").trim().slice(0, 160) || null : null;
