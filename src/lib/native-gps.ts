import { Capacitor, registerPlugin } from "@capacitor/core";
import { supabase } from "@/integrations/supabase/client";

export type NativeHealth = { installationId: string; deviceName: string; permission: "required" | "foreground" | "background" | "denied"; running: boolean; pendingCount: number; gpsAvailable?: boolean; locationEnabled?: boolean };
export type NativeGpsAvailability = { label: string; detail: string; usable: boolean };
/** Describes local hardware/settings, never server connectivity or a tracking session. */
export function nativeGpsAvailability(health: NativeHealth | null): NativeGpsAvailability {
  if (!health) return { label: "Native GPS unavailable", detail: "This device or app does not provide the WORKVUE native GPS bridge.", usable: false };
  if (typeof health.gpsAvailable !== "boolean" || typeof health.locationEnabled !== "boolean") return { label: "GPS check needs app update", detail: "This app version cannot verify GPS hardware and location settings.", usable: true };
  if (!health.gpsAvailable) return { label: "GPS hardware unavailable", detail: "This device reports no GPS hardware. Browser or network location may still be available.", usable: false };
  if (!health.locationEnabled) return { label: "Location services off", detail: "Turn on Android location services before using GPS attendance.", usable: false };
  if (health.permission === "denied" || health.permission === "required") return { label: "GPS permission required", detail: "GPS is available, but precise location permission has not been granted.", usable: true };
  if (health.permission === "foreground") return { label: "GPS available · foreground only", detail: "Attendance can use location while the app is open; background tracking is not permitted.", usable: true };
  return { label: "GPS available", detail: "GPS hardware, location services and background permission are available; this does not mean tracking is connected or active.", usable: true };
}
type NativeGpsPlugin = {
  getHealth(): Promise<NativeHealth>;
  requestPermissions(): Promise<NativeHealth>;
  configure(options: { endpoint: string; accessToken: string; refreshToken: string; deviceId: string; authUrl: string; publicKey: string }): Promise<void>;
  start(options: { sessionId: string; stopAt: string; intervalMinutes: number; notice: string; retentionDays: number; serverTime: string }): Promise<void>;
  stop(): Promise<void>;
};
const WorkvueLocation = registerPlugin<NativeGpsPlugin>("WorkvueLocation");

/** Call only after hydration. A Capacitor wrapper alone does not imply GPS integration. */
export function hasNativeGps(): boolean {
  return Capacitor.isNativePlatform() && ["android", "ios"].includes(Capacitor.getPlatform()) && Capacitor.isPluginAvailable("WorkvueLocation");
}
export function nativePlatform(): "android" | "ios" { return Capacitor.getPlatform() === "ios" ? "ios" : "android"; }
export async function getNativeGpsHealth(): Promise<NativeHealth | null> { return hasNativeGps() ? WorkvueLocation.getHealth() : null; }
async function mobileRequest(body: Record<string, unknown>) {
  const { data } = await supabase.auth.getSession();
  if (!data.session) throw new Error("Sign in before connecting your device");
  const response = await fetch("/api/public/mobile/v1/location", { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${data.session.access_token}` }, body: JSON.stringify(body) });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error ?? "Device connection failed");
  return { result, session: data.session };
}
export async function connectNativeGps(requestPermission = false) {
  if (!hasNativeGps()) return null;
  const health = requestPermission ? await WorkvueLocation.requestPermissions() : await WorkvueLocation.getHealth();
  const registered = await mobileRequest({ action: "register", installation_id: health.installationId, name: health.deviceName, platform: nativePlatform() });
  const deviceId = String(registered.result.id);
  await WorkvueLocation.configure({ endpoint: `${window.location.origin}/api/public/mobile/v1/location`, accessToken: registered.session.access_token, refreshToken: registered.session.refresh_token, deviceId, authUrl: import.meta.env['VITE_SUPABASE_URL'], publicKey: import.meta.env['VITE_SUPABASE_PUBLISHABLE_KEY'] });
  const { result: config } = await mobileRequest({ action: "health", device_id: deviceId, permission: health.permission, running: health.running, pending_count: health.pendingCount });
  if (config.start_allowed && config.session_id && config.stop_at) {
    await WorkvueLocation.start({ sessionId: config.session_id, stopAt: config.stop_at, intervalMinutes: config.interval_minutes, retentionDays: config.retention_days, notice: config.notice, serverTime: config.server_time });
  } else await WorkvueLocation.stop();
  return { deviceId, config };
}
export async function stopNativeGps() { if (hasNativeGps()) await WorkvueLocation.stop(); }