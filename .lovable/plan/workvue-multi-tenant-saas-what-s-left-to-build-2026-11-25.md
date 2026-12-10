# WORKVUE multi-tenant SaaS: what's left to build

Much of this brief already exists: company workspaces with database isolation, roles, plans with module and employee limits, a Super Admin dashboard, invitation links, CSV import, logos, manual invoices, the demo flow, and GPS. This plan adds only the missing pieces and keeps all existing records, routes and modules.

## Already done (will be reused and re-checked)
- Company isolation enforced in the database for employees, attendance, leave, claims, cash book, GPS and file storage
- Essential / Professional / Field Pro plans, per-employee price, minimum billing, implementation fee, discounts, billing cycle, employee limit, module switches
- Super Admin dashboard (companies, MRR/ARR, renewals, leads), manual activation, invoices
- Single-company invitation acceptance (the invite email must match)

## To build
1. **Public entry**: home page shows three main buttons: Customer Login, Register Your Company, Explore Live Demo. Super Admin sign-in moves to its own separate protected page.
2. **Register Your Company page** with all the listed fields, including optional GSTIN, plan choice, custom needs and Terms/Privacy acceptance. Registrations are saved as Pending Approval with no access granted, and show as a new item in the Super Admin portal.
3. **Super Admin Customer Management workspace** with sub-pages: Customer Dashboard, Add New Customer, Registration Requests, Active, Trial, Subscriptions, Module Configuration, Billing & Invoices, Renewals, Support, Suspended. Approving a request creates the company from the request. Account statuses: Trial, Pending, Active, Expired, Suspended. Suspended or Expired blocks sign-in at the database level.
4. **Enterprise plan** added next to the existing three plans.
5. **Secure activation**: a single-use, time-limited invitation with resend and expiry. The HR Admin sets their own password. Add Forgot Password and a Reset Password page. Passwords are never emailed and never stored in app tables.
6. **Customer login**: company code + email + password, plus Remember me and Forgot password. After sign-in the app checks company membership, account status and role, then opens that company's dashboard.
7. **HR Admin tools**: send individual employee invitations, assign Technical/Finance Manager roles, set reporting managers. This reuses the existing import, policy and branding screens. HR Admins cannot reach other companies or Skapare billing.
8. **Demo separation**: self sign-ups without an invitation no longer join the Relux company. Demo users are read-only and can't use admin features.
9. **Tests**: automated checks that Customer A cannot read, change or download Customer B's data through the app or direct requests. Plus browser checks of register, approve, invite, login, reset and plan limits. A truthful Passed/Failed/Not Tested report.

## Needs your input
- **Invitation and reset emails** need a sender domain you own (for example notify.skapare.app). Until that's set up, invitation links are shown to the Super Admin to copy and share manually. Password-reset emails use the default sender.
- **Enterprise plan price**: I'll create it as "Custom pricing" until you give numbers. The current ₹79/₹149/₹199 draft prices are still unapproved.

## Technical details
- Additive migrations only: `company_registrations` table (anon INSERT only, staff SELECT/UPDATE), a `status` enum on companies, an `invitations` token stored hashed with `expires_at`/`used_at`, and a `resolve_company_login(code, email)` security-definer check that returns only a boolean. Membership/status checks go in the `_authenticated` gate and in RLS (`company_active()` helper added to restrictive policies).
- Notification to the Super Admin is an in-app badge. Email notification comes after a domain is set up.
- Rollback: each migration has a paired reversal noted in docs/multi-tenant-migration-plan.md. No existing rows are deleted.
- Preview acts as staging. Nothing is published until you approve.
