import { assertMfaPolicy } from "@/lib/mfa-policy";
import { createServerFn } from "@tanstack/react-start";
import { getRequest, getRequestIP } from "@tanstack/react-start/server";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { lockedUntil, makeRecoveryCode, normaliseRecoveryCode, RECOVERY_CODE_COUNT } from "@/lib/mfa-rules";

type Ctx = { userId: string; claims: Record<string, unknown> };

async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}
async function sha(v: string) {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(v));
  return Array.from(new Uint8Array(d), (b) => b.toString(16).padStart(2, "0")).join("");
}
function ip() { try { return getRequestIP({ xForwardedFor: true }) ?? null; } catch { return null; } }
async function log(userId: string, event: string, success: boolean, detail = "") {
  const db = await admin();
  await db.from("mfa_events").insert({ user_id: userId, event, success, detail: detail.slice(0, 200), ip: ip() });
}
async function lock(userId: string) {
  const db = await admin();
  const since = new Date(Date.now() - 15 * 60_000).toISOString();
  const { data } = await db.from("mfa_events").select("created_at").eq("user_id", userId).eq("success", false).in("event", ["verify", "recovery"]).gte("created_at", since);
  return lockedUntil(data ?? []);
}
const lockedMsg = (d: Date) => ({ ok: false as const, error: `Too many incorrect attempts. Try again after ${d.toISOString()}.`, lockedUntil: d.toISOString() });

export const mfaStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const c = context as Ctx;
    const db = await admin();
    const { count } = await db.from("mfa_recovery_codes").select("id", { count: "exact", head: true }).eq("user_id", c.userId).is("used_at", null);
    const l = await lock(c.userId);
    return { recoveryRemaining: count ?? 0, lockedUntil: l?.toISOString() ?? null };
  });

/** Verifies an authenticator code on the server so failures are counted and rate limited. */
export const verifyAuthenticatorCode = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ factorId: z.string().uuid(), code: z.string().regex(/^\d{6}$/), enrolling: z.boolean() }).parse(d))
  .handler(async ({ data, context }) => {
    const c = context as Ctx;
    const l = await lock(c.userId);
    if (l) return lockedMsg(l);
    const url = process.env["SUPABASE_URL"]; const key = process.env["SUPABASE_PUBLISHABLE_KEY"];
    const auth = getRequest().headers.get("authorization");
    if (!url || !key || !auth) throw new Error("Verification unavailable");
    const h = { apikey: key, Authorization: auth, "Content-Type": "application/json" };
    const ch = await fetch(`${url}/auth/v1/factors/${data.factorId}/challenge`, { method: "POST", headers: h, body: "{}" });
    const chJson = (await ch.json().catch(() => ({}))) as { id?: string };
    if (!ch.ok || !chJson.id) { await log(c.userId, "verify", false, "challenge_failed"); return { ok: false as const, error: "Could not start verification. Please try again.", lockedUntil: null }; }
    const v = await fetch(`${url}/auth/v1/factors/${data.factorId}/verify`, { method: "POST", headers: h, body: JSON.stringify({ challenge_id: chJson.id, code: data.code }) });
    const vJson = (await v.json().catch(() => ({}))) as { access_token?: string; refresh_token?: string };
    if (!v.ok || !vJson.access_token || !vJson.refresh_token) {
      await log(c.userId, "verify", false, data.enrolling ? "enrollment" : "login");
      const after = await lock(c.userId);
      return after ? lockedMsg(after) : { ok: false as const, error: "That code is incorrect or expired. Check your authenticator and try again.", lockedUntil: null };
    }
    await log(c.userId, data.enrolling ? "enrolled" : "verify", true);
    return { ok: true as const, access_token: vJson.access_token, refresh_token: vJson.refresh_token };
  });

/** Issues fresh single-use recovery codes; previous codes stop working. Requires a verified session. */
export const generateRecoveryCodes = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const c = context as Ctx;
    if (c.claims["aal"] !== "aal2") throw new Error("Verify your authenticator first");
    const db = await admin();
    const codes = Array.from({ length: RECOVERY_CODE_COUNT }, () => makeRecoveryCode(crypto.getRandomValues(new Uint8Array(10))));
    const rows = await Promise.all(codes.map(async (code) => ({ user_id: c.userId, code_hash: await sha(`${c.userId}:${normaliseRecoveryCode(code)}`) })));
    const del = await db.from("mfa_recovery_codes").delete().eq("user_id", c.userId);
    if (del.error) throw new Error("Could not issue recovery codes");
    const ins = await db.from("mfa_recovery_codes").insert(rows);
    if (ins.error) throw new Error("Could not issue recovery codes");
    await log(c.userId, "recovery_codes_issued", true, String(codes.length));
    return { codes };
  });

async function removeFactors(userId: string) {
  const db = await admin();
  const { data, error } = await db.auth.admin.mfa.listFactors({ userId });
  if (error) throw new Error("Could not reset authenticator");
  for (const f of data.factors) {
    const r = await db.auth.admin.mfa.deleteFactor({ userId, id: f.id });
    if (r.error) throw new Error("Could not reset authenticator");
  }
  await db.from("mfa_recovery_codes").update({ used_at: new Date().toISOString() }).eq("user_id", userId).is("used_at", null);
}

/** Lost device: a valid single-use recovery code removes the old authenticator so a new one can be set up. */
export const redeemRecoveryCode = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ code: z.string().min(8).max(20) }).parse(d))
  .handler(async ({ data, context }) => {
    const c = context as Ctx;
    const l = await lock(c.userId);
    if (l) return lockedMsg(l);
    const db = await admin();
    const hash = await sha(`${c.userId}:${normaliseRecoveryCode(data.code)}`);
    const { data: row } = await db.from("mfa_recovery_codes").select("id").eq("user_id", c.userId).eq("code_hash", hash).is("used_at", null).maybeSingle();
    if (!row) {
      await log(c.userId, "recovery", false);
      const after = await lock(c.userId);
      return after ? lockedMsg(after) : { ok: false as const, error: "That recovery code is not valid or was already used.", lockedUntil: null };
    }
    const used = await db.from("mfa_recovery_codes").update({ used_at: new Date().toISOString() }).eq("id", row.id).is("used_at", null).select("id");
    if (!used.data?.length) return { ok: false as const, error: "That recovery code was already used.", lockedUntil: null };
    await removeFactors(c.userId);
    await log(c.userId, "recovery", true, "authenticator_removed");
    return { ok: true as const };
  });

/** Platform staff reset for users who lost both device and codes. Audited, reason required. */
export const staffResetMfa = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ email: z.string().email().max(255), reason: z.string().trim().min(10).max(500) }).parse(d))
  .handler(async ({ data, context }) => {
    const c = context as Ctx & { supabase: typeof context.supabase };
    const { data: staff } = await c.supabase.rpc("is_platform_staff", { _uid: c.userId });
    if (!staff) throw new Error("Forbidden: Skapare staff only");
    await assertMfaPolicy(c.supabase);
    const db = await admin();
    const email = data.email.toLowerCase();
    let target: string | null = null;
    for (let page = 1; page <= 20 && !target; page++) {
      const { data: list, error } = await db.auth.admin.listUsers({ page, perPage: 1000 });
      if (error) throw new Error("Could not look up the account");
      target = list.users.find((u) => u.email?.toLowerCase() === email)?.id ?? null;
      if (list.users.length < 1000) break;
    }
    if (!target) throw new Error("No account uses that email");
    if (target === c.userId) throw new Error("Use your own recovery codes; another administrator must reset your account");
    await removeFactors(target);
    await db.auth.admin.signOut(target).catch(() => undefined);
    await log(target, "staff_reset", true, `by ${c.userId}`);
    await db.from("platform_audit").insert({ company_name: "Platform", action: "mfa_reset", actor_id: c.userId, reason: data.reason, status: "completed", detail: { email } });
    return { ok: true };
  });
