import { describe, it, expect } from "vitest";
import { createClient } from "@supabase/supabase-js";
import { createHmac, randomUUID } from "node:crypto";
const enabled = !!process.env["SUPABASE_URL"] && !!process.env["SUPABASE_SERVICE_ROLE_KEY"] && !!process.env["SUPABASE_PUBLISHABLE_KEY"];
function totp(secret: string) { const al = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567"; let bits = ""; for (const ch of secret.toUpperCase().replace(/=/g, "")) bits += al.indexOf(ch).toString(2).padStart(5, "0"); const bytes = []; for (let i = 0; i + 8 <= bits.length; i += 8) bytes.push(parseInt(bits.slice(i, i + 8), 2)); const c = Buffer.alloc(8); c.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30000))); const h = createHmac("sha1", Buffer.from(bytes)).update(c).digest(); const o = (h[h.length - 1] ?? 0) & 15; return ((h.readUInt32BE(o) & 0x7fffffff) % 1000000).toString().padStart(6, "0"); }

describe.skipIf(!enabled)("database MFA enforcement", () => {
  it("allows password-only HR permissions, retains existing factors and enforces explicit organization policy", async () => {
    const url = process.env["SUPABASE_URL"] ?? "";
    const admin = createClient(url, process.env["SUPABASE_SERVICE_ROLE_KEY"] ?? "", { auth: { persistSession: false, autoRefreshToken: false, storageKey: "mfa-admin" } });
    const hrC = createClient(url, process.env["SUPABASE_PUBLISHABLE_KEY"] ?? "", { auth: { persistSession: false, autoRefreshToken: false, storageKey: "mfa-hr" } });
    const empC = createClient(url, process.env["SUPABASE_PUBLISHABLE_KEY"] ?? "", { auth: { persistSession: false, autoRefreshToken: false, storageKey: "mfa-emp" } });
    const co = randomUUID(); const users: string[] = [];
    try {
      const mk = async () => { const email = `mfa-qa-${randomUUID()}@example.com`, password = randomUUID() + "Aa1!"; const r = await admin.auth.admin.createUser({ email, password, email_confirm: true }); if (r.error) throw r.error; users.push(r.data.user.id); return { email, password, id: r.data.user.id }; };
      const hr = await mk(); const emp = await mk();
      const c = await admin.from("companies").insert({ id: co, name: "Disposable MFA QA", company_code: "MFA-" + co.slice(0, 8), status: "active", is_demo: false }); if (c.error) throw c.error;
      const r = await admin.from("user_roles").insert([{ user_id: hr.id, company_id: co, role: "hr_admin" }, { user_id: emp.id, company_id: co, role: "employee" }]); if (r.error) throw r.error;
      await hrC.auth.signInWithPassword(hr); await empC.auth.signInWithPassword(emp);
      const req = await hrC.rpc("my_mfa_requirement"); expect(req.data).toMatchObject({ required: false, account: "HR Admin" });
      expect((await hrC.rpc("has_role", { _user_id: hr.id, _role: "hr_admin" })).data).toBe(true);
      expect((await empC.rpc("set_organization_mfa_required", { _on: true })).error).toBeTruthy();
      expect((await empC.rpc("my_mfa_requirement")).data).toMatchObject({ required: false });
      const en = await hrC.auth.mfa.enroll({ factorType: "totp", friendlyName: "WORKVUE – HR Admin" }); if (en.error) throw en.error;
      const v = await hrC.auth.mfa.challengeAndVerify({ factorId: en.data.id, code: totp(en.data.totp.secret) }); if (v.error) throw v.error;
      expect((await hrC.rpc("has_role", { _user_id: hr.id, _role: "hr_admin" })).data).toBe(true);
      await hrC.auth.signOut();
      const login = await hrC.auth.signInWithPassword(hr); if (login.error) throw login.error;
      expect((await hrC.auth.mfa.getAuthenticatorAssuranceLevel()).data?.currentLevel).toBe("aal1");
      expect((await hrC.rpc("my_mfa_requirement")).data).toMatchObject({ required: false });
      expect((await hrC.rpc("has_role", { _user_id: hr.id, _role: "hr_admin" })).data).toBe(true);
      expect((await hrC.auth.mfa.listFactors()).data?.totp.some(f => f.id === en.data.id && f.status === "verified")).toBe(true);
      const on = await hrC.rpc("set_employee_mfa_required", { _on: true }); if (on.error) throw on.error;
      expect((await empC.rpc("my_mfa_requirement")).data).toMatchObject({ required: true, account: "Employee" });
      expect((await empC.rpc("verified_admin_aal")).data).toBe(false);
      const org = await hrC.rpc("set_organization_mfa_required", { _on: true }); if (org.error) throw org.error;
      expect((await hrC.rpc("my_mfa_requirement")).data).toMatchObject({ required: true });
      expect((await hrC.rpc("has_role", { _user_id: hr.id, _role: "hr_admin" })).data).toBe(false);
      expect((await hrC.rpc("set_organization_mfa_required", { _on: false })).error).toBeTruthy();
      const verified = await hrC.auth.mfa.challengeAndVerify({ factorId: en.data.id, code: totp(en.data.totp.secret) }); if (verified.error) throw verified.error;
      const off = await hrC.rpc("set_organization_mfa_required", { _on: false }); if (off.error) throw off.error;
      expect((await hrC.rpc("my_mfa_requirement")).data).toMatchObject({ required: false });
      const audit = await admin.from("mfa_events").select("event").eq("user_id", hr.id); expect(audit.data?.some((a) => a.event === "employee_policy")).toBe(true);
      const rc = await hrC.from("mfa_recovery_codes").select("id"); expect(!!rc.error || rc.data?.length === 0).toBe(true);
    } finally {
      await admin.from("mfa_events").delete().in("user_id", users);
      await admin.from("user_roles").delete().eq("company_id", co);
      await admin.from("companies").delete().eq("id", co);
      for (const u of users) await admin.auth.admin.deleteUser(u);
    }
  }, 60_000);
});
