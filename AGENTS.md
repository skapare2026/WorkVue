<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

## Skapare HRMS architecture
- All demo data lives in one browser store (`src/lib/hr-store.ts`, localStorage + useSyncExternalStore); every page and dashboard card must derive from it — never hardcode counts.
- Business rules (leave overlap/balance, shift overlap, field ranking, payroll math) live as pure functions in `src/lib/hr-logic.ts` with tests in `src/test/hr-logic.test.ts`; keep UI free of rule logic.
- The HR assistant is rule-based (`src/lib/assistant.ts`); it must stay labelled "AI Workflow Simulation" unless a real model is integrated.
- Attendance, regularization, LOP and shift policy live in the backend (`src/lib/attendance-db.ts`); status/grace/LOP are evaluated client-side by pure `evaluateMonth`/`proposeLop` in hr-logic so every page (dashboard, reports, profile, payroll) shares one rule set.
- Check-in/out only through the `attendance_punch_geo` database function (server IST time, self-or-staff check); never let clients write check-in times directly.
- Leave requests/policy live in the backend (`src/lib/leave-db.ts`); `LeaveSync` mirrors them into the browser store so field allocation, attendance and the assistant keep reading `st.leaves`. Write leave only to the backend.
- Employee↔account links change only via `link_employee_account` (HR-only) or the sign-up email auto-link trigger.
- Subscription entitlements are enforced in the database (`company_entitled` restrictive INSERT policies, employee-limit and attendance triggers); menus only mirror them. Billing maths lives in `src/lib/billing.ts` (tested) — why: hidden menus are not security.
- Users join a customer company only via token invitations (`accept_invitation`, email must match); no payment gateway — invoices are recorded manually.
- Location data is written only through `attendance_punch_geo` / `record_location` (own employee, active session, shift window, interval checked in DB); reads gated by `can_view_location` (HR, direct manager, self). Why: clients must not fabricate or over-collect locations.

- Reuse `BrandCrest` for the product logo; keep storage keys, API names and tenant records unchanged when rebranding so existing sessions and data survive.
- Native GPS uses the optional cross-platform `WorkvueLocation` Capacitor bridge and authenticated device/session RPCs; keep browser fallback independent because the hosted app must work before Android/iOS native services are implemented.
- Native offline batches retain original capture times and stable record IDs, validated against the original tenant-owned attendance window; receipt timestamps cannot authorize outside-hours collection.
- Interactive sales demos use dedicated `demo_*` tables, per-visitor workspaces and passwordless HR/Employee accounts; demo authorization is enforced by `demo_context` and `demo_perform_action`, never by the legacy Relux browser store. Why: visitors must not share edits or reach customer records.
- Organization comes only from the verified `user_roles` membership; no default company, and the browser store is bound per organization (`bindTenant`) with sample data only for demo orgs. Why: a default-company trigger once leaked Relux into a real customer.
- Hostname tenant routing (`src/lib/tenant-host.ts`, `HostGate`) is branding/UX only; `company_domains` + `resolve_tenant_host` expose only Active domains, and RLS remains the authorization.
- Real-company employees are written to the database (`src/lib/employees-db.ts`, IDs from `next_employee_id` as <SLUG>-NNN because employees.id is globally unique); the browser store only mirrors them via EmployeeSync. Why: store-only saves were overwritten by the DB sync and never persisted.
- Company lifecycle (archive/restore/delete/reset demo) runs only through staff-checked server functions in `src/lib/company-admin.functions.ts`; rules in `src/lib/company-lifecycle.ts` (tested); deletion via service-role-only `platform_delete_company`, audited in `platform_audit` (no FK so it survives deletion). Why: irreversible actions must be server-authorized and traceable.
- Company deletion dialog: bounded scroll body, fixed header/footer; success only after confirmed server response.
- The Platform Super Admin console (`/super-admin`) renders in its own `PlatformShell` (sections in `src/lib/platform-nav.ts`, `?section=`), never the customer sidebar, and never binds a customer tenant. Why: staff who also belong to a customer must not see that customer's branding or data by default.
- Super Admin "Access Customer Workspace" is an audited, read-only aggregate view (`supportWorkspaceAccess`, reason required, enter/exit logged in `platform_audit`), held only in memory; no impersonation and no employee personal/salary/location records.
- Invitations use schema-qualified cryptography, hash-only persistence, and authorized lifecycle RPCs; raw links stay only in dialog memory and must be regenerated when lost, because stored invitation records must not be reusable credentials.

- Legal policies use versioned records and public leaf routes; approvals require explicit evidence, while acknowledgments are immutable and company-scoped — why: draft notices must not be mistaken for binding acceptance.
- Compliance changes use verified membership and organization MFA policy; POSH/grievance content is restricted to the submitter and explicitly appointed company officers, not default HR or platform access — why: sensitive reports need least privilege.
- Company exports need fresh customer HR authorization under organization MFA policy; public legal identity = provider contacts only — why: platform membership ≠ customer-data permission.
- 2FA codes verify only via server `verifyAuthenticatorCode` (logged, rate-limited); recovery codes hash-only; MFA is optional by default; role helpers and server operations enforce explicit organization requirements — why: one policy must govern UI and database.
- Suspended/archived company rows are unreadable (`member_company_active`); UI reads status via `my_company_status` — why: suspension cuts data access.
- Location-exception AI summaries: HR-only server fn `summarizeLocationExceptions`; only non-identifying facts (`exceptionFacts`) go to the model — why: no names/coordinates leave the app.
- Native cloud builds use Codemagic and scripts/cloud-android.sh with a hosted Capacitor shell; never package SSR output or deploy the website/database during a mobile build, and require protected signing variables for release artifacts — why: native packaging must not disrupt production or expose credentials.
- iOS native bridge lives in existing `ios/App/App/SceneDelegate.swift`/`AppDelegate.swift` (no new Xcode file refs) and mirrors Android's fail-closed, server-authorized tracking; Firebase code is behind `canImport` — why: the project can't be compiled here and must still build without Firebase.
- The public Android download link renders only from a release that passes `verifiedRelease` in `src/lib/android-release.ts` (HTTPS .apk, SHA-256, device-verified date); keep `ANDROID_RELEASE` null until then — why: never show an unverified or fake APK link.
- iOS cloud builds use `scripts/cloud-ios.sh` with `ios-unsigned` (compile check) and `ios-testflight` (TestFlight only, never App Store); plist validated by `scripts/validate-ios-firebase.mjs` — why: same fail-closed, credential-free rules as Android.
