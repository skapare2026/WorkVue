import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createClient } from '@supabase/supabase-js';
import { randomUUID } from 'node:crypto';
import type { Database } from '@/integrations/supabase/types';


const url = process.env['SUPABASE_URL'] ?? '';
const secret = process.env['SUPABASE_SERVICE_ROLE_KEY'] ?? '';
const key = process.env['SUPABASE_PUBLISHABLE_KEY'] ?? '';

describe.skipIf(!url || !secret || !key)('selected security findings: real database access', () => {
  const admin = createClient<Database>(url || 'http://localhost', secret || 'unused', { auth: { persistSession: false, autoRefreshToken: false } });
  const client = createClient<Database>(url || 'http://localhost', key || 'unused', { auth: { persistSession: false, autoRefreshToken: false } });
  const anon = createClient<Database>(url || 'http://localhost', key || 'unused', { auth: { persistSession: false, autoRefreshToken: false } });
  const company = randomUUID(), otherCompany = randomUUID();
  const ownEmployee = `SEC-${randomUUID()}`, colleague = `SEC-${randomUUID()}`, outsider = `SEC-${randomUUID()}`;
  let user = '';
  function check(error: { message: string } | null) { if (error) throw new Error(error.message); }
  async function moduleEnabled(module: string, enabled: boolean) {
    const result = await admin.from('company_modules').upsert({ company_id: company, module, enabled });
    check(result.error);
  }
  async function openRecords() {
    check((await admin.from('attendance_records').update({ check_out: null, auto_closed: false }).in('employee_id', [ownEmployee, colleague, outsider])).error);
  }
  async function records() {
    const result = await admin.from('attendance_records').select('employee_id,check_out,auto_closed').in('employee_id', [ownEmployee, colleague, outsider]).order('employee_id');
    check(result.error);
    return result.data ?? [];
  }
  beforeAll(async () => {
    const email = `selected-security-${randomUUID()}@example.com`, password = `${randomUUID()}Aa1!`;
    const created = await admin.auth.admin.createUser({ email, password, email_confirm: true });
    check(created.error);
    user = created.data.user?.id ?? '';
    if (!user) throw new Error('Disposable user missing');
    check((await admin.from('companies').insert([
      { id: company, name: 'Disposable selected security Alpha', company_code: `QA-${company.slice(0, 8)}`, status: 'active', is_demo: false },
      { id: otherCompany, name: 'Disposable selected security Beta', company_code: `QA-${otherCompany.slice(0, 8)}`, status: 'active', is_demo: false },
    ])).error);
    check((await admin.from('user_roles').insert({ user_id: user, company_id: company, role: 'employee' })).error);
    await moduleEnabled('attendance', true);
    await moduleEnabled('leave', true);
    check((await admin.from('company_modules').upsert({ company_id: otherCompany, module: 'attendance', enabled: true })).error);
    check((await admin.from('shift_policies').upsert([{ company_id: company }, { company_id: otherCompany }])).error);
    check((await admin.from('leave_policies').upsert([{ company_id: company }, { company_id: otherCompany }])).error);
    check((await admin.from('employees').insert([
      { id: ownEmployee, company_id: company, user_id: user, name: 'Fictional Self', designation: 'QA', department: 'QA', joining_date: '2026-01-01', location: 'QA', email, phone: '' },
      { id: colleague, company_id: company, name: 'Fictional Colleague', designation: 'QA', department: 'QA', joining_date: '2026-01-01', location: 'QA', email: `colleague-${randomUUID()}@example.com`, phone: '' },
      { id: outsider, company_id: otherCompany, name: 'Fictional Outsider', designation: 'QA', department: 'QA', joining_date: '2026-01-01', location: 'QA', email: `outsider-${randomUUID()}@example.com`, phone: '' },
    ])).error);
    check((await admin.from('attendance_records').insert([
      { company_id: company, employee_id: ownEmployee, work_date: '2026-01-02', check_in: '10:00:00' },
      { company_id: company, employee_id: colleague, work_date: '2026-01-02', check_in: '10:00:00' },
      { company_id: otherCompany, employee_id: outsider, work_date: '2026-01-02', check_in: '10:00:00' },
    ])).error);
    check((await client.auth.signInWithPassword({ email, password })).error);
  }, 60000);
  afterAll(async () => {
    check((await admin.from('companies').delete().in('id', [company, otherCompany])).error);
    if (user) check((await admin.auth.admin.deleteUser(user)).error);
  }, 60000);

  it('denies shift-policy reads without attendance entitlement and permits own entitled reads', async () => {
    await moduleEnabled('attendance', false);
    const denied = await client.from('shift_policies').select('company_id'); check(denied.error);
    expect(denied.data).toEqual([]);
    await moduleEnabled('attendance', true);
    const allowed = await client.from('shift_policies').select('company_id'); check(allowed.error);
    expect(allowed.data).toEqual([{ company_id: company }]);
  });
  it('blocks unpaid auto-close, limits employees to self, and allows staff only in their company', async () => {
    await openRecords();
    const before = await records();
    await moduleEnabled('attendance', false);
    expect((await client.rpc('auto_close_attendance')).error?.message).toContain('Attendance module unavailable');
    expect(await records()).toEqual(before);
    await moduleEnabled('attendance', true);
    const self = await client.rpc('auto_close_attendance'); check(self.error); expect(self.data).toBe(1);
    const updated = await records();
    expect(updated.find(r => r.employee_id === ownEmployee)?.auto_closed).toBe(true);
    expect(updated.find(r => r.employee_id === colleague)?.check_out).toBeNull();
    expect(updated.find(r => r.employee_id === outsider)?.check_out).toBeNull();
    check((await admin.from('user_roles').update({ role: 'hr_admin' }).eq('user_id', user)).error);
    const atAal1 = await client.rpc('auto_close_attendance'); check(atAal1.error); expect(atAal1.data).toBe(1);
    expect((await records()).find(r => r.employee_id === outsider)?.check_out).toBeNull();
    check((await admin.from('user_roles').update({ role: 'employee' }).eq('user_id', user)).error);
  });
  it('denies leave-policy reads without leave entitlement and permits own entitled reads', async () => {
    await moduleEnabled('leave', false);
    const denied = await client.from('leave_policies').select('company_id'); check(denied.error); expect(denied.data).toEqual([]);
    await moduleEnabled('leave', true);
    const allowed = await client.from('leave_policies').select('company_id'); check(allowed.error);
    expect(allowed.data).toEqual([{ company_id: company }]);
  });
  it('denies suspended-company leave reads and auto-close even with enabled modules', async () => {
    await openRecords();
    const before = await records();
    check((await admin.from('companies').update({ status: 'suspended' }).eq('id', company)).error);
    const denied = await client.from('leave_policies').select('company_id'); check(denied.error); expect(denied.data).toEqual([]);
    expect((await client.rpc('auto_close_attendance')).error?.message).toContain('Attendance module unavailable');
    expect(await records()).toEqual(before);
    check((await admin.from('companies').update({ status: 'active' }).eq('id', company)).error);
    const allowed = await client.from('leave_policies').select('company_id'); check(allowed.error); expect(allowed.data).toEqual([{ company_id: company }]);
  });
  it('denies raw legal settings to public and ordinary users, preserving curated public provider details', async () => {
    expect((await anon.from('legal_settings').select('*')).error).not.toBeNull();
    expect((await client.from('legal_settings').select('*')).error).not.toBeNull();
    const publicIdentity = await anon.rpc('public_legal_identity'); check(publicIdentity.error);
    const raw = await admin.from('legal_settings').select('*').single(); check(raw.error);
    const visible = publicIdentity.data?.[0];
    expect(visible?.entity_name).toBe(raw.data?.entity_name);
    expect(Object.keys(visible ?? {}).sort()).toEqual(['cin', 'entity_confirmed', 'entity_name', 'grievance_contact', 'gstin', 'privacy_email', 'registered_address', 'support_email']);
    expect(visible).not.toHaveProperty('updated_at');
  });
});