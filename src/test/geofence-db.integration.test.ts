import { describe, it, expect } from "vitest";
import { createClient } from "@supabase/supabase-js";
import { randomUUID } from "node:crypto";
const enabled = !!process.env["SUPABASE_URL"] && !!process.env["SUPABASE_SERVICE_ROLE_KEY"] && !!process.env["SUPABASE_PUBLISHABLE_KEY"];

describe.skipIf(!enabled)("backend geo-fence attendance validation", () => {
  it("blocks outside punches, accepts inside punches, and isolates location records", async () => {
    const url = process.env["SUPABASE_URL"] ?? ""; const pub = process.env["SUPABASE_PUBLISHABLE_KEY"] ?? "";
    const admin = createClient(url, process.env["SUPABASE_SERVICE_ROLE_KEY"] ?? "", { auth: { persistSession: false, autoRefreshToken: false, storageKey: "gf-admin" } });
    const mkClient = (k: string) => createClient(url, pub, { auth: { persistSession: false, autoRefreshToken: false, storageKey: k } });
    const co = randomUUID(), other = randomUUID(), users: string[] = []; const emp = "GFQA-" + co.slice(0, 8), otherEmp = "GFQB-" + co.slice(0, 8);
    try {
      const mk = async () => { const email = `gf-qa-${randomUUID()}@example.com`, password = randomUUID() + "Aa1!"; const r = await admin.auth.admin.createUser({ email, password, email_confirm: true }); if (r.error) throw r.error; users.push(r.data.user.id); return { email, password, id: r.data.user.id }; };
      const e = await mk(), o = await mk();
      for (const [id, code] of [[co, "GFA"], [other, "GFB"]] as const) { const r = await admin.from("companies").insert({ id, name: "Disposable GPS QA " + code, company_code: code + "-" + co.slice(0, 6), status: "active", is_demo: false }); if (r.error) throw r.error; }
      const mods = await admin.from("company_modules").insert([co, other].flatMap((c) => ["attendance", "field", "employees"].map((m) => ({ company_id: c, module: m, enabled: true })))); if (mods.error) throw mods.error;
      await admin.from("user_roles").insert([{ user_id: e.id, company_id: co, role: "employee" }, { user_id: o.id, company_id: other, role: "employee" }]);
      const em = await admin.from("employees").insert([{ id: emp, company_id: co, user_id: e.id, name: "Fictional Office QA", designation: "QA", department: "QA", joining_date: "2026-01-01", location: "QA", email: e.email, phone: "", classification: "office" }, { id: otherEmp, company_id: other, user_id: o.id, name: "Fictional Other QA", designation: "QA", department: "QA", joining_date: "2026-01-01", location: "QA", email: o.email, phone: "", classification: "office" }]); if (em.error) throw em.error;
      const now = new Date(); const ist = new Date(now.getTime() + 330 * 60000);
      const hh = (d: number) => new Date(ist.getTime() + d * 60000).toISOString().slice(11, 19);
      await admin.from("shift_policies").upsert({ company_id: co, start_time: hh(-60), end_time: hh(60) });
      const gs = await admin.from("gps_settings").upsert({ company_id: co, enabled: false, geofence_enforced: true, geofence_policy: "block", geofence_categories: ["office"], tracking_start: hh(-60), tracking_end: hh(60), accuracy_threshold_m: 100 }); if (gs.error) throw gs.error;
      const f = await admin.from("geofences").insert({ company_id: co, name: "QA Office", kind: "office", lat: 12.9716, lng: 77.5946, radius_m: 100 }).select("id").single(); if (f.error) throw f.error;
      expect((await admin.from("geofences").insert({ company_id: co, name: "Too small", lat: 1, lng: 1, radius_m: 49 })).error).toBeTruthy();
      const asg = await admin.from("geofence_assignments").insert({ company_id: co, employee_id: emp, geofence_id: f.data.id }); if (asg.error) throw asg.error;
      const ec = mkClient("gf-e"), oc = mkClient("gf-o"); await ec.auth.signInWithPassword(e); await oc.auth.signInWithPassword(o);
      expect((await ec.rpc("attendance_punch", { _employee_id: emp, _kind: "in" })).error).toBeTruthy();
      const out = await ec.rpc("attendance_punch_geo", { _employee_id: emp, _kind: "in", _lat: 12.99, _lng: 77.5946, _accuracy: 10, _captured_at: new Date().toISOString() });
      if (out.error) throw out.error; expect(out.data).toMatchObject({ allowed: false, reason: "Outside assigned geo-fence" });
      expect((await admin.from("attendance_records").select("id").eq("employee_id", emp)).data).toEqual([]);
      const inside = await ec.rpc("attendance_punch_geo", { _employee_id: emp, _kind: "in", _lat: 12.9717, _lng: 77.5946, _accuracy: 10, _captured_at: new Date().toISOString() });
      if (inside.error) throw inside.error; expect(inside.data).toMatchObject({ allowed: true, inside_geofence: true });
      expect((await admin.from("attendance_records").select("check_in").eq("employee_id", emp).single()).data?.check_in).toBeTruthy();
      expect((await ec.from("attendance_location_events").select("id")).data?.length).toBe(2);
      expect((await oc.from("attendance_location_events").select("id")).data).toEqual([]);
      expect((await oc.from("geofence_assignments").select("id")).data).toEqual([]);
    } finally {
      for (const c of [co, other]) await admin.from("companies").delete().eq("id", c);
      for (const u of users) await admin.auth.admin.deleteUser(u);
    }
  }, 60_000);
});
