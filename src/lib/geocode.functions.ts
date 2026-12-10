import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/** Looks up and stores the street address for one attendance location the caller may see. */
export const saveAttendanceAddress = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ eventId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { supabase } = context as { supabase: import("@supabase/supabase-js").SupabaseClient };
    const { data: ev, error } = await supabase.from("attendance_location_events").select("id,lat,lng,location_address,employee_id").eq("id", data.eventId).maybeSingle();
    if (error || !ev) return { address: null, error: "Location record not available" };
    const { userId } = context as { userId: string };
    const [{ data: mine }, { data: isHr }] = await Promise.all([
      supabase.rpc("my_employee_id"),
      supabase.rpc("has_role", { _user_id: userId, _role: "hr_admin" }),
    ]);
    if (ev.employee_id !== mine && isHr !== true) return { address: null, error: "Only HR or the employee can save this address" };
    if (ev.location_address) return { address: ev.location_address as string, error: null };
    if (ev.lat == null || ev.lng == null) return { address: null, error: "No coordinates captured" };
    const lovable = process.env["LOVABLE_API_KEY"], maps = process.env["GOOGLE_MAPS_API_KEY"];
    if (!lovable || !maps) return { address: null, error: "Address lookup is not configured" };
    const res = await fetch(`https://connector-gateway.lovable.dev/google_maps/maps/api/geocode/json?latlng=${ev.lat},${ev.lng}`, { headers: { Authorization: `Bearer ${lovable}`, "X-Connection-Api-Key": maps } });
    if (!res.ok) { console.error(`Geocoding failed [${res.status}]: ${await res.text()}`); return { address: null, error: "Address lookup unavailable" }; }
    const body = (await res.json()) as { status?: string; results?: { formatted_address?: string }[] };
    const address = body.results?.[0]?.formatted_address?.slice(0, 300) ?? null;
    if (!address) return { address: null, error: "No address found" };
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await supabaseAdmin.from("attendance_location_events").update({ location_address: address }).eq("id", ev.id).is("location_address", null);
    return { address, error: null };
  });
