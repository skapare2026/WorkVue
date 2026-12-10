import { supabase } from "@/integrations/supabase/client";
import { classifyGeoError, type GeoErrorCode } from "@/lib/geo";
import { Capacitor } from "@capacitor/core";

export type Fix = { ok: true; lat: number; lng: number; accuracy: number; at: string } | { ok: false; code: GeoErrorCode };

/** One-shot browser location read (call only from event handlers). */
export function capturePosition(timeout = 15000): Promise<Fix> {
  if (typeof window !== "undefined") {
    return import("@capacitor/core").then(async ({ Capacitor }) => {
      if (Capacitor.isNativePlatform()) {
        try {
          const { Geolocation } = await import("@capacitor/geolocation");
          const permission = await Geolocation.requestPermissions({ permissions: ["location"] });
          if (permission.location !== "granted") return { ok: false as const, code: "denied" as const };
          const p = await Geolocation.getCurrentPosition({ enableHighAccuracy: true, timeout, maximumAge: 0 });
          return { ok: true as const, lat: p.coords.latitude, lng: p.coords.longitude, accuracy: p.coords.accuracy, at: new Date(p.timestamp).toISOString() };
        } catch (e) {
          const code = e && typeof e === "object" && "code" in e ? String(e.code) : "";
          return { ok: false as const, code: code === "OS-PLUG-GLOC-0003" ? "denied" as const : code === "OS-PLUG-GLOC-0010" ? "timeout" as const : "unavailable" as const };
        }
      }
      return captureBrowserPosition(timeout);
    });
  }
  return captureBrowserPosition(timeout);
}

function captureBrowserPosition(timeout: number): Promise<Fix> {
  if (typeof navigator === "undefined" || !("geolocation" in navigator)) return Promise.resolve({ ok: false, code: "unsupported" });
  if (!window.isSecureContext) return Promise.resolve({ ok: false, code: "insecure" });
  return new Promise((res) => navigator.geolocation.getCurrentPosition(
    (p) => res({ ok: true, lat: p.coords.latitude, lng: p.coords.longitude, accuracy: p.coords.accuracy, at: new Date(p.timestamp).toISOString() }),
    (e) => res({ ok: false, code: classifyGeoError(e.code) }),
    { enableHighAccuracy: true, timeout, maximumAge: 0 },
  ));
}

/** Retry a test briefly, returning as soon as the reading meets the company's limit. */
export function captureAccuratePosition(threshold: number, timeout = 30000): Promise<Fix> {
  if (typeof window !== "undefined" && Capacitor.isNativePlatform()) return captureNativeAccurate(threshold, timeout);
  if (typeof navigator === "undefined" || !("geolocation" in navigator)) return Promise.resolve({ ok: false, code: "unsupported" });
  if (!window.isSecureContext) return Promise.resolve({ ok: false, code: "insecure" });
  return new Promise((resolve) => {
    let best: Extract<Fix, { ok: true }> | null = null;
    let settled = false;
    let watchId: number | undefined;
    const finish = (fix: Fix) => {
      if (settled) return;
      settled = true;
      if (watchId !== undefined) navigator.geolocation.clearWatch(watchId);
      window.clearTimeout(timer);
      resolve(fix);
    };
    const timer = window.setTimeout(() => finish(best ?? { ok: false, code: "timeout" }), timeout);
    watchId = navigator.geolocation.watchPosition(
      (p) => {
        const fix = { ok: true as const, lat: p.coords.latitude, lng: p.coords.longitude, accuracy: p.coords.accuracy, at: new Date(p.timestamp).toISOString() };
        if (!best || fix.accuracy < best.accuracy) best = fix;
        if (fix.accuracy <= threshold) finish(fix);
      },
      (e) => { if (e.code === 1) finish({ ok: false, code: "denied" }); },
      { enableHighAccuracy: true, timeout, maximumAge: 0 },
    );
    if (settled) navigator.geolocation.clearWatch(watchId);
  });
}

async function captureNativeAccurate(threshold: number, timeout: number): Promise<Fix> {
  const deadline = Date.now() + timeout;
  let best: Extract<Fix, { ok: true }> | null = null;
  while (Date.now() < deadline) {
    const fix = await capturePosition(Math.max(1000, Math.min(10000, deadline - Date.now())));
    if (!fix.ok && fix.code === "denied") return fix;
    if (fix.ok) {
      if (!best || fix.accuracy < best.accuracy) best = fix;
      if (fix.accuracy <= threshold) return fix;
    }
    if (Date.now() < deadline) await new Promise((resolve) => window.setTimeout(resolve, Math.min(500, deadline - Date.now())));
  }
  return best ?? { ok: false, code: "timeout" };
}

/** Test GPS: retries briefly and records only pass/fail + accuracy (no coordinates). */
export async function testGps(companyId: string, threshold: number) {
  const f = await captureAccuratePosition(threshold);
  const ok = f.ok && f.accuracy <= threshold;
  const code = f.ok ? (ok ? null : "low_accuracy") : f.code;
  const { error } = await supabase.from("gps_tests").insert({ company_id: companyId, ok, error_code: code, accuracy_m: f.ok ? f.accuracy : null, user_agent: navigator.userAgent.slice(0, 160) });
  if (error) throw new Error(`GPS test could not be recorded: ${error.message}`);
  return { fix: f, ok, code };
}
