# Optional MFA verification — 9 December 2026

## Delivered
- No globally mandatory MFA for any role. Password sign-in reaches the authorized dashboard; authenticator enrollment is not a prerequisite.
- Existing verified authenticator factors and recovery codes remain intact. No production account password, membership, employee, payroll or existing organization setting was changed.
- Account Settings → Security exposes optional enrollment, verification/recovery, recovery-code generation and authenticator removal. Actual authenticator verification remains necessary to manage verified factors and issue recovery codes.
- Authorized organization HR administrators can enable an organization-wide requirement, off by default. The pre-existing employee-only option remains intact. Policy changes are audited; employees and other unauthorized roles cannot change it.
- Platform staff authorization is independent of customer organization policy. Staff roster checks still run before privileged access; MFA policy does not grant roles or customer-data access.
- Company-scoped database reads/writes, role helpers and server operations enforce explicitly enabled organization requirements. Tenant boundaries, suspended-company protections, subscriptions, password controls, sessions and verification rate limits remain in place.

## Migration
Two additive migrations add the organization requirement and align existing assurance checks with that explicit policy. They retain all authenticator factors, recovery records, company rows and credentials. Existing accounts can continue with their current password; their authenticator can be verified voluntarily from Security. No bulk unenrollment or password reset is used. The existing employee-only setting is preserved, not silently reset.

## Verification
- Full suite: **128 passing tests in 21 files**, including real database checks.
- Existing-factor test: enrolled a disposable HR authenticator, verified it, signed out and signed back in with password. The session was aal1, HR authorization worked, the requirement was false and the same verified factor remained.
- Explicit organization requirement: HR and employee policy checks deny unverified access after enabling it; HR cannot disable the policy until verifying the authenticator. Verification then permits disabling it.
- Employee cannot configure organization policy. Existing cross-company, suspended-company, entitlement and private legal-data tests remain passing.
- Browser-tested actual password login for disposable Super Admin, HR Admin, Finance Manager, Technical Manager, Reporting Manager and Employee accounts. Every account reached its authorized dashboard without the enrollment or verification screen.
- Organization Admin uses the existing HR administrator permission model; no new role or privilege was invented.
- Customer logins used a verified, disposable company subdomain. Super Admin used the admin hostname. The preview ran behind a temporary local hostname proxy; no hosting or DNS settings changed. Hostnames were retained through sign-in/navigation.
- Optional MFA entry and organization policy were visible in Security.
- Employee staff-login attempt was rejected. Direct customer requests could not read another company or claim platform staff status.
- Zero browser page errors in the completed six-role run. Latest preview build: OK.
- All temporary companies, employees, memberships, domain mappings and accounts were removed; original company and employee counts were unchanged.

## Limits
- Live published custom-domain sign-in was not re-tested; the frontend has not been published.
- Existing users' own passwords/authenticators were not used or modified.
- Recovery and verification rate-limit implementations were retained; their pure-rule tests pass. This change did not repeat the full lost-device browser recovery workflow.
- Existing email-delivery and legal-review follow-ups are unrelated and unchanged.
