import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createClient } from '@supabase/supabase-js';
import { randomUUID } from 'node:crypto';
import type { Database } from '@/integrations/supabase/types';

const url = process.env['SUPABASE_URL'] ?? '';
const secret = process.env['SUPABASE_SERVICE_ROLE_KEY'] ?? '';
const key = process.env['SUPABASE_PUBLISHABLE_KEY'] ?? '';

describe.skipIf(!url || !secret || !key)('workspace resolution and approval provisioning', () => {
  const admin = createClient<Database>(url || 'http://localhost', secret || 'unused', { auth: { persistSession: false, autoRefreshToken: false } });
  const anon = createClient<Database>(url || 'http://localhost', key || 'unused', { auth: { persistSession: false, autoRefreshToken: false } });
  const company = randomUUID(), otherCompany = randomUUID();
  const base = `qa-${company.slice(0, 8)}`;
  let actor = '';
  function check(error: { message: string } | null) { if (error) throw new Error(error.message); }

  beforeAll(async () => {
    const staff = await admin.from('platform_staff').select('user_id').limit(1).single();
    check(staff.error);
    actor = staff.data?.user_id ?? '';
    if (!actor) throw new Error('Platform staff fixture missing');
    check((await admin.from('companies').insert([
      { id: company, name: 'Disposable Workspace Alpha', company_code: `QA-${company.slice(0, 8)}`, status: 'active', is_demo: false },
      { id: otherCompany, name: 'Disposable Workspace Beta', company_code: `QA-${otherCompany.slice(0, 8)}`, status: 'active', is_demo: false },
    ])).error);
  });

  afterAll(async () => {
    await admin.from('workspace_resolution_failures').delete().in('company_id', [company, otherCompany]);
    await admin.from('company_domains').delete().in('company_id', [company, otherCompany]);
    await admin.from('audit_log').delete().in('company_id', [company, otherCompany]);
    await admin.from('companies').delete().in('id', [company, otherCompany]);
  }, 60000);

  it('provisions unique pending workspace mappings and resolves only after verification', async () => {
    const first = await admin.rpc('provision_company_workspace', { _company: company, _subdomain: base, _actor: actor });
    check(first.error);
    const second = await admin.rpc('provision_company_workspace', { _company: otherCompany, _subdomain: base, _actor: actor });
    check(second.error);
    const one = first.data as { hostname: string; subdomain: string; status: string };
    const two = second.data as { hostname: string; subdomain: string; status: string };
    expect(one.subdomain).toBe(base);
    expect(two.subdomain).toBe(`${base}-2`);
    expect(one.status).toBe('pending_configuration');
    expect(two.status).toBe('pending_configuration');

    const pending = await anon.rpc('resolve_tenant_host', { _host: one.hostname });
    check(pending.error);
    expect(pending.data).toMatchObject({ status: 'pending_configuration', reason: 'pending_configuration', company_id: null });

    check((await admin.from('company_domains').update({ status: 'active', dns_verified_at: new Date().toISOString(), https_verified_at: new Date().toISOString() }).eq('company_id', company)).error);
    const active = await anon.rpc('resolve_tenant_host', { _host: one.hostname });
    check(active.error);
    expect(active.data).toMatchObject({ status: 'active', reason: 'ok', company_id: company, company_code: `QA-${company.slice(0, 8)}` });
  });

  it('keeps archived organizations unavailable without deleting their mapping', async () => {
    check((await admin.from('companies').update({ status: 'archived', archived_at: new Date().toISOString() }).eq('id', otherCompany)).error);
    const result = await anon.rpc('resolve_tenant_host', { _host: `${base}-2.skapare.app` });
    check(result.error);
    expect(result.data).toMatchObject({ reason: 'inactive_organization', company_id: null });
    expect((await admin.from('companies').select('id').eq('id', otherCompany)).data).toHaveLength(1);
  });

  it('aggregates unknown-host diagnostics without exposing a workspace', async () => {
    const host = `missing-${randomUUID()}@skapare.app`.replace('@', '.');
    check((await anon.rpc('resolve_tenant_host', { _host: host })).error);
    check((await anon.rpc('resolve_tenant_host', { _host: host })).error);
    const logged = await admin.from('workspace_resolution_failures').select('hostname,reason,occurrences').eq('hostname', host).eq('reason', 'invalid_subdomain').single();
    check(logged.error);
    expect(logged.data).toMatchObject({ hostname: host, reason: 'invalid_subdomain', occurrences: 2 });
    await admin.from('workspace_resolution_failures').delete().eq('hostname', host);
  });

  it('maps hr.skapare.app to the active Skapare customer workspace', async () => {
    const result = await anon.rpc('resolve_tenant_host', { _host: 'hr.skapare.app' });
    check(result.error);
    expect(result.data).toMatchObject({ status: 'active', reason: 'ok', company_id: 'ead784b0-077f-49d3-ab75-cc7a6fe08e33', company_code: 'SKAPARE-IN', name: 'Skapare Corporate Solutions Private Limited' });
  });
});
