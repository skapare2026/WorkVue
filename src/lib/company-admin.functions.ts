import { assertMfaPolicy } from "@/lib/mfa-policy";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { exportApprovalCutoff } from "@/lib/compliance";
import { DEFAULT_RECOVERY_DAYS, canRestore, deletionBlockers, recoveryUntil, restoreStatus } from "@/lib/company-lifecycle";

/* Company lifecycle actions for platform staff. Every handler re-checks staff membership server-side. */
async function staffDb(ctx: { supabase: any; userId: string; claims: Record<string, unknown> }) {
  const { data } = await ctx.supabase.rpc("is_platform_staff", { _uid: ctx.userId });
  if (!data) throw new Error("Forbidden: Skapare staff only");
  await assertMfaPolicy(ctx.supabase);
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin as any;
}
async function loadCompany(db: any, id: string) {
  const { data } = await db.from("companies").select("*").eq("id", id).maybeSingle();
  if (!data) throw new Error("Company not found");
  return data;
}
async function audit(db: any, actor: string, co: { id: string; name: string; company_code: string }, action: string, reason: string, status: string, detail: object = {}) {
  await db.from("platform_audit").insert({ company_id: co.id, company_name: co.name, company_code: co.company_code, action, actor_id: actor, reason: reason.slice(0, 500), status, detail });
}

const COUNT_TABLES = ["employees", "user_roles", "attendance_records", "leave_requests", "regularization_requests", "lop_proposals", "claims", "cashbook_entries", "location_points", "tracking_sessions", "gps_devices", "geofences", "company_invitations", "company_domains", "billing_invoices", "support_tickets"] as const;
const EXPORT_TABLES = ["employees", "user_roles", "attendance_records", "regularization_requests", "lop_proposals", "leave_requests", "leave_policies", "shift_policies", "claims", "claim_events", "claim_files", "cashbook_entries", "cashbook_periods", "location_points", "tracking_sessions", "gps_devices", "gps_settings", "geofences", "company_settings", "company_modules", "company_subscriptions", "company_invitations", "company_domains", "billing_invoices", "support_tickets", "audit_log"] as const;

export const companyDetails = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ companyId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const db = await staffDb(context);
    const co = await loadCompany(db, data.companyId);
    const counts: Record<string, number> = {};
    await Promise.all(COUNT_TABLES.map(async (t) => { const { count } = await db.from(t).select("*", { count: "exact", head: true }).eq("company_id", co.id); counts[t] = count ?? 0; }));
    const [{ data: sub }, { count: unpaid }] = await Promise.all([
      db.from("company_subscriptions").select("plan,status,billing_cycle,renewal_date,trial_ends_on").eq("company_id", co.id).maybeSingle(),
      db.from("billing_invoices").select("id", { count: "exact", head: true }).eq("company_id", co.id).in("status", ["due", "overdue"]),
    ]);
    return { company: co as Record<string, string | boolean | null>, counts, subscription: sub as Record<string, string | null> | null, unpaidInvoices: unpaid ?? 0 };
  });

export const updateCompany = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ companyId: z.string().uuid(), name: z.string().trim().min(2).max(150), contact_email: z.string().trim().email().max(255).or(z.literal("")),
    address: z.string().trim().max(500), gstin: z.string().trim().max(20), industry: z.string().trim().max(80) }).parse(d))
  .handler(async ({ data, context }) => {
    const db = await staffDb(context); const co = await loadCompany(db, data.companyId);
    const { companyId, ...f } = data;
    const { error } = await db.from("companies").update({ name: f.name, contact_email: f.contact_email || null, address: f.address || null, gstin: f.gstin || null, industry: f.industry || null }).eq("id", companyId);
    await audit(db, context.userId, co, "edit_company", "", error ? "failed" : "success", f);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const lifecycleAction = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ companyId: z.string().uuid(), action: z.enum(["activate", "suspend", "archive", "restore", "reset_demo"]),
    reason: z.string().trim().max(500).default(""), recoveryDays: z.number().int().min(1).max(365).default(DEFAULT_RECOVERY_DAYS) }).parse(d))
  .handler(async ({ data, context }) => {
    const db = await staffDb(context); const co = await loadCompany(db, data.companyId);
    let error: { message: string } | null = null;
    if (data.action === "reset_demo") {
      ({ error } = await db.rpc("platform_reset_demo_company", { _company: co.id }));
    } else if (co.is_demo) {
      throw new Error("Demo companies keep their status; use Reset Demo Data.");
    } else if (data.action === "activate" || data.action === "suspend") {
      if (co.status === "archived") throw new Error("Restore the company first.");
      ({ error } = await db.from("companies").update({ status: data.action === "activate" ? "active" : "suspended" }).eq("id", co.id));
    } else if (data.action === "archive") {
      if (co.status === "archived") throw new Error("Already archived.");
      if (!data.reason) throw new Error("Give a reason for archiving.");
      ({ error } = await db.from("companies").update({ status: "archived", archive_previous_status: co.status, archived_at: new Date().toISOString(), archived_by: context.userId, archive_reason: data.reason, recovery_until: recoveryUntil(new Date(), data.recoveryDays).toISOString() }).eq("id", co.id));
    } else {
      if (!canRestore(co.status, co.recovery_until)) throw new Error("The recovery period has ended or the company is not archived.");
      ({ error } = await db.from("companies").update({ status: restoreStatus(co.archive_previous_status), archived_at: null, archived_by: null, archive_reason: null, recovery_until: null, archive_previous_status: null }).eq("id", co.id));
    }
    await audit(db, context.userId, co, data.action, data.reason, error ? "failed" : "success", data.action === "archive" ? { recovery_days: data.recoveryDays } : {});
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const exportCompanyData = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ companyId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const db = await staffDb(context); const co = await loadCompany(db, data.companyId);
    const { data: approval } = await db.from("privacy_requests").select("id,export_authorized_at,export_authorized_by").eq("company_id",co.id).eq("kind","export").not("export_authorized_at","is",null).gte("export_authorized_at",exportApprovalCutoff(Date.now())).order("export_authorized_at",{ascending:false}).limit(1).maybeSingle();
    if (!approval) throw new Error("Company HR must authorize a data export in Policy & Privacy first. Authorization lasts 24 hours.");
    const out: Record<string, unknown> = { company: co, exported_at: new Date().toISOString(), authorization: approval.id };
    for (const t of EXPORT_TABLES) { const { data: rows } = await db.from(t).select("*").eq("company_id", co.id).limit(50000); out[t] = rows ?? []; }
    await audit(db, context.userId, co, "export_data", "", "success");
    return JSON.stringify(out);
  });

export const deleteCompany = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ companyId: z.string().uuid(), typedName: z.string().max(200), password: z.string().min(1).max(200), reason: z.string().trim().min(3).max(500) }).parse(d))
  .handler(async ({ data, context }) => {
    const db = await staffDb(context); const co = await loadCompany(db, data.companyId);
    // Re-authenticate the administrator with their password on a throwaway client.
    const { data: me } = await db.auth.admin.getUserById(context.userId);
    const email = me?.user?.email;
    const { createClient } = await import("@supabase/supabase-js");
    const anon = createClient(process.env["SUPABASE_URL"]!, process.env["SUPABASE_PUBLISHABLE_KEY"]!, { auth: { persistSession: false, autoRefreshToken: false } });
    const re = email ? await anon.auth.signInWithPassword({ email, password: data.password }) : { error: { message: "no email" } };
    if (re.error) { await audit(db, context.userId, co, "delete_company", data.reason, "denied", { why: "re-authentication failed" }); throw new Error("Password incorrect — deletion cancelled."); }
    await anon.auth.signOut();
    const [{ data: sub }, { count: unpaid }] = await Promise.all([
      db.from("company_subscriptions").select("status").eq("company_id", co.id).maybeSingle(),
      db.from("billing_invoices").select("id", { count: "exact", head: true }).eq("company_id", co.id).in("status", ["due", "overdue"]),
    ]);
    const blockers = deletionBlockers({ isDemo: co.is_demo, subscriptionStatus: sub?.status ?? null, unpaidInvoices: unpaid ?? 0, companyName: co.name, typedName: data.typedName });
    if (blockers.length) { await audit(db, context.userId, co, "delete_company", data.reason, "denied", { blockers }); throw new Error(blockers.join(" ")); }
    const { data: retention } = await db.from("customer_retention_settings").select("legal_hold").eq("company_id", co.id).maybeSingle();
    if (retention?.legal_hold) { await audit(db, context.userId, co, "delete_company", data.reason, "denied", { why: "legal hold" }); throw new Error("Company is under a configured legal hold — deletion cancelled."); }
    // Uploaded files live under the company's own folder in each bucket.
    let files = 0;
    for (const bucket of ["claim-bills", "company-logos"]) {
      const stack = [co.id as string];
      while (stack.length) {
        const dir = stack.pop()!;
        const { data: items } = await db.storage.from(bucket).list(dir, { limit: 1000 });
        const paths: string[] = [];
        for (const it of items ?? []) { if (it.id) paths.push(`${dir}/${it.name}`); else stack.push(`${dir}/${it.name}`); }
        if (paths.length) { await db.storage.from(bucket).remove(paths); files += paths.length; }
      }
    }
    const { data: removed, error } = await db.rpc("platform_delete_company", { _company: co.id });
    await audit(db, context.userId, co, "delete_company", data.reason, error ? "failed" : "success", { removed, files });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const platformAuditLog = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const db = await staffDb(context);
    const { data } = await db.from("platform_audit").select("*").order("created_at", { ascending: false }).limit(200);
    return (data ?? []) as { id: string; company_name: string; company_code: string | null; action: string; actor_id: string; reason: string; status: string; created_at: string }[];
  });

/* Audited, read-only support view of a customer workspace. Returns aggregate counts and settings only —
   never employee personal, salary or location records — and never signs in as the customer. */
export const supportWorkspaceAccess = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ companyId: z.string().uuid(), mode: z.enum(["enter", "exit"]), reason: z.string().trim().max(500).default("") }).parse(d))
  .handler(async ({ data, context }) => {
    const db = await staffDb(context);
    const co = await loadCompany(db, data.companyId);
    if (data.mode === "exit") { await audit(db, context.userId, co, "workspace_exit", "", "success"); return { ok: true as const, view: null }; }
    if (data.reason.length < 5) { await audit(db, context.userId, co, "workspace_access", data.reason, "refused", { why: "reason required" }); throw new Error("Give a support reason (at least 5 characters)."); }
    const counts: Record<string, number> = {};
    await Promise.all(COUNT_TABLES.map(async (t) => { const { count } = await db.from(t).select("*", { count: "exact", head: true }).eq("company_id", co.id); counts[t] = count ?? 0; }));
    const [{ data: sub }, { data: domains }] = await Promise.all([
      db.from("company_subscriptions").select("plan,status,billing_cycle,renewal_date,trial_ends_on,employee_limit").eq("company_id", co.id).maybeSingle(),
      db.from("company_domains").select("hostname,status").eq("company_id", co.id),
    ]);
    await audit(db, context.userId, co, "workspace_access", data.reason, "success", { scope: "read-only aggregate support view" });
    return { ok: true as const, view: {
      company: { id: co.id as string, name: co.name as string, code: co.company_code as string, status: co.status as string, is_demo: !!co.is_demo, logo_url: (co.logo_url as string | null) ?? null, created_at: co.created_at as string },
      counts, subscription: sub as Record<string, string | number | null> | null, domains: (domains ?? []) as { hostname: string; status: string }[],
    } };
  });
