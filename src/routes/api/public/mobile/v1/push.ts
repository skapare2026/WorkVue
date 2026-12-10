import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { createClient } from "@supabase/supabase-js";

const input = z.object({ action: z.literal("register"), token: z.string().min(20).max(4096) }).strict();
export const Route = createFileRoute("/api/public/mobile/v1/push")({
  server: { handlers: { POST: async ({ request }) => {
    const reply = (data: unknown, status = 200) => Response.json(data, { status, headers: { "Cache-Control": "no-store" } });
    const authorization = request.headers.get("authorization") ?? "";
    if (!authorization.startsWith("Bearer ")) return reply({ error: "Sign in before registering notifications" }, 401);
    const url = process.env['SUPABASE_URL']; const key = process.env['SUPABASE_PUBLISHABLE_KEY'];
    if (!url || !key) return reply({ error: "Notification service unavailable" }, 503);
    const sb = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false }, global: { headers: { Authorization: authorization, apikey: key } } });
    const user = await sb.auth.getUser(authorization.slice(7));
    if (user.error || !user.data.user) return reply({ error: "Invalid sign-in session" }, 401);
    let data: z.infer<typeof input>;
    try { const text = await request.text(); if (text.length > 6000) return reply({ error: "Request too large" }, 413); data = input.parse(JSON.parse(text)); }
    catch { return reply({ error: "Invalid notification registration" }, 400); }
    const result = await sb.rpc("register_mobile_push", { _token: data.token });
    if (result.error) return reply({ error: result.error.code === "PGRST202" ? "Notifications need the approved mobile registration deployment. Contact your administrator." : "Notification registration was not authorized" }, result.error.code === "PGRST202" ? 503 : 403);
    return reply({ registered: true });
  } } },
});
