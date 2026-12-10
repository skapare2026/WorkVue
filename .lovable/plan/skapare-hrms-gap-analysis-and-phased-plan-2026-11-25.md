# Skapare HRMS — Gap Analysis and Phased Plan

## Gap analysis (what exists today)
The current app is a front-end demo. All records live in the browser, there are no real logins, no database and no file storage. So "existing production data" and "authentication" do not exist yet — nothing will be lost, but those parts must be built first.

| Area | Today | Gap |
|---|---|---|
| Logins and roles | Role switcher in Settings (HR Admin / Manager / Employee) | Real accounts, 5 roles, company isolation, database-level rules |
| Employees | 30 demo records, add/edit, hierarchy | Classification (Field Executive, WFH, Office, Manager), stored in database |
| Attendance | Daily register, corrections | Shift 10:00–19:00, 15-min grace (3 per cycle), auto-closure, regularization, proposed LOP with HR approval, exception reports |
| Leave | Fixed yearly policy, approvals | Monthly credit (2 days, no carry-forward), separate statutory leave, payroll link |
| Payroll | Illustrative preview | Uses approved LOP and leave only |
| Claims | None | Full module with bills, two-level approval, settlement, reports |
| Cash Book | None | Full ledger, INR 5,000 default advance, reconciliation, duplicate-claim block |
| Field / GPS | Allocation and ranking; GPS "Not Connected" | Location dashboard, mobile-app APIs, working-hours cut-off, retention policy |
| Self-service | None | Employee portal, payslips, handbook, notifications, watermark |
| Dashboard | Live demo counts | New counters and Excel export |
| Security | None | Audit log, secure files, staging copy |

## Phases (each ends with tests and your approval)
1. **Foundation** — turn on Lovable Cloud: logins, companies, 5 roles, employee classification, audit log. Move demo data into the database as synthetic seed data.
2. **Attendance and LOP** — shift settings, grace counter, auto-closure, regularization requests, proposed LOP, exception report.
3. **Leave** — monthly credits, statutory leave kept separately, history, payroll link.
4. **Claims and Reimbursement** — submit with bill upload, Technical Manager then Finance Manager approval, reject/resubmit, settlement, notifications, history, reports.
5. **Employee Cash Book** — ledger, advances, top-up, carry-forward, monthly reconciliation, block on double reimbursement.
6. **Field Workforce and Geo** — location dashboard, check-in/out, routes, distance, site visits; secure endpoints for a future mobile app. Browser location only at check-in/out and labelled as such; continuous background tracking needs the native app (not built here).
7. **Self-Service and Management Dashboard** — employee portal, watermark on salary screens, new dashboard counters, Excel export.

## Database changes (proposed)
New tables: companies, user_roles, employees (+classification), shift_policies, attendance, grace_usage, regularization_requests, lop_proposals, leave_policies, leave_credits, leaves, claims, claim_items, claim_approvals, cashbook_entries, cashbook_periods, location_pings, site_visits, retention_settings, notifications, handbook_docs, audit_log. Every table carries company_id; access rules restrict rows by company and role. Bills stored in private file storage.

## Dependencies and limits
- Needs Lovable Cloud (database, logins, file storage).
- Excel export via a spreadsheet library.
- Background GPS and Android screenshot blocking need a native mobile app — evaluated separately, not part of this web build.
- Payroll stays illustrative, not Indian statutory compliant.
- Staging: the preview acts as staging; nothing is published until you approve acceptance tests.

## Technical details
- Roles in a separate user_roles table with a has_role() check; company isolation through RLS on company_id.
- Rules (grace, LOP, credits, cash-book dedupe, claim state machine) as pure functions with unit tests, as today.
- Mobile APIs as authenticated server routes with token auth, Zod validation, working-hours check and retention cleanup job.
