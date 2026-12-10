import { Capacitor, registerPlugin } from "@capacitor/core";
import { supabase } from "@/integrations/supabase/client";

export type NativeHealth = { installationId: string; deviceName: string; permission: "required" | "foreground" | "background" | "denied"; running: boolean; pendingCount: number };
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