# WORKVUE legal, privacy and India compliance implementation

**Date:** 3 December 2026. **Status:** draft operational framework, not legal certification or production-readiness approval.

## Delivered
- Thirteen public policy pages: Privacy, Terms, Subscription/Billing, Refund/Cancellation, Cookies, Data Processing, GPS Privacy, Retention/Deletion, Security, SLA, Acceptable Use, Subprocessors and Grievance. Every page has its own metadata, footer link and sitemap entry. All initial versions remain drafts.
- Contracting entity **Skapare IT Solutions Private Limited**, confirmed by the user. Registered address, CIN, GSTIN, privacy/support emails and grievance officer are intentionally unset, configurable in Super Admin → Legal & Compliance.
- Policy version creation, exact stored text, approval evidence/effective date, immutable approved versions, customer contractual acceptance, privacy acknowledgment, separate optional consent/withdrawal, authenticated user/company/timestamp and audit reference. Draft policies cannot be accepted.
- HR Compliance Centre: effective-dated jurisdiction-specific PF, ESI, professional tax, LWF, salary TDS, gratuity, bonus, minimum wage, working-hours/overtime/holiday/leave parameter registers; reviewed/unverified status and reference; calendar reminders and completion; holidays; CSV configuration/acknowledgment/audit registers.
- Employee Policy & Privacy: privacy requests, confidential POSH/grievance submission, status and response. Confidential content is readable only by its submitter and explicitly appointed company case officers with MFA. HR and platform staff have no default confidential-report access. Case-officer appointment validates same-company membership.
- Platform Legal & Compliance: verified legal identity, policy versions, private customer agreement references, incident register, customer retention proposals/legal holds, verified public subprocessor disclosures, de-identified company acceptance oversight, and metadata-only export/deletion request oversight linked to existing company controls.
- TOTP administrator enrollment/challenge and AAL2 server validation. Existing platform privileged-client helpers and direct database administration require second-factor verification. HR statutory changes, reminders, case appointments and request reviews require AAL2.
- Holiday/approved-leave location insertion guard and event-driven session closure. Browser/native controller checks privacy eligibility every 30 seconds, stops on logout or lost eligibility, and shows a location-session indicator. Existing authorized working-hour and offline capture-window validation remain in place. Existing HR-approved attendance regularization and LOP rules are retained; no GPS-only automatic salary deduction was added.
- Attendance/leave policy entitlement checks and authorized automatic past-shift closure, addressing findings identified by the requested security review.
- Existing company archive/restore/export/delete controls retained; configured legal holds block deletion before file removal. Sensitive platform exports require company HR authorization in Policy & Privacy, valid for 24 hours. No automatic expiry deletion.

## Database changes
- `0035_legal_compliance_framework.sql`: additive legal identity, versions, immutable acknowledgment history, statutory parameters/tasks, privacy requests, confidential reports/officers, audit, holidays, private agreements/incidents/retention and public approved disclosures. Explicit GRANTs and RLS on all new public tables.
- `0036_compliance_guards_and_draft_versions.sql`: thirteen initial draft versions; validation, appointment and acknowledgment helpers; GPS privacy/session guards.
- `0037_compliance_security_hardening.sql`: safe public policy column grants, MFA enforcement, entitlement/automatic-shift fixes, report immutability, and legal holds.
- `0038_compliance_active_workspace_and_export_authorization.sql`: active-production access, approved-policy evidence, consent withdrawal and explicit MFA-verified customer HR export approval. Sensitive platform exports require a fresh (24-hour) HR authorization.
- `0039_prevent_forged_export_approvals.sql`: prevents forged export authorization on request submission.
- Initial draft texts were populated as data updates, not customer modifications. User-confirmed identity changed only the new legal-settings row.
- No existing employee, customer, attendance, subscription, domain or invitation record was deleted or overwritten. Test-company data was isolated and removed.

## Verification
- Full regression suite: **95 tests passed** across 15 test files, including real database integration tests with independently created disposable users/companies.
- Concrete database tests: HR writes allowed after MFA, rejected before MFA; cross-company read returns zero; modified company-ID write rejected; HR cannot read another submitter’s confidential report without appointment; draft acceptance rejected; legal approval references denied through public Data API; forged export approval rejected and explicit MFA-verified HR authorization allowed.
- Public browser tests: all 13 policy pages return 200, render correct headings and draft status; desktop/mobile screenshots; no runtime errors or horizontal overflow.
- Real platform user: signed-in administrator second-factor gate verified; no customer branding in platform portal.
- Disposable registered HR account: privacy request/confidential report submitted and read back through UI; TOTP enrolled/verified; statutory parameters saved/read back; calendar task added/completed; mobile view verified; temporary factor removed.
- Disposable platform account: MFA-protected Legal & Compliance, confirmed legal identity, policy editor and company agreement saved/read back; 810×557 tablet layout verified; no runtime errors.
- Disposable companies/accounts, temporary platform membership, reports, requests, tasks, parameters, agreement and factors removed. Database check confirms none remains.
- Preview compilation is clean. No publish was performed.

## Security scan interpretation
The basic scan initially passed. Deep review identified shift-policy/leave-policy entitlement gaps and automatic attendance closure without entitlement; those paths were hardened. The remaining basic warning concerns publicly readable legal contact emails. This is intentional: the singleton contains public provider contact/registration details only, never employee email addresses. Do not put personal/internal contacts in these fields. No finding was ignored. The deep scan ran before this turn’s final changes and is not a certification of the new framework.

## Legal and operational review still required
1. Counsel must approve every policy’s legal bases, rights, India DPDP applicability, employment/POSH requirements, contractual liability, refunds, governing law, tax handling and timelines. No GDPR, SOC 2, ISO, HIPAA or other compliance/certification claim is made.
2. Administrator must provide registration details, public privacy/support contacts, grievance officer/qualified Internal Committee and approved subprocessors/contracts. Entity confirmation does not approve policy text.
3. Statutory formula engine, statutory filing integrations and official state-specific register formats are **not implemented**. Configuration registers are not statutory filings or verified payroll computations. Current payroll remains illustrative.
4. Uptime targets, SLA credits, response commitments, incident escalation/notification schedules and recovery objectives remain unset until approved. Incident logging is not an incident-response service.
5. Secure backups, encrypted archive delivery, full restore jobs and a tested backup/recovery program are **not implemented or verified**. Existing archive restore is account lifecycle restoration, not a database backup restore. Obtain approved backup/recovery procedures before deployment.
6. Retention settings record proposals/legal holds; they do not schedule record deletion. Per-record statutory retention schedules, legal exception review and verified backup deletion need implementation after approval. GPS retains its existing company-specific configuration.
7. In-app calendar reminders exist; email/SMS scheduling is not added. Email sender-domain setup remains required for automated emails.
8. Native Android/iPhone drivers, locked-screen behavior and physical-device shutdown/holiday/leave tests remain unverified; browser is foreground-only. An app wrapper alone is not proof of native tracking operation.
9. Generic demo Compliance Centre is deliberately not enabled; no real personal documents should be collected in demos.
10. Lovable owns the canonical Trust Center at `/.well-known/trust.html` and `/.well-known/trust.json`. It is available but currently disabled. A project/workspace owner or admin must enable Project Settings → General → Publishing → Trust center. No app-owned `/trust` or imitation of platform evidence was created, and no unavailable canonical URL was linked.
11. This project shares its backend between preview and published app. Browser verification used preview and isolated disposable data, but additive migrations applied to the shared backend immediately. An independent staging backend was not created; complete staging/recovery/security sign-off remains required before production deployment.
12. Audit records omit confidential complaint content. General audit must never be used to infer confidential incident details. A second-factor challenge does not replace staff membership or tenant authorization.

## Release decision
Do not publish until the owner approves and unresolved legal, statutory, recovery and native-device requirements are accepted or completed. WORKVUE is **not marked legally compliant or fully production-ready** by this delivery.
