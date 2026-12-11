# Roadmap
## Codemagic failed debug build (Dec 11 2026)
- [x] Diagnose build 6b1bdaf9dbc5e1154478a711; preparation tests passed, GOOGLE_SERVICES_JSON_BASE64 absent; no APK produced
- [x] Inspect root workflow, Firebase validator, Capacitor/Android versions and GitHub main configuration; confirm Base64 JSON variable and exact setup fields
- [ ] Configure Secret GOOGLE_SERVICES_JSON_BASE64 in workvue_firebase — blocked: owner must supply Android google-services.json for workvue-68bd6 / com.skapare.workvue; no new build until configured
- [x] Build 6b1be168936a4aacd3744e8b (#5, on 30449a7) failed: GOOGLE_SERVICES_JSON did not reach the build machine (exists in group, but value empty or not delivered); added presence/empty diagnostic, GitHub main 5429c6c
- [x] Owner re-saved GOOGLE_SERVICES_JSON; build #8 validated Firebase (12 tests) then failed: sdkmanager not on PATH (exit 127)
- [x] Add Java/Node/Android SDK preflight that finds sdkmanager in cmdline-tools, installs only missing SDK packages, persists SDK paths via CM_ENV; sync to GitHub main
- [x] Build #9 (6b1c008e8d588fe5729811fb, 0b6f096) succeeded: preflight, Firebase, unit tests, assembleDebug; app-debug.apk 10,626,023 bytes, SHA-256 3170410e…c722, versionCode 1009
- [ ] Install on a real phone and run the device test sheet — blocked: owner device testing
## Employee Self-Service account mapping (Dec 10 2026)
- [ ] Diagnose why signed-in employees see "not linked"; HR account mapping, ESS invitations/status, admin self-profile, tests
## Complete Employee Self-Service access (Dec 11 2026)
- [x] Audit and repair email/password login, organization resolution, invitation employee linking, ESS redirect and password-reset destination
- [x] Add HR ESS Access Management for invitation resend and activation/deactivation; deactivation blocks data access while preserving employee/payroll records
- [x] Add employee-only mobile ESS navigation, notification access and real native GPS hardware/service capability reporting
- [x] Verify invitation linking, immediate deactivation/reactivation, HR-only controls, cross-company denial and no duplicate membership with disposable real-backend accounts and signed-in browser flows
- [ ] Verify a real delivered invitation/reset email — blocked: temporary example.com accounts are rejected by the email provider; needs a deliverable test mailbox
- [ ] Build the revised Android APK and verify on a physical device — native GPS capability code changed; hosted ESS changes also require owner-approved publish before device verification
## Native iOS (Dec 10 2026)
- [x] Generate iOS shell; Swift Keychain session, Core Location background tracking, FCM token exchange, camera/location permissions
- [ ] Compile in Xcode, add Firebase SDK + GoogleService-Info.plist (workvue-68bd6), APNs key, signing, iPhone testing — blocked: Mac, Apple account, device
## Cloud native builds (Dec 10 2026)
- [x] Public "Android app" page with install steps; download link hidden until a verified APK is recorded
- [ ] Record the first verified APK (URL, SHA-256, size, test date) — blocked: owner Codemagic build, google-services.json, device test
- [x] Add Codemagic debug APK and separately signed release APK/AAB workflows
- [x] Validate cloud configuration and Android compilation; 8 cloud tests, 18 native/push app tests and 4 Java tests pass; report and cloud instructions complete
- [ ] Execute owner cloud builds and physical Android/iOS acceptance — blocked: cloud credentials, Firebase Android configuration, signing key and devices
## Android native deployment (Dec 9 2026)
- [x] Configure WORKVUE Capacitor Android identity and HTTPS customer login without database changes
- [x] Implement real foreground GPS, server-authorized background location, shift stop, encrypted sessions and receipt camera access
- [x] Add launcher/splash branding, explicit permission disclosure, signed APK/AAB instructions and Play submission checklist
- [x] Compile debug APK and release AAB; 4 meaningful native tests and 137 non-database app tests pass; web login/marketing and authorized platform dashboard verified
- [ ] Verify real-phone push delivery — registration/sending implemented in later work; blocked: Android Firebase configuration and physical device
- [ ] Physical-device tracking, camera, logout/token rotation and release signing — blocked: requires an Android device and owner signing key
- [ ] Publish hosted native integration — blocked: requires user approval; existing published web application remains unchanged
## GPS attendance and geo-fencing (Dec 9 2026)
- [x] Audit and extend tenant-owned offices, assignments and backend punch validation
- [x] Add interactive office management, category/schedule policies and real GPS diagnostics
- [x] Add authorized attendance location reports, maps and Excel export
- [x] Verify backend geo-fence block/allow and tenant isolation with disposable companies; 139 tests pass
- [x] Signed-in browser walkthrough of Geo-Fencing and Location report (HR + employee, desktop + mobile)
- [ ] On-device GPS on Android/iPhone — needs a real device

## Multi-tenant workspace resolution (Dec 8 2026)
- [x] Audit hostname routing, organization/domain mappings, approval status, authentication and failure logging; root cause reproduced at hr.skapare.app
- [x] Back up and repair the stale Skapare mapping; retain the archived organization and all existing records
- [x] Provision unique pending workspace addresses during customer approval; return login URL and secure activation instructions
- [x] Add specific safe errors, support contact, retryable lookup failures and aggregated staff-only diagnostics
- [x] Verify marketing, admin/demo entry, disposable HR/employee login, self-service, sign-out, cross-company denial and unchanged customer counts; 111 tests pass
- [x] Document domain-wise results in docs/workspace-resolution-qa.md
- [ ] Automatic workspace-ready activation emails — blocked: sender domain not configured
- [ ] Super Admin domain-registry screen — historical follow-up, not re-tested in the optional-MFA change; password-only Super Admin dashboard now verified

## Public trust and legal presentation (Dec 4 2026)
- [x] Hide unapproved policy text from customer pages; display only effective approved versions publicly
- [ ] Restrict direct draft reads — blocked: user approval needed for narrow database permission change
- [x] Apply independent WORKVUE branding, requested cloud disclosure and factual provider inventory
- [x] Reuse legal identity fields and add document last-updated configuration without database changes
- [x] Verify public pages, preserve sign-in functionality, and document outstanding approvals/configuration in docs/legal-branding-review.md
## Super Admin portal redesign (Dec 2026)
- [x] Independent platform console layout (navy sidebar, grouped navigation, collapsible, top bar search/notifications, Super Admin badge, no customer branding or default company)
- [x] Database-driven dashboard with charts, recent registrations and admin activity; auto-refresh every minute
- [x] Companies table with admin, dates, payment, domain, search/filter/sort/pagination/CSV export; existing lifecycle actions kept
- [x] Audited read-only "Access Customer Workspace" with banner and Exit
- [x] Browser-verified as the real Super Admin account; 78 tests pass
## Permanent deletion dialog (Dec 2026)
- [x] Bound dialog to 85% viewport height, keep header/footer fixed, prioritize confirmation and loading state
- [x] Require exact company name and existing security checks; preserve server authorization
- [x] Verify real disposable-company deletion, wrong-password refusal, invitation revocation, overview refresh, and five desktop/mobile viewport sizes; temporary companies/account removed
## Universal branding, common login and commercial pricing
- [x] Remove industry-specific public positioning and hardcoded Relux branding without changing customer records
- [x] Apply universal WORKVUE messaging and new tagline across public pages, metadata and generic demo experiences
- [x] Redesign common login with customer sign-in and independent HR Admin / Employee demo entry
- [x] Redesign pricing with Essential ₹149 annual / ₹179 monthly, Professional ₹249 annual / ₹299 monthly, Enterprise custom, add-ons, comparison and commercial disclaimers
- [x] Add annual/monthly billing toggle and tested employee-count subscription calculator using the greater-of rate or minimum rules
- [x] Add secure enterprise/add-on quotation enquiries with references and staff-only visibility
- [x] Enhance server-authorized Super Admin pricing and quotation management without exposing negotiated pricing publicly
- [x] Fold the newly uploaded pricing-page update into the same pricing redesign
- [x] Validate public branding, both demo roles, customer workspace preservation, enquiry flow, responsiveness and tenant security — 54 tests plus browser/API checks in `docs/universal-pricing-qa.md`

## Interactive role-based sales demo
- [x] Dedicated WORKVUE Demo Company with 35 fictional employees and isolated per-visitor demo sessions
- [x] One-click HR Admin and Employee sign-in, secure role switching, exit demo, and role-based dashboards
- [x] End-to-end leave, claims, cash book, attendance, simulated GPS and sample payroll workflows
- [x] Super Admin demo access, activity, reset, module and private-link management
- [x] Validate permissions, tenant isolation, responsive layouts and preservation of customer workspaces — 49 tests plus real browser/API workflows in `docs/interactive-demo-qa.md`
- [x] Stage 1: shell, sidebar, dashboard, placeholder pages
- [x] Employee Management: 30 demo employees, add/edit/view, search, department filter, profiles, hierarchy, activate/deactivate
- [x] Onboarding: checklist + document checklist (fictional, no real IDs)
- [x] Attendance: daily register, 4 statuses, dept/location filters, history, correction with reason, integrations "Not Connected"
- [x] Leave: policies/balances, apply, approve/reject, calendar, overlap prevention
- [x] Shifts: 4 shifts, calendar + assignment, overlap warnings
- [x] Field Workforce + Skills: profiles, certs + expiry alerts, projects, allocation w/ deterministic ranking, conflict prevention w/ manager override
- [x] Dashboard derived from shared store
- [x] Payroll Preview: structures, allowances, deductions, net pay, monthly overview, payslip download, reports, illustrative disclaimer, role-gated
- [x] AI HR Assistant: "AI Workflow Simulation", rule-based policy answers + availability + conflicts + suggested actions, no auto-send
- [x] Relux Demo Mode guided tour + Reset Demo Data
- [x] End-to-end QA + truthful test report (do NOT publish until user approves)
## v2 platform (approved plan)
- [x] Phase 1 Foundation: Cloud enabled, email/Google/Lovable sign-in, 5 roles (first user = HR Admin), employee classification, audit log, 30 employees seeded in DB (module UIs still on browser store until later phases)
- [x] Phase 2 Attendance & LOP: shift settings, grace counter, server-time check-in/out, auto-closure, regularization, HR-approved LOP (feeds payroll), exception report + CSV
- [x] Phase 3 Leave: 2-day monthly credit expiring at month end, unpaid + statutory maternity tracked separately, backend approvals, unpaid leave feeds payroll
- [x] Employee ↔ account linking (HR on profile; auto-link by matching email at sign-up)
- [ ] Phase 4 Claims & Reimbursement
- [ ] Phase 5 Employee Cash Book
- [ ] Phase 6 Field Workforce & Geo
- [ ] Phase 7 Self-Service & Management Dashboard
## SaaS
- [ ] Public marketing site (features, solutions, pricing, contact sales, book demo, live demo, login); dashboard moved to /dashboard
- [ ] Role-based live demo (HR Admin, Employee, Technical Mgr, Finance Mgr, Field Exec, Management) behind lead capture; sales lead dashboard for Skapare staff only
- [ ] Multi-tenant: company workspaces + company codes, membership, migration & rollback plan
- [ ] Skapare Super Admin portal: onboarding, subscriptions, modules, user limits, renewals, billing, demos, support
- [ ] Cross-tenant isolation tests (UI + direct API)
- [ ] Sidebar regrouped (Overview, People, Finance & Payroll, Employee Experience, Administration) with collapsible groups, breadcrumbs, pending counters, role + module filtering; placeholder pages for Claims, Cash Book, Self-Service, Approvals, Documents, Announcements, Organization
- [ ] Claims & Reimbursements: Technical Mgr verify → Finance Mgr approve, attachments, comments, reject/resubmit, settle, audit history (per-company config)
- [ ] Employee Cash Book: configurable monthly advance (default ₹5,000), deductions, closing balance, carry-forward, top-up, returns, reconciliation, duplicate-claim block
- [x] Attendance policy per company (10:00, 15-min grace, 3 per cycle, regularization, proposed LOP, auto-close) — exists
- [x] Classifications Field Executive / WFH / Office + Manager role — exists
- [x] Monthly 2-day leave credit, statutory separate — exists, per company
- [x] GPS: browser check-in/out location, foreground tracking (watchPosition, server-checked shift window), geofences, live map, route/distance, site visits, exceptions, settings + diagnostics, retention
- [x] Android API ready at /api/public/mobile/v1/location (native app not built — stays Not Connected)
- [ ] Self-service: attendance, claims, cash book, leave, payslips, handbook
- [ ] Screenshot-protection settings (where supported) + watermark on sensitive docs
- [ ] Staging: preview = staging; publish only after approval
- [x] Subscription plans Essential / Professional / Field Pro (configurable): per-employee price, minimum billing, implementation fee, custom price, discount, cycle, active-employee limit, module permissions
- [x] Customer onboarding: company registration, HR Admin invite link, employee CSV import, logo, plan assignment, policy setup
- [x] Demo/trial expiry, trial conversion, renewal reminders (in-app list, no auto emails), billing reports
- [x] Super Admin dashboard: companies, active subs, licensed employees, MRR, ARR, pending renewals, leads
- [x] Manual activation only — no payment gateway until pricing/tax finalised
- [x] Backend entitlement enforcement (modules + employee limit + subscription status)

## Branding
- [x] Rebrand the existing product to WORKVUE with "Complete Workforce. One View.", uploaded Skapare crest and favicon; preserve all existing features and records.

## Customer onboarding v2 (approved plan)
- [x] Home: Customer Login / Register Your Company / Explore Live Demo; separate /staff-login for Skapare
- [x] Register Your Company → Pending Approval (public submit only, staff-only read)
- [x] Super Admin: registration requests (approve/reject), Active / Trial / Suspended lists, account status (Trial, Pending, Active, Expired, Suspended — blocks writes in DB), Enterprise plan
- [x] Invitation resend (new single-use link, old one invalid); forgot/reset password pages; customer login with company code + membership/status check + remember me
- [ ] Invitation & notification emails — blocked: needs a sender domain the user owns
- [ ] HR Admin self-serve employee invites/role assignment page; read-only demo users; full cross-company browser test with two customer accounts

## Cross-platform native field tracking
- [x] Secure Android/iPhone device registration/health, shift-bounded offline synchronization, organization GPS settings and Relux-only nine-hour configuration
- [x] Live dashboard filters, verified platform-specific device states, permission/attendance columns, summary counts and safe tracking report export
- [x] Capacitor Android/iOS preparation, native bridge contract, configuration fragments and both platforms' integration/testing instructions
- [x] Default target 3 minutes; new customers GPS disabled; existing customer configurations preserved
- [x] Rules tests and authenticated registration/permission/offline-sync/dashboard/report checks with temporary fictional employee; sample records removed
- [x] Android native plugin/background driver and Keystore sessions; fail-closed online tracking (no offline queue)
- [ ] Swift background driver and encrypted offline queue — blocked: requires iOS native implementation and Mac/Xcode/device testing; Android does not collect while offline
- [ ] Physical Android/iPhone locked-screen, permissions, exact shutdown behavior, OAuth and battery tests — blocked: requires Android Studio/real Android device and Mac/Xcode/signing/real iPhone

## Tenant isolation & subdomains (Nov 2026)
- [x] Fix hr@skaparegroup.com → Skapare Group HR Admin; remove default Relux assignment
- [x] Per-organization workspace data, no-membership error, cache clearing on logout/switch
- [x] Domain registry, hostname resolution, branded subdomain login, Super Admin Domain Management
- [ ] DNS + Lovable domain connection for admin/demo/skapare/relux subdomains (manual, needs DNS access)
- [ ] Confirm intended company for krish@skaparegroup.com (needs user answer)
- [ ] Extend Create Customer form with subdomain/logo/HR admin fields; per-customer holidays & branding UI

## Platform Super Admin portal (requested 2026-11-27)
- [ ] Modules: dashboard, customers, onboarding, subscriptions, licenses, domains, modules, billing, support, audit, settings
- [ ] Dashboard KPIs (customers, trial/demo, licenses, MRR/ARR, renewals, outstanding, tickets)
- [ ] Create/activate/suspend orgs; staff-only server auth; MFA for platform admins; audit logging
- [ ] No default access to customer payroll/employee records; ready for admin.skapare.app

## Customer subdomain routing (requested 2026-11-27)
- [ ] Verify registry statuses, hostname resolve, branded login "Powered by WORKVUE", post-login org check, safe error page
- [ ] Provide exact DNS/hosting steps per domain (no wildcard)

## Customer onboarding wizard (requested 2026-11-27)
- [ ] 10-step wizard: company/branding, subdomain, subscription, modules, HR Admin invite, policies, employee import/invites, DNS+HTTPS, validation, activation
- [ ] Empty workspace for new customers; onboarding status, activation details, welcome email (needs sender email domain); full audit trail

## Multi-tenant security phase (2026-11-27)
- [x] Audit, org slug, backup snapshot, Reporting Manager label, positive/negative authorization tests

## Subscription & license management (requested 2026-11-27)
- [ ] Plans Standard/Professional/Enterprise/Trial/Custom; implementation, per-employee, minimum, customization, AMC charges; monthly/quarterly/annual; GST; extra licenses; add-on charges; negotiated pricing per customer
- [ ] Start/expiry, renewal reminders, outstanding invoices, payment status, grace period, suspend/reactivate (data preserved), downloadable invoices, usage reports, controlled export/offboarding; never auto-delete

## Invitation repair (Dec 2026)
- [x] Correct schema-qualified cryptography; hashed single-use tokens, 48-hour expiry, duplicate prevention and audited revoke/regenerate
- [x] Replace invitation list with status table and safe notifications; preserve other company settings
- [x] Verify signed-in invitation creation/acceptance and tenant access; acceptance cannot silently transfer an existing account
- [ ] Automatic invitation emails and delivery verification — blocked until sender domain setup
- [x] Authorized transfer of hr@skaparegroup.com from SKAPARE to SKAPARE-IN; backed up membership, audited, verified dashboard and retained account

## Legal, privacy and India compliance framework (Dec 3 2026)
- [x] Thirteen draft public policies, footer links, sitemap and configurable legal identity
- [x] Versioned contractual acceptance, privacy acknowledgment and optional consent/withdrawal; draft acceptance denied
- [x] HR Compliance Centre: effective-dated parameter registers, calendar, confidential cases, privacy requests, audit and CSV registers
- [x] Platform Legal & Compliance: policy versions, agreements, subprocessors, incidents, retention settings and acceptance oversight
- [x] Security review, administrator MFA, GPS holiday/leave guards, automated real tenant tests and disposable signed-in browser verification
- [x] Implementation report: docs/legal-compliance-implementation.md; no publish
- [x] Confirmed contracting entity: Skapare IT Solutions Private Limited
- [ ] Legal review, registration/contact details, grievance/IC appointments and approved statutory formulas — blocked: legal/administrator evidence required
- [ ] Lovable-managed Trust Center — blocked: owner/admin must enable Publishing → Trust center; canonical routes are platform-owned
- [ ] Verified backup/restore program, independent staging sign-off and native-device privacy shutdown tests — blocked: approved recovery infrastructure, separate staging environment and physical Android/iPhone implementations/devices required

## Optional MFA (Dec 9 2026)
- [x] Replace global mandatory MFA with optional account security and explicit organization policy; retain factors, credentials and data
- [x] Align frontend and backend enforcement without changing roles, tenant isolation or session controls
- [x] Verify password login, existing-factor retention, organization policy, isolated subdomains and unauthorized access; 128 tests and six real-role browser logins pass; see docs/optional-mfa-qa.md
