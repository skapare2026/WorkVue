# WORKVUE multi-tenant workspace resolution — 8 December 2026

## Root cause

The reported address, `hr.skapare.app`, was an Active registry entry linked to the archived **Skapare Group** company (`SKAPARE`). The active **Skapare Corporate Solutions Private Limited** company (`SKAPARE-IN`) had no domain mapping. The public resolver therefore returned no active organization and HostGate displayed “Workspace not available.”

Super Admin approval created the company, subscription, default policies and HR invitation, but did not create a `company_domains` row. Approved registration rows also had no linked company ID. RPC failures and genuine unavailable-workspace states shared the same generic error.

## Repair and data preservation

- Backed up the two affected companies, two domain rows and two registration rows in the service-role-only `workspace_mapping_backup_20261208` table before changing them.
- Reassigned only `hr.skapare.app` from the archived Skapare Group to active Skapare Corporate Solutions. Existing DNS and HTTPS verification timestamps were retained because the hosting address itself remains connected.
- Set the active company's slug to `skapare-in` and linked the two approved Skapare registration records to their respective companies.
- Kept the archived company, its employees and all other customer records. No organization was deleted or reset.
- Post-test counts match the pre-change counts:
  - Relux Electric (Demo): 30 employees, 1,169 attendance records, 8 leave requests.
  - Skapare Corporate Solutions (`SKAPARE-IN`): 4 employees, 0 attendance records, 0 leave requests.
  - Archived Skapare Group (`SKAPARE`): 2 employees, 0 attendance records, 0 leave requests.

## Implemented behavior

### Routing and organization verification

- Apex and `www` remain the marketing website; `www` keeps its canonical apex redirect.
- `admin.skapare.app` remains the staff portal and requires platform-staff authentication plus administrator second-factor verification for protected controls.
- `demo.skapare.app` remains the isolated demo environment and does not require customer organization verification.
- Customer hosts require an Active registry row and an active/trial, non-archived company before branding or sign-in is exposed.
- Tenant password login now checks company membership and company lifecycle through `check_company_login` on both subdomain and company-code paths.
- The authenticated layout also denies pending, suspended, expired, cancelled and archived organizations on direct entry. Platform staff and verified demo sessions retain their independent shells.
- Workspace Finder now requires both Active domain status and a resolved company, and handles registry errors separately.

### Approval-time provisioning

- Customer creation calls the server-authorized `provision_company_workspace` database function.
- A safe subdomain can be supplied or derived from the company code. Reserved names are rejected and collisions receive an atomic numeric suffix.
- The new mapping starts as **Pending DNS Configuration**; the function never fabricates DNS or HTTPS verification.
- Approval returns the unique customer login URL. The Super Admin UI displays the URL, its setup status, the single-use 48-hour HR activation link, copyable instructions and a draft-email action.
- Registration-update errors are checked instead of being silently ignored.
- Automatic email is not claimed or sent because no sender domain is configured.

### Errors and diagnostics

Specific safe screens now cover invalid/reserved subdomains, pending approval, pending DNS configuration, pending verification, failed verification, suspended workspace, inactive organization and inactive subscription. Every screen offers `support@skaparegroup.com`; registry lookup failures offer a retry.

The resolver records aggregated hostname/reason/occurrence diagnostics. No passwords, tokens, query strings or customer records are logged. Only platform staff with second-factor verification can read the diagnostics through RLS. An inactive subscription on an otherwise active workspace remains a warning/read-only state rather than a new login block, preserving the existing subscription-banner behavior.

## Domain-wise verification

| Address | Result |
|---|---|
| `skapare.app` | Marketing website loaded; no page errors. |
| `www.skapare.app` | Marketing website loaded and canonicalized to apex. |
| `admin.skapare.app` | Staff login loaded. Signed-in Super Admin reached the required authenticator screen; protected registry content was not opened without the authenticator. |
| `demo.skapare.app` | Dedicated role-based demo entry loaded without customer organization verification. |
| `hr.skapare.app` | **Live address verified:** old error gone; redirects to the correct Skapare Corporate Solutions login. Preview login also passed. |
| `relux.skapare.app` | Correctly shows “Workspace setup in progress” because its existing registry row is still Pending DNS Configuration. No DNS or customer status was changed. |
| `unknown.skapare.app` | Correctly shows “Workspace not found” with support contact and logs an aggregated invalid-subdomain diagnostic. |

## Authentication and isolation checks

Using a disposable active customer workspace and two temporary confirmed accounts:

- HR Admin password login reached the signed-in dashboard for the correct company.
- HR sign-out returned to the same customer host's login page.
- Employee password login reached the correct company and opened the linked fictional employee's self-service profile.
- HR and Employee accounts attempting to open `hr.skapare.app` were denied because their membership belonged to the disposable company.
- No browser page errors occurred in the completed HR/employee runs.
- The disposable workspace, memberships, fictional employee, diagnostics and both temporary auth accounts were removed after testing.

## Automated verification

- `bunx vitest run --maxWorkers=2`: **18 files, 111 tests passed**.
- Real database tests cover unique pending provisioning, activation only after DNS/HTTPS verification, archived-company denial, unknown-host aggregation and the exact `hr.skapare.app` → `SKAPARE-IN` mapping.
- `oj typecheck -b --noEmit`: passed.
- Latest preview build: OK.

## Remaining external steps

1. Configure a WORKVUE sender domain before enabling automatic workspace-ready activation emails. Until then, Super Admin must review and send the provided instructions manually.
2. Complete the administrator's authenticator step to inspect the protected Domain Management diagnostics in a browser.
3. Each future customer subdomain still needs manual Lovable hosting connection, DNS records, HTTPS issuance, registry verification and auth redirect allowlisting. No wildcard provisioning or DNS changes were made.
4. Publish only with the user's explicit approval. Nothing was published during this repair.
