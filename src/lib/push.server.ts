import { activePushRecipients, classifyFcmResponse, PUSH_PATH, type PushCategory } from "./push-rules";

const GATEWAY_URL = "https://connector-gateway.lovable.dev/firebase_messaging";

export type PushSummary = { recipients: number; devices: number; sent: number; removed: number; failed: number };

/**
 * Sends only to devices registered in `companyId` whose user is still a member of that company.
 * Caller must already have authorized the sender for this company and category.
 */
export async function sendCompanyPush(input: {
  companyId: string; actorId: string; category: PushCategory; title: string; body: string; userIds: string[] | null;
}): Promise<PushSummary> {
  const lovableKey = process.env["LOVABLE_API_KEY"];
  const connKey = process.env["FIREBASE_MESSAGING_API_KEY_1"];
  if (!lovableKey || !connKey) throw new Error("Push notifications are not configured");
  const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");

  const { data: co, error: coErr } = await db.from("companies").select("status,is_demo").eq("id", input.companyId).single();
  if (coErr || !co || co.is_demo || !["active", "trial"].includes(co.status)) throw new Error("Active production workspace required");

  let rq = db.from("user_roles").select("user_id").eq("company_id", input.companyId);
  if (input.userIds) rq = rq.in("user_id", input.userIds);
  const { data: members, error: mErr } = await rq;
  if (mErr) throw new Error("Could not load recipients");
  const memberIds = [...new Set((members ?? []).map((m) => m.user_id))];
  const activeMemberIds: string[] = [];
  for (let i = 0; i < memberIds.length; i += 200) {
    const chunk = memberIds.slice(i, i + 200);
    const { data: disabled, error: disabledError } = await db.from("employees").select("user_id").eq("company_id", input.companyId).not("ess_access_disabled_at", "is", null).in("user_id", chunk);
    if (disabledError) throw new Error("Could not verify recipient access");
    activeMemberIds.push(...activePushRecipients(chunk, (disabled ?? []).flatMap((e) => e.user_id ? [e.user_id] : [])));
  }
  const summary: PushSummary = { recipients: activeMemberIds.length, devices: 0, sent: 0, removed: 0, failed: 0 };

  for (let i = 0; i < activeMemberIds.length; i += 200) {
    const { data: devices, error } = await db.from("mobile_push_devices").select("token")
      .eq("company_id", input.companyId).in("user_id", activeMemberIds.slice(i, i + 200));
    if (error) throw new Error("Could not load devices");
    for (const d of devices ?? []) {
      summary.devices++;
      const res = await fetch(`${GATEWAY_URL}/v1/projects/_/messages:send`, {
        method: "POST",
        headers: { Authorization: `Bearer ${lovableKey}`, "X-Connection-Api-Key": connKey, "Content-Type": "application/json" },
        body: JSON.stringify({ message: { token: d.token, notification: { title: input.title, body: input.body },
          data: { path: PUSH_PATH[input.category], category: input.category }, android: { priority: "high" } } }),
      });
      const text = res.ok ? "" : await res.text();
      const outcome = classifyFcmResponse(res.status, text);
      if (outcome === "sent") summary.sent++;
      else if (outcome === "stale") {
        await db.from("mobile_push_devices").delete().eq("token", d.token).eq("company_id", input.companyId);
        summary.removed++;
      } else { summary.failed++; console.error(`FCM send failed [${res.status}]: ${text}`); }
    }
  }

  await db.from("audit_log").insert({ company_id: input.companyId, actor_id: input.actorId, action: "push_sent",
    entity: "push_notification", detail: { category: input.category, title: input.title, ...summary } });
  return summary;
}
