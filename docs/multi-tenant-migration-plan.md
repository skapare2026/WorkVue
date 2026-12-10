# Multi-tenant migration & rollback plan

## Principles
- Additive only: no table, column or row is dropped or renamed. Existing Relux demo records stay in company `a0000000-0000-4000-8000-000000000001` (code `RELUX-DEMO`, flagged `is_demo`).
- Every tenant table already carries `company_id` + RLS via `company_of(auth.uid())`. New tables follow the same rule.
- Super Admin = rows in `platform_staff`; checked by `is_platform_staff()` in RLS and in server functions.

## Forward steps
1. `companies`: add `company_code` (unique, configurable), `status`, `contact_email`; backfill demo company code.
2. New tables: `company_subscriptions` (plan, status, user_limit, renewal date, billing fields), `company_modules` (per-module on/off), `billing_invoices`, `support_tickets`.
3. Membership guard: trigger stops one account from belonging to two companies; trigger enforces the subscription user limit.
4. Super Admin RLS: platform staff can read all companies and manage subscriptions, modules, invoices, tickets. Customers read only their own subscription/modules and their own tickets.
5. Server functions (authenticated + platform-staff check) for onboarding a company and its first HR Admin.
6. Isolation tests: second test company + user; verify via direct database API that neither side can read the other's rows.

## Rollback (reverse order, only if needed)
```sql
drop trigger if exists enforce_user_limit on public.user_roles;
drop trigger if exists one_company_per_user on public.user_roles;
drop function if exists public.enforce_user_limit(); drop function if exists public.one_company_per_user();
drop function if exists public.module_enabled(uuid, text);
drop table if exists public.support_tickets, public.billing_invoices, public.company_modules, public.company_subscriptions;
drop policy if exists "Platform staff view companies" on public.companies;
alter table public.companies drop column if exists company_code, drop column if exists status, drop column if exists contact_email;
```
Existing HR data is untouched by both directions. Test companies created during isolation testing are removed afterwards by id.

## Not yet present (tables arrive with their modules, each with company_id + RLS)
Payroll records, claims, cash book, documents, field location pings, storage buckets.
