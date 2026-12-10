export type DeviceHealth = { device_os?: string; permission: string; service_running: boolean; pending_count: number; last_seen_at: string; last_gps_at: string | null; revoked_at: string | null };
export type SessionHealth = { source: string; started_at: string; ended_at: string | null; authorized_until: string | null; last_point_at: string | null };
export type TrackingStatus = "Native app not installed" | "Device registered" | "GPS permission required" | "Tracking active" | "GPS signal unavailable" | "Offline synchronization pending" | "Tracking stopped" | "Browser tracking only";

/** Active means a recent authenticated heartbeat AND a recently accepted GPS record. */
export function trackingStatus(device: DeviceHealth | undefined, session: SessionHealth | undefined, timeoutMinutes: number, now: number): TrackingStatus {
  const open = !!session && !session.ended_at && (!session.authorized_until || now < Date.parse(session.authorized_until));
  if (!device || device.revoked_at) return open && session?.source === "web" ? "Browser tracking only" : "Native app not installed";
  const heartbeatFresh = now - Date.parse(device.last_seen_at) <= timeoutMinutes * 60000;
  if (device.pending_count > 0) return "Offline synchronization pending";
  if (!heartbeatFresh) return "GPS signal unavailable";
  if (device.permission !== "background") return "GPS permission required";
  if (!open) return session ? "Tracking stopped" : "Device registered";
  if (session?.source === "web") return "Browser tracking only";
  if (device.device_os && session?.source !== device.device_os) return "Device registered";
  if (!device.service_running) return "Tracking stopped";
  if (!device.last_gps_at || now - Date.parse(device.last_gps_at) > timeoutMinutes * 60000) return "GPS signal unavailable";
  if (!session?.last_point_at || now - Date.parse(session.last_point_at) > timeoutMinutes * 60000) return "GPS signal unavailable";
  return "Tracking active";
}

export function gpsWindowContains(capturedAt: string, start: string, end: string, checkout: string | null): boolean {
  const at = Date.parse(capturedAt);
  return at >= Date.parse(start) && at < Math.min(Date.parse(end), checkout ? Date.parse(checkout) : Infinity);
}

export function trackingCsv(rows: (string | number)[][]): string {
  return rows.map((row) => row.map((cell) => {
    const text = String(cell);
    const safe = typeof cell === "string" && /^\s*[=+\-@\t\r]/.test(text) ? `'${text}` : text;
    return `"${safe.replace(/"/g, '""')}"`;
  }).join(",")).join("\r\n");
}