import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { assertMfaPolicy } from "@/lib/mfa-policy";
import { canSendPush, PUSH_CATEGORIES, PUSH_TITLE } from "./push-rules";
import { sendCompanyPush } from "./push.server";

const schema = z.object({
  category: z.enum(PUSH_CATEGORIES),
  body: z.string().trim().min(1).max(240)
    .refine((b) => !/(https?:\/\/|www\.|[a-z0-9-]+\.(com|net|org|in|io|ly|me|app)\b)/i.test(b), "Links are not allowed in notifications")
    .refine((b) => !/[\u0000-\u001f\u007f]/.test(b), "Invalid characters"),
  recipients: z.union([z.literal("company"), z.array(z.string().uuid()).min(1).max(500)]),
});

/** Sender's company comes only from verified membership; recipients outside it are ignored. */
export const sendPushNotification = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((v: unknown) => schema.parse(v))
  .handler(async ({ data, context }) => {
    const db = context.supabase;
    const { data: co, error } = await db.rpc("company_of", { _user_id: context.userId });
    if (error || !co) throw new Error("Verified company membership required");
    const { data: roles } = await db.from("user_roles").select("role").eq("user_id", context.userId).eq("company_id", co);
    if (!canSendPush((roles ?? []).map((r) => r.role), data.category)) throw new Error("You are not allowed to send this notification");
    await assertMfaPolicy(db);
    return sendCompanyPush({ companyId: co, actorId: context.userId, category: data.category, title: PUSH_TITLE[data.category], body: data.body,
      userIds: data.recipients === "company" ? null : data.recipients });
  });
