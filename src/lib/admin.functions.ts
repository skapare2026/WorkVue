import { assertMfaPolicy } from "@/lib/mfa-policy";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { workspaceSubdomain } from "@/lib/tenant-host";

/** Every Super Admin function verifies platform-staff membership through the caller's own session first. */
async function assertStaff(ctx: { supabase: any; userId: string; claims: Record<string, unknown> }) {
  const { data } = await ctx.supabase.rpc("is_platform_staff", { _uid: ctx.userId });
  if (!data) throw new Error("Forbidden: Skapare staff only");
  await assertMfaPolicy(ctx.supabase);
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

export const adminOverview = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const db = await assertStaff(context);
    const [co, subs, plans, emps, leads, tickets, invoices, invites, regs, addons, quotations] = await Promise.all([
      db.from("companies").select("id,name,company_code,status,is_demo,contact_email,logo_url,onboarding_status,created_at,recovery_until,archive_reason").order("created_at"),
      db.from("company_subscriptions").select("*"),
      db.from("subscription_plans").select("*").order("sort"),
      db.from("employees").select("company_id,status"),
      db.from("demo_leads").select("*").order("created_at", { ascending: false }).limit(500),
      db.from("support_tickets").select("*").order("created_at", { ascending: false }).limit(100),
      db.from("billing_invoices").select("*").order("created_at", { ascending: false }).limit(500),
      db.from("company_invitations").select("id,company_id,email,role,employee_id,expires_at,accepted_at,revoked_at,created_at").order("created_at", { ascending: false }).limit(200),
      db.from("company_registrations").select("*").order("created_at", { ascending: false }).limit(500),
      db.from("premium_addons").select("*").order("sort"),
      db.from("customer_quotations").select("*").order("created_at", { ascending: false }).limit(500),
    ]);
    const [domains, staffRows] = await Promise.all([
      db.from("company_domains").select("company_id,subdomain,hostname,status,is_primary"),
      db.from("platform_staff").select("user_id,created_at"),
    ]);
    const staff = await Promise.all((staffRows.data ?? []).map(async (r: { user_id: string; created_at: string }) => {
      const { data: u } = await db.auth.admin.getUserById(r.user_id);
      return { user_id: r.user_id, created_at: r.created_at, email: (u?.user?.email as string | undefined) ?? "", last_sign_in_at: (u?.user?.last_sign_in_at as string | undefined) ?? null, mfa: ((u?.user?.factors as unknown[] | undefined) ?? []).length > 0 };
    }));
    const active: Record<string, number> = {};
    for (const e of emps.data ?? []) if (e.status === "Active") active[e.company_id] = (active[e.company_id] ?? 0) + 1;
    return { companies: co.data ?? [], subs: subs.data ?? [], plans: plans.data ?? [], activeEmployees: active, leads: leads.data ?? [], tickets: tickets.data ?? [], invoices: invoices.data ?? [], invites: invites.data ?? [], registrations: regs.data ?? [], addons: addons.data ?? [], domains: (domains.data ?? []) as { company_id: string; subdomain: string; hostname: string; status: string; is_primary: boolean }[], staff, loadedAt: new Date().toISOString(), quotations: quotations.data ?? [] };
  });

const optionalSubdomain = z.string().trim().toLowerCase().regex(/^[a-z0-9]([a-z0-9-]{0,40}[a-z0-9])?$/, "Subdomain: up to 42 lowercase letters, digits or dashes").optional();
const onboard = z.object({
  name: z.string().trim().min(2).max(150),
  code: z.string().trim().toUpperCase().regex(/^[A-Z0-9-]{3,20}$/, "Code: 3–20 letters, digits or dashes"),
  contactEmail: z.string().trim().email().max(255),
  plan: z.string().min(1).max(40),
  cycle: z.enum(["monthly", "quarterly", "annual"]),
  status: z.enum(["trial", "active"]),
  trialDays: z.number().int().min(1).max(90),
  hrEmail: z.string().trim().email().max(255),
  subdomain: optionalSubdomain,
});

export const onboardCompany = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => onboard.parse(d))
  .handler(async ({ data, context }) => createCompany(await assertStaff(context), context.userId, data));

type OnboardInput = z.infer<typeof onboard> & { address?: string | null; gstin?: string | null; industry?: string | null };
type WorkspaceInfo = { hostname: string; subdomain: string; status: string };
async function createCompany(db: any, userId: string, data: OnboardInput) {
    // Registration form sends slugs (e.g. "field_pro"); stored codes may be "Field Pro" — compare normalised.
    const norm = (v: string) => v.toLowerCase().replace(/[^a-z0-9]/g, "");
    const { data: plans } = await db.from("subscription_plans").select("*");
    const plan = (plans ?? []).find((p: { code: string }) => norm(p.code) === norm(data.plan));
    if (!plan) throw new Error("Unknown plan");
    const { data: co, error } = await db.from("companies").insert({ name: data.name, company_code: data.code, contact_email: data.contactEmail, address: data.address ?? null, gstin: data.gstin ?? null, industry: data.industry ?? null, status: data.status === "trial" ? "trial" : "active", is_demo: false, onboarding_status: "invited" }).select("id").single();
    if (error) throw new Error(error.message.includes("duplicate") ? "Company code already in use" : error.message);
    const { data: workspace, error: workspaceError } = await db.rpc("provision_company_workspace", { _company: co.id, _subdomain: data.subdomain || workspaceSubdomain(data.code), _actor: userId });
    if (workspaceError) throw new Error(workspaceError.message);
    const today = new Date();
    const add = (d: number) => new Date(today.getTime() + d * 86400000).toISOString().slice(0, 10);
    const months = data.cycle === "annual" ? 12 : data.cycle === "quarterly" ? 3 : 1;
    const renewal = new Date(today); renewal.setMonth(renewal.getMonth() + months);
    const steps = await Promise.all([
      db.from("company_subscriptions").insert({ company_id: co.id, plan: plan.code, status: data.status, billing_cycle: data.cycle, billing_email: data.contactEmail, user_limit: plan.employee_limit, price_per_user: plan.price_per_employee, trial_ends_on: data.status === "trial" ? add(data.trialDays) : null, renewal_date: data.status === "active" ? renewal.toISOString().slice(0, 10) : null }),
      db.from("company_settings").insert({ company_id: co.id }),
      db.from("shift_policies").insert({ company_id: co.id }),
      db.from("leave_policies").insert({ company_id: co.id }),
      db.rpc("create_company_invitation", { _company: co.id, _email: data.hrEmail.toLowerCase(), _role: "hr_admin", _actor: userId }),
    ]);
    const failed = steps.find((s) => s.error);
    if (failed?.error) throw new Error(failed.error.message);
    await db.from("audit_log").insert({ company_id: co.id, actor_id: userId, action: "onboard_company", entity: "company", entity_id: co.id, detail: { plan: plan.code, status: data.status, workspace } });
    return { companyId: co.id as string, token: (steps[4].data as { token: string }).token, workspace: workspace as WorkspaceInfo };
}

/** Approve a pending registration: creates the company (Trial or Active), its workspace mapping and a single-use HR Admin invitation. */
export const reviewRegistration = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({
    id: z.string().uuid(), decision: z.enum(["approve", "reject"]), note: z.string().trim().max(500).default(""),
    code: z.string().trim().toUpperCase().regex(/^[A-Z0-9-]{3,20}$/).optional(), plan: z.string().max(40).optional(), subdomain: optionalSubdomain,
    status: z.enum(["trial", "active"]).default("trial"), cycle: z.enum(["monthly", "quarterly", "annual"]).default("monthly"), trialDays: z.number().int().min(1).max(90).default(14),
  }).parse(d))
  .handler(async ({ data, context }) => {
    const db = await assertStaff(context);
    const { data: r } = await db.from("company_registrations").select("*").eq("id", data.id).maybeSingle();
    if (!r || r.status !== "pending") throw new Error("Registration not found or already reviewed");
    let companyId: string | null = null; let token: string | null = null; let workspace: WorkspaceInfo | null = null;
    if (data.decision === "approve") {
      if (!data.code) throw new Error("Choose a company code");
      const res = await createCompany(db, context.userId, { name: r.company_name, code: data.code, contactEmail: r.email, hrEmail: r.email, plan: data.plan ?? r.preferred_plan, cycle: data.cycle, status: data.status, trialDays: data.trialDays, address: r.address, gstin: r.gstin, industry: r.industry, subdomain: data.subdomain });
      companyId = res.companyId; token = res.token; workspace = res.workspace;
    }
    const { error: reviewError } = await db.from("company_registrations").update({ status: data.decision === "approve" ? "approved" : "rejected", company_id: companyId, reviewed_by: context.userId, reviewed_at: new Date().toISOString(), review_note: data.note || null }).eq("id", data.id);
    if (reviewError) throw new Error(reviewError.message);
    return { companyId, token, workspace };
  });

export const setCompanyStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ companyId: z.string().uuid(), status: z.enum(["trial", "pending", "active", "expired", "suspended"]) }).parse(d))
  .handler(async ({ data, context }) => {
    const db = await assertStaff(context);
    const { error } = await db.from("companies").update({ status: data.status }).eq("id", data.companyId).eq("is_demo", false);
    if (error) throw new Error(error.message);
    await db.from("audit_log").insert({ company_id: data.companyId, actor_id: context.userId, action: "set_company_status", entity: "company", entity_id: data.companyId, detail: { status: data.status } });
    return { ok: true };
  });

const empRow = z.object({
  id: z.string().trim().regex(/^[A-Za-z0-9-]{2,20}$/), name: z.string().trim().min(2).max(100), email: z.string().trim().email().max(255),
  designation: z.string().trim().min(1).max(100), department: z.string().trim().min(1).max(80), joining_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  location: z.string().trim().max(80).default("Head Office"), phone: z.string().trim().max(20).default(""),
  employment_type: z.string().trim().max(30).default("Full-time"), classification: z.enum(["field_executive", "wfh", "office", "manager"]).default("office"),
  manager_id: z.string().trim().max(20).optional(),
});

export const importEmployees = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ companyId: z.string().uuid(), rows: z.array(empRow).min(1).max(1000) }).parse(d))
  .handler(async ({ data, context }) => {
    const db = await assertStaff(context);
    const rows = data.rows.map((r) => ({ ...r, manager_id: r.manager_id || null, company_id: data.companyId, status: "Active" }));
    const { error, count } = await db.from("employees").insert(rows, { count: "exact" });
    if (error) throw new Error(error.message);
    await db.from("audit_log").insert({ company_id: data.companyId, actor_id: context.userId, action: "import_employees", entity: "employee", detail: { count } });
    return { imported: count ?? rows.length };
  });

export const uploadLogo = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ companyId: z.string().uuid(), path: z.string().max(300) }).parse(d))
  .handler(async ({ data, context }) => {
    const db = await assertStaff(context);
    if (!data.path.startsWith(`${data.companyId}/`)) throw new Error("Bad path");
    await db.from("companies").update({ logo_url: data.path }).eq("id", data.companyId);
    return { ok: true };
  });
