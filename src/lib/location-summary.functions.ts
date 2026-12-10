import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { cleanSummary, exceptionFacts, needsAiSummary } from "./location-exceptions";

/** HR only: writes a short AI reason for each new GPS attendance exception on one date in the caller's company. */
export const summarizeLocationExceptions = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/) }).parse(d))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context as { supabase: import("@supabase/supabase-js").SupabaseClient; userId: string };
    const [{ data: isHr }, { data: co }] = await Promise.all([supabase.rpc("has_role", { _user_id: userId, _role: "hr_admin" }), supabase.rpc("company_of", { _user_id: userId })]);
    if (isHr !== true || !co) return { updated: 0, error: "Only HR Admins can summarize exceptions" };
    const { data: rows, error } = await supabase.from("attendance_location_events").select("id,punch_kind,allowed,inside_geofence,suspicious,exception_reason,distance_m,accuracy_m,ai_summary").eq("company_id", co).eq("work_date", data.date).is("ai_summary", null).limit(200);
    if (error) return { updated: 0, error: "Location records unavailable" };
    const pending = (rows ?? []).filter(needsAiSummary);
    if (!pending.length) return { updated: 0, error: null };
    const { streamResponse, GatewayError } = await import("@lovable.dev/ai-gateway");
    let text = "";
    try {
      const stream = await streamResponse({
        model: "openai/gpt-6-astra",
        instructions: "You help HR review GPS attendance exceptions. For each record write one plain-English reason under 15 words (e.g. 'Checked in 340 m outside office; weak GPS ±120 m'). State facts only; never accuse the employee.",
        input: [{ role: "user", content: JSON.stringify(pending.map(exceptionFacts)) }],
        text: { format: { type: "json_schema", name: "exception_summaries", strict: true, schema: { type: "object", additionalProperties: false, required: ["summaries"], properties: { summaries: { type: "array", items: { type: "object", additionalProperties: false, required: ["id", "reason"], properties: { id: { type: "string" }, reason: { type: "string" } } } } } } } },
      });
      for await (const ev of stream) if (ev.type === "response.output_text.delta") text += ev.delta;
    } catch (e) {
      if (e instanceof GatewayError) { console.error("AI summary failed", e.code, e.ids); return { updated: 0, error: e.code === "payment_required" ? "AI credits are exhausted" : "AI summary is unavailable right now" }; }
      throw e;
    }
    let parsed: { summaries?: { id: string; reason: string }[] } = {};
    try { parsed = JSON.parse(text); } catch { return { updated: 0, error: "AI returned an unreadable answer" }; }
    const ids = new Set(pending.map((p) => p.id));
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    let updated = 0;
    for (const s of parsed.summaries ?? []) {
      const reason = cleanSummary(s.reason);
      if (!reason || !ids.has(s.id)) continue;
      const { error: uerr } = await supabaseAdmin.from("attendance_location_events").update({ ai_summary: reason }).eq("id", s.id).eq("company_id", co).is("ai_summary", null);
      if (!uerr) updated++;
    }
    return { updated, error: null };
  });
