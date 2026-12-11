import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createClient } from "@supabase/supabase-js";
import { randomUUID } from "node:crypto";
import type { Database } from "@/integrations/supabase/types";

const url = process.env["SUPABASE_URL"] ?? "";
const secret = process.env["SUPABASE_SERVICE_ROLE_KEY"] ?? "";
const key = process.env["SUPABASE_PUBLISHABLE_KEY"] ?? "";

describe.skipIf(!url || !secret || !key)("ESS invitations, access and tenant isolation", () => {
  const admin = createClient<Database>(url, secret, { auth: { persistSession: false, autoRefreshToken: false, storageKey: "ess-admin-test" } });
  const company = randomUUID(), otherCompany = randomUUID();
  const employeeId = `ESS-${randomUUID()}`, hrEmployeeId = `ESS-${randomUUID()}`, pendingEmployeeId = `ESS-${randomUUID()}`, outsiderEmployeeId = `ESS-${randomUUID()}`;
  const users: string[] = [];
  let hr!: ReturnType<typeof createClient<Database>>, employee!: ReturnType<typeof createClient<Database>>, outsider!: ReturnType<typeof createClient<Database>>, pending!: ReturnType<typeof createClient<Database>>;
  let employeeUser = "", pendingUser = "";
  function check(error: { message: string } | null) { if (error) throw new Error(error.message); }
  async function makeUser(prefix: string) {
    const email = `${prefix}-${randomUUID()}@example.com`, password = `${randomUUID()}Aa1!`;
    const created = await admin.auth.admin.createUser({ email, password, email_confirm: true }); check(created.error);
    const id = created.data.user?.id ?? ""; if (!id) throw new Error("Disposable user missing"); users.push(id);
    const client = createClient<Database>(url, key, { auth: { persistSession: false, autoRefreshToken: false, storageKey: `ess-${id}` } });
    check((await client.auth.signInWithPassword({ email, password })).error);
    return { id, email, client };
  }
  function token(value: unknown): string {
    if (!value || typeof value !== "object" || !("token" in value) || typeof value.token !== "string") throw new Error("Invitation token missing");
    return value.token;
  }

  beforeAll(async () => {
    const h = await makeUser("ess-hr"), e = await makeUser("ess-employee"), p = await makeUser("ess-pending"), o = await makeUser("ess-outsider");
    hr = h.client; employee = e.client; pending = p.client; outsider = o.client; employeeUser = e.id; pendingUser = p.id;
    check((await admin.from("companies").insert([
      { id: company, name: "Disposable ESS Alpha", company_code: `ESS-A-${company.slice(0, 6)}`, status: "active", is_demo: false },
      { id: otherCompany, name: "Disposable ESS Beta", company_code: `ESS-B-${otherCompany.slice(0, 6)}`, status: "active", is_demo: false },
    ])).error);
    check((await admin.from("company_modules").insert([company, otherCompany].flatMap((c) => ["employees", "self_service", "attendance", "leave", "claims", "cashbook", "announcements", "documents"].map((module) => ({ company_id: c, module, enabled: true }))))).error);
    check((await admin.from("user_roles").insert([{ user_id: h.id, company_id: company, role: "hr_admin" }, { user_id: o.id, company_id: otherCompany, role: "employee" }])).error);
    check((await admin.from("employees").insert([
      { id: hrEmployeeId, company_id: company, user_id: h.id, name: "Disposable HR", designation: "QA", department: "QA", joining_date: "2026-01-01", location: "QA", email: h.email, phone: "" },
      { id: employeeId, company_id: company, name: "Disposable Employee", designation: "QA", department: "QA", joining_date: "2026-01-01", location: "QA", email: e.email, phone: "" },
      { id: pendingEmployeeId, company_id: company, name: "Disposable Pending", designation: "QA", department: "QA", joining_date: "2026-01-01", location: "QA", email: p.email, phone: "" },
      { id: outsiderEmployeeId, company_id: otherCompany, user_id: o.id, name: "Disposable Outsider", designation: "QA", department: "QA", joining_date: "2026-01-01", location: "QA", email: o.email, phone: "" },
    ])).error);
  }, 60_000);

  afterAll(async () => {
    check((await admin.from("companies").delete().in("id", [company, otherCompany])).error);
    for (const user of users) check((await admin.auth.admin.deleteUser(user)).error);
  }, 60_000);

  it("links the verified employee email on invitation acceptance without duplicate membership", async () => {
    const created = await hr.rpc("create_company_invitation", { _company: company, _email: (await employee.auth.getUser()).data.user?.email ?? "", _role: "employee" });
    check(created.error);
    check((await employee.rpc("accept_invitation", { _token: token(created.data) })).error);
    const linked = await admin.from("employees").select("user_id").eq("id", employeeId).single(); check(linked.error);
    expect(linked.data?.user_id).toBe(employeeUser);
    const profile = await employee.rpc("my_employee_profile"); check(profile.error);
    expect(profile.data).toMatchObject({ id: employeeId });
    expect((await employee.rpc("accept_invitation", { _token: token(created.data) })).error).toBeTruthy();
    expect((await admin.from("user_roles").select("id").eq("user_id", employeeUser).eq("company_id", company)).data).toHaveLength(1);
  });

  it("blocks organization data immediately on deactivation and restores it on activation", async () => {
    check((await hr.rpc("set_employee_ess_access", { _employee_id: employeeId, _enabled: false })).error);
    expect((await employee.rpc("my_ess_access")).data).toMatchObject({ state: "deactivated", employee_id: employeeId });
    expect((await employee.rpc("my_employee_profile")).data).toBeNull();
    expect((await employee.from("employees").select("id")).data).toEqual([]);
    expect((await employee.rpc("attendance_punch", { _employee_id: employeeId, _kind: "in" })).error).toBeTruthy();
    const preserved = await admin.from("employees").select("id,name,ess_access_disabled_at").eq("id", employeeId).single(); check(preserved.error);
    expect(preserved.data).toMatchObject({ id: employeeId, name: "Disposable Employee" }); expect(preserved.data?.ess_access_disabled_at).toBeTruthy();
    check((await hr.rpc("set_employee_ess_access", { _employee_id: employeeId, _enabled: true })).error);
    expect((await employee.rpc("my_employee_profile")).data).toMatchObject({ id: employeeId });
  });

  it("keeps access management HR-only and isolates the other company", async () => {
    expect((await employee.rpc("set_employee_ess_access", { _employee_id: employeeId, _enabled: false })).error).toBeTruthy();
    expect((await employee.rpc("create_company_invitation", { _company: company, _email: "nobody@example.com", _role: "hr_admin" })).error).toBeTruthy();
    expect((await outsider.from("employees").select("id").eq("company_id", company)).data).toEqual([]);
    expect((await outsider.rpc("set_employee_ess_access", { _employee_id: employeeId, _enabled: false })).error).toBeTruthy();
    expect((await hr.rpc("set_employee_ess_access", { _employee_id: hrEmployeeId, _enabled: false })).error?.message).toContain("cannot deactivate your own");
  });

  it("revokes a pending invitation on deactivation and requires a new link after reactivation", async () => {
    const email = (await pending.auth.getUser()).data.user?.email ?? "";
    const created = await hr.rpc("create_company_invitation", { _company: company, _email: email, _role: "employee", _employee: pendingEmployeeId }); check(created.error);
    check((await hr.rpc("set_employee_ess_access", { _employee_id: pendingEmployeeId, _enabled: false })).error);
    expect((await pending.rpc("accept_invitation", { _token: token(created.data) })).error).toBeTruthy();
    check((await hr.rpc("set_employee_ess_access", { _employee_id: pendingEmployeeId, _enabled: true })).error);
    expect((await pending.rpc("accept_invitation", { _token: token(created.data) })).error).toBeTruthy();
    expect((await admin.from("user_roles").select("id").eq("user_id", pendingUser)).data).toEqual([]);
  });
});
