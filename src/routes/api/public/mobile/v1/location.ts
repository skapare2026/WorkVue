import { createFileRoute } from "@tanstack/react-router";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { mobileLocationSchema } from "@/lib/mobile-location-schema";

/**
 * Native Android/iPhone API. Requires the employee's sign-in access token as
 * `Authorization: Bearer <token>`. All checks (own employee, active session, shift hours, interval) run in the database.
 * Versioned registration/health/config/punch/sync contract: docs/mobile-integration.md.
 */
export const Route = createFileRoute("/api/public/mobile/v1/location")({
  server: { handlers: { POST: async ({ request }) => {
    const respond = (data: unknown, status = 200) => Response.json(data, { status, headers: { "Cache-Control": "no-store" } });
    const auth = request.headers.get("authorization") ?? "";
    const token = auth.startsWith("Bearer ") ? auth.slice(7) : "";
    if (!token) return respond({ error: "Missing bearer token" }, 401);
    const url = process.env["SUPABASE_URL"]; const key = process.env["SUPABASE_PUBLISHABLE_KEY"];
    if (!url || !key) return respond({ error: "Server not configured" }, 500);
    const sb = createClient<Database>(url, key, { auth: { persistSession: false, autoRefreshToken: false, storage: undefined }, global: { headers: { Authorization: `Bearer ${token}`, apikey: key } } });
    const { data: u, error: ue } = await sb.auth.getUser(token);
    if (ue || !u.user) return respond({ error: "Invalid session" }, 401);
    let raw: unknown;
    try { const text = await request.text(); if (text.length > 100000) return respond({ error: "Request too large" }, 413); raw = JSON.parse(text); } catch { return respond({ error: "Invalid JSON" }, 400); }
    const parsed = mobileLocationSchema.safeParse(raw);
    if (!parsed.success) return respond({ error: "Invalid mobile request", details: parsed.error.flatten() }, 400);
    const b = parsed.data;
    if (b.action === "register") {
      const { data, error } = await sb.rpc("register_mobile_device", { _installation: b.installation_id, _name: b.name, _platform: b.platform });
      return error ? respond({ error: error.message }, 403) : respond(data);
    }
    if (b.action === "health") {
      const { data, error } = await sb.rpc("gps_device_health", { _device: b.device_id, _permission: b.permission, _running: b.running, _pending: b.pending_count });
      return error ? respond({ error: error.message }, 403) : respond(data);
    }
    if (b.action === "config") {
      const { data, error } = await sb.rpc("gps_device_config", { _device: b.device_id });
      return error ? respond({ error: error.message }, 403) : respond(data);
    }
    if (b.action === "sync") {
      const { data, error } = await sb.rpc("sync_gps_points", { _device: b.device_id, _session: b.session_id, _points: b.points });
      return error ? respond({ error: error.message }, 403) : respond(data);
    }
    if (b.action === "check_in" || b.action === "check_out") {
      const { data: config, error: ce } = await sb.rpc("gps_device_config", { _device: b.device_id });
      if (ce) return respond({ error: ce.message }, 403);
      const { data: device, error: de } = await sb.from("gps_devices").select("id,device_os").eq("id", b.device_id).eq("user_id", u.user.id).is("revoked_at", null).maybeSingle();
      if (de || !device) return respond({ error: "Device not authorized" }, 403);
      const { data: emp } = await sb.rpc("my_employee_id");
      if (!emp) return respond({ error: "Account not linked to an employee" }, 403);
      const { data, error } = await sb.rpc("attendance_punch_geo", { _employee_id: emp, _kind: b.action === "check_in" ? "in" : "out", _source: device.device_os, ...(b.lat !== undefined && b.lng !== undefined && b.accuracy !== undefined ? { _lat: b.lat, _lng: b.lng, _accuracy: b.accuracy } : {}), ...(b.captured_at ? { _captured_at: b.captured_at } : {}), ...(b.error ? { _error: b.error } : {}) });
      return error ? respond({ error: error.message }, 400) : respond({ punch: data, previous_config: config });
    }
    return respond({ error: "Unknown action" }, 400);
  } } },
});
