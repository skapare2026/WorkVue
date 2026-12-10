import { assertMfaPolicy } from "@/lib/mfa-policy";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { DEMO_ROLES, EMPLOYEE_COUNTS, INDUSTRIES, isOfficialEmail } from "./demo-roles";

const demoRole = z.enum(["hr_admin", "employee"]);
type DemoRole = z.infer<typeof demoRole>;
export type DemoContext = { session_id: string; workspace_id: string; workspace_name: string; workspace_code: string; role: DemoRole; employee_id: string | null; modules: string[]; expires_at: string; private: boolean };
type Admin = Awaited<ReturnType<typeof admin>>;
type SessionRow = { id: string; workspace_id: string; hr_user_id: string; employee_user_id: string; expires_at: string; private_token_hash: string | null };

const lead = z.object({
  fullName: z.string().trim().min(2).max(100),
  companyName: z.string().trim().min(2).max(150),
  email: z.string().trim().email().max(255).refine(isOfficialEmail, "Please use your official company email"),
  phone: z.string().trim().regex(/^[+0-9 ()-]{7,20}$/, "Enter a valid phone number"),
  industry: z.enum(INDUSTRIES as [string, ...string[]]),
  employeeCount: z.enum(EMPLOYEE_COUNTS as [string, ...string[]]),
  message: z.string().trim().max(2000).optional(),
});

async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

async function insertLead(d: z.infer<typeof lead>, kind: "demo" | "sales" | "book_demo", role: string | null) {
  const sb = await admin();
  const { error } = await sb.from("demo_leads").insert({
    kind, full_name: d.fullName, company_name: d.companyName, email: d.email.toLowerCase(), phone: d.phone,
    industry: d.industry, employee_count: d.employeeCount, demo_role: role, message: d.message ?? null,
  });
  if (error) { console.error(error); throw new Error("Could not save your details. Please try again."); }
  return sb;
}

async function sha256Text(value: string) {
  const bytes = new TextEncoder().encode(value);
  const hash = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function cleanupExpiredDemo(db: Admin) {
  const cutoff = new Date(Date.now() - 24 * 3_600_000).toISOString();
  const { data: expired } = await db.from("demo_sessions").select("hr_user_id,employee_user_id").lt("expires_at", cutoff);
  for (const session of expired ?? []) {
    await db.auth.admin.deleteUser(session.hr_user_id).catch(() => null);
    await db.auth.admin.deleteUser(session.employee_user_id).catch(() => null);
  }
  await db.rpc("cleanup_demo_workspaces");
}

/** Creates two private, passwordless persona accounts and an isolated copy of the fictional demo. */
async function provisionDemo(db: Admin, options?: { name?: string; prospect?: string; hours?: number; modules?: string[] }) {
  // Expired-account cleanup runs only from the staff-verified overview, never from public entry points.
  const { data: template, error: templateError } = await db.from("demo_workspaces").select("enabled,modules").eq("is_template", true).single();
  if (templateError || !template.enabled) throw new Error("The public demo is temporarily unavailable.");
  const suffix = crypto.randomUUID().replace(/-/g, "").slice(0, 12);
  const hours = options?.hours ?? 4;
  const expires = new Date(Date.now() + hours * 3_600_000).toISOString();
  const { data: workspace, error } = await db.from("demo_workspaces").insert({
    name: options?.name ?? "WORKVUE Demo Company",
    code: `WVD-${suffix.toUpperCase()}`,
    prospect_name: options?.prospect ?? null,
    modules: options?.modules ?? template.modules,
    expires_at: expires,
  }).select("id").single();
  if (error || !workspace) throw new Error("Could not create your private demo. Please try again.");
  const { error: seedError } = await db.rpc("seed_demo_workspace", { _ws: workspace.id });
  if (seedError) { console.error(seedError); throw new Error("Could not prepare the sample records."); }
  const hrEmail = `demo.hr+${suffix}@workvue-demo.example`;
  const employeeEmail = `demo.employee+${suffix}@workvue-demo.example`;
  const [hr, employee] = await Promise.all([
    db.auth.admin.createUser({ email: hrEmail, email_confirm: true, user_metadata: { demo: "workvue" } }),
    db.auth.admin.createUser({ email: employeeEmail, email_confirm: true, user_metadata: { demo: "workvue" } }),
  ]);
  if (hr.error || !hr.data.user || employee.error || !employee.data.user) {
    console.error(hr.error ?? employee.error);
    throw new Error("Could not create the demo sign-in. Please try again.");
  }
  const { data: session, error: sessionError } = await db.from("demo_sessions").insert({
    workspace_id: workspace.id, hr_user_id: hr.data.user.id, employee_user_id: employee.data.user.id, expires_at: expires,
  }).select("id,workspace_id,hr_user_id,employee_user_id,expires_at,private_token_hash").single();
  if (sessionError || !session) throw new Error("Could not start your private demo session.");
  return { session: session as SessionRow, hrEmail, employeeEmail };
}

async function issueDemoLink(db: Admin, session: SessionRow, role: DemoRole, emails?: { hrEmail: string; employeeEmail: string }) {
  const userId = role === "hr_admin" ? session.hr_user_id : session.employee_user_id;
  let email = emails ? (role === "hr_admin" ? emails.hrEmail : emails.employeeEmail) : undefined;
  if (!email) {
    const { data, error } = await db.auth.admin.getUserById(userId);
    if (error || !data.user.email) throw new Error("Demo account unavailable.");
    email = data.user.email;
  }
  const { data: link, error } = await db.auth.admin.generateLink({ type: "magiclink", email });
  if (error || !link.properties.hashed_token) { console.error(error); throw new Error("Demo sign-in is unavailable right now."); }
  return { tokenHash: link.properties.hashed_token, workspaceId: session.workspace_id, expiresAt: session.expires_at, role };
}

export const submitEnquiry = createServerFn({ method: "POST" })
  .inputValidator((i: unknown) => lead.extend({ kind: z.enum(["sales", "book_demo"]) }).parse(i))
  .handler(async ({ data }) => { await insertLead(data, data.kind, null); return { ok: true }; });

/** Legacy guided demo entry: save the enquiry, then use the same isolated one-click mechanism. */
export const startDemo = createServerFn({ method: "POST" })
  .inputValidator((i: unknown) => lead.extend({ role: z.enum(DEMO_ROLES.map((r) => r.key) as [string, ...string[]]) }).parse(i))
  .handler(async ({ data }) => {
    const role = demoRole.parse(data.role);
    const sb = await insertLead(data, "demo", role);
    const provisioned = await provisionDemo(sb);
    return issueDemoLink(sb, provisioned.session, role, provisioned);
  });

/** Public one-click entry. No credentials, lead details or permanent passwords are exposed. */
export const startOneClickDemo = createServerFn({ method: "POST" })
  .inputValidator((i: unknown) => z.object({ role: demoRole }).parse(i))
  .handler(async ({ data }) => {
    const sb = await admin();
    const provisioned = await provisionDemo(sb);
    return issueDemoLink(sb, provisioned.session, data.role, provisioned);
  });

export const startPrivateDemo = createServerFn({ method: "POST" })
  .inputValidator((i: unknown) => z.object({ token: z.string().min(32).max(200), role: demoRole }).parse(i))
  .handler(async ({ data }) => {
    const sb = await admin();
    const tokenHash = await sha256Text(data.token);
    const { data: session, error } = await sb.from("demo_sessions").select("id,workspace_id,hr_user_id,employee_user_id,expires_at,private_token_hash")
      .eq("private_token_hash", tokenHash).is("ended_at", null).gt("expires_at", new Date().toISOString()).single();
    if (error || !session) throw new Error("This private demo link is invalid or expired.");
    return issueDemoLink(sb, session as SessionRow, data.role);
  });

export const getDemoSession = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase.rpc("demo_context");
    if (error) throw new Error("Could not verify the demo session");
    return data as DemoContext | null;
  });

export const switchDemoRole = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ role: demoRole }).parse(i))
  .handler(async ({ data, context }) => {
    const current = await context.supabase.rpc("demo_context");
    if (!current.data) throw new Error("Demo session expired");
    const ctx = current.data as { workspace_id: string; role: DemoRole };
    const { data: session, error } = await context.supabase.from("demo_sessions").select("id,workspace_id,hr_user_id,employee_user_id,expires_at,private_token_hash").eq("workspace_id", ctx.workspace_id).single();
    if (error || !session) throw new Error("Demo session unavailable");
    // Only the visitor's own persona accounts for this live session may switch between HR and Employee.
    const s = session as SessionRow;
    if (context.userId !== s.hr_user_id && context.userId !== s.employee_user_id) throw new Error("Not allowed");
    if (new Date(s.expires_at).getTime() <= Date.now()) throw new Error("Demo session expired");
    const sb = await admin();
    await sb.from("demo_activity").insert({ workspace_id: ctx.workspace_id, actor_id: context.userId, actor_role: ctx.role, action: "switch_role", entity: "session", detail: { to: data.role } });
    return issueDemoLink(sb, session as SessionRow, data.role);
  });

export const endDemo = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const current = await context.supabase.rpc("demo_context");
    if (!current.data) return { ok: true };
    const ctx = current.data as { session_id: string };
    const sb = await admin();
    const { error } = await sb.from("demo_sessions").update({ ended_at: new Date().toISOString() }).eq("id", ctx.session_id);
    if (error) throw new Error("Could not end the demo session");
    return { ok: true };
  });

export const getDemoData = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: session, error: sessionError } = await context.supabase.rpc("demo_context");
    if (sessionError || !session) throw new Error("Your demo session has expired. Start a new demo from the login page.");
    const db = context.supabase;
    const [employees, attendance, leaves, claims, claimEvents, cashbook, cashPeriods, payroll, routes, regularizations, advances, holidays, announcements, documents, activity] = await Promise.all([
      db.from("demo_employees").select("*").order("id"),
      db.from("demo_attendance").select("*").order("work_date", { ascending: false }),
      db.from("demo_leave_requests").select("*").order("created_at", { ascending: false }),
      db.from("demo_claims").select("*").order("created_at", { ascending: false }),
      db.from("demo_claim_events").select("*").order("created_at"),
      db.from("demo_cashbook_entries").select("*").order("entry_date"),
      db.from("demo_cashbook_periods").select("*").order("month", { ascending: false }),
      db.from("demo_payroll").select("*").order("month", { ascending: false }),
      db.from("demo_route_points").select("*").order("captured_at"),
      db.from("demo_regularization_requests").select("*").order("created_at", { ascending: false }),
      db.from("demo_advance_requests").select("*").order("created_at", { ascending: false }),
      db.from("demo_holidays").select("*").order("holiday_date"),
      db.from("demo_announcements").select("*").order("published_at", { ascending: false }),
      db.from("demo_documents").select("*").order("title"),
      db.from("demo_activity").select("*").order("created_at", { ascending: false }).limit(100),
    ]);
    const failure = [employees, attendance, leaves, claims, claimEvents, cashbook, cashPeriods, payroll, routes, regularizations, advances, holidays, announcements, documents, activity].find((r) => r.error);
    if (failure?.error) { console.error(failure.error); throw new Error("Could not load your demo workspace"); }
    return {
      session: session as DemoContext,
      employees: employees.data ?? [], attendance: attendance.data ?? [], leaves: leaves.data ?? [], claims: claims.data ?? [],
      claimEvents: claimEvents.data ?? [], cashbook: cashbook.data ?? [], cashPeriods: cashPeriods.data ?? [], payroll: payroll.data ?? [],
      routes: routes.data ?? [], regularizations: regularizations.data ?? [], advances: advances.data ?? [], holidays: holidays.data ?? [],
      announcements: announcements.data ?? [], documents: documents.data ?? [], activity: activity.data ?? [],
    };
  });

const actionSchema = z.object({
  action: z.enum(["check_in","check_out","apply_leave","review_leave","submit_claim","review_claim","request_advance","review_advance","cash_entry","reconcile_cashbook","add_employee","toggle_employee","process_payroll","correct_attendance","request_regularization","review_regularization","contact_hr"]),
  id: z.string().uuid().optional(), employee_id: z.string().max(20).optional(), status: z.string().max(30).optional(),
  leave_type: z.string().max(20).optional(), from_date: z.string().max(10).optional(), to_date: z.string().max(10).optional(),
  reason: z.string().max(500).optional(), title: z.string().max(150).optional(), category: z.string().max(60).optional(),
  expense_date: z.string().max(10).optional(), amount: z.union([z.string(), z.number()]).optional(), description: z.string().max(1000).optional(),
  comment: z.string().max(500).optional(), mode: z.enum(["cash_book","bank"]).optional(), month: z.string().max(7).optional(),
  kind: z.string().max(30).optional(), note: z.string().max(300).optional(), name: z.string().max(100).optional(),
  designation: z.string().max(100).optional(), department: z.string().max(60).optional(), classification: z.string().max(30).optional(),
  salary: z.union([z.string(), z.number()]).optional(), work_date: z.string().max(10).optional(), message: z.string().max(500).optional(),
});
export type DemoActionInput = z.infer<typeof actionSchema>;

export const runDemoAction = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => actionSchema.parse(i))
  .handler(async ({ data, context }) => {
    const { data: result, error } = await context.supabase.rpc("demo_perform_action", { _payload: data });
    if (error) throw new Error(error.message);
    return result;
  });

async function assertStaff(ctx: { supabase: any; userId: string; claims: Record<string, unknown> }) {
  const { data } = await ctx.supabase.rpc("is_platform_staff", { _uid: ctx.userId });
  if (!data) throw new Error("Forbidden: Skapare staff only");
  await assertMfaPolicy(ctx.supabase);
  return admin();
}

export const demoAdminOverview = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const db = await assertStaff(context);
    await cleanupExpiredDemo(db);
    const [workspaces, sessions, activity] = await Promise.all([
      db.from("demo_workspaces").select("*").order("created_at", { ascending: false }).limit(100),
      db.from("demo_sessions").select("id,workspace_id,created_at,expires_at,ended_at,last_activity_at,private_token_hash").order("created_at", { ascending: false }).limit(100),
      db.from("demo_activity").select("id,workspace_id,actor_role,action,entity,created_at").order("created_at", { ascending: false }).limit(200),
    ]);
    return { workspaces: workspaces.data ?? [], sessions: sessions.data ?? [], activity: activity.data ?? [] };
  });

export const setDemoAccess = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ workspaceId: z.string().uuid(), enabled: z.boolean() }).parse(i))
  .handler(async ({ data, context }) => {
    const db = await assertStaff(context);
    const { error } = await db.from("demo_workspaces").update({ enabled: data.enabled }).eq("id", data.workspaceId);
    if (error) throw new Error("Could not update demo access");
    return { ok: true };
  });

export const updateDemoModules = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ workspaceId: z.string().uuid(), modules: z.array(z.string().max(30)).max(20) }).parse(i))
  .handler(async ({ data, context }) => {
    const db = await assertStaff(context);
    const { error } = await db.from("demo_workspaces").update({ modules: data.modules }).eq("id", data.workspaceId);
    if (error) throw new Error("Could not update demo modules");
    return { ok: true };
  });

export const resetDemoWorkspace = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ workspaceId: z.string().uuid() }).parse(i))
  .handler(async ({ data, context }) => {
    await assertStaff(context);
    const { error } = await context.supabase.rpc("reset_demo_workspace", { _ws: data.workspaceId });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const createProspectDemo = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ prospect: z.string().trim().min(2).max(120), hours: z.number().int().min(1).max(72), modules: z.array(z.string().max(30)).min(1).max(20) }).parse(i))
  .handler(async ({ data, context }) => {
    const db = await assertStaff(context);
    const provisioned = await provisionDemo(db, { name: `${data.prospect} — WORKVUE Private Demo`, prospect: data.prospect, hours: data.hours, modules: data.modules });
    const token = `${crypto.randomUUID()}${crypto.randomUUID()}`.replace(/-/g, "");
    const tokenHash = await sha256Text(token);
    const { error } = await db.from("demo_sessions").update({ private_token_hash: tokenHash }).eq("id", provisioned.session.id);
    if (error) throw new Error("Could not create the private link");
    return { token, workspaceId: provisioned.session.workspace_id, expiresAt: provisioned.session.expires_at };
  });
