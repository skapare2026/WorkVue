# Multi-tenant fix & customer subdomains (Nov 2026)

## Root cause (hr@skaparegroup.com saw Relux)
1. The sign-up trigger `handle_new_user` put **every** new account into the Relux demo company (`a0000000-…0001`).
2. The workspace screens read a single browser sample store seeded with Relux employees for every signed-in user.

## Changes
- `handle_new_user` no longer assigns any company; membership only via approved registration or invitation.
- Created **Skapare Group** (code `SKAPARE`, Professional, active, 0 employees); moved hr@skaparegroup.com there as HR Admin. Old membership backed up in `tenant_fix_backup` (staff-read only). No records deleted.
- Browser store is now per organization; real customers start empty and their employee list mirrors the database (RLS-scoped). Sample data only for demo organizations.
- No membership → "Account configuration error" (never a fallback company). Logout/account switch clears query cache and organization data.
- `company_domains` registry (Pending Configuration / Pending Verification / Active / Failed / Suspended), reserved names blocked, unique subdomains, Active refused until DNS + HTTPS recorded. `resolve_tenant_host` exposes only name/logo for Active domains.
- Hostname routing: `admin.` → staff login, `demo.` → demo, `<customer>.` → branded login with membership check; workspace denies a user whose organization differs from the address; unknown/unverified/reserved addresses show "Workspace not available".
- Super Admin → Domain Management tab with DNS steps.

## Test results
- hr@skaparegroup.com (browser): dashboard, employees, payroll show Skapare Group, no Relux, no sample data; sign-out returns to /auth; direct /employees after logout redirects to /auth.
- Database as Skapare HR: sees 1 company, 0 Relux employees/claims/attendance/leave/cash book/locations; Relux company code → not_member; insert into Relux employees blocked by RLS; updates affect 0 rows.
- Domain registry: reserved, duplicate and unverified-Active blocked; pending/unknown hosts resolve to no company.
- 60 unit tests pass (6 new for hostname rules).

## Not verified / pending manual steps
- Subdomains could not be opened in the sandbox browser (dev server allows only its own host); hostname logic is unit-tested and DB-tested only.
- DNS: for each of admin, demo, skapare, relux add the subdomain in Lovable → Domains and the A + `_lovable.<sub>` TXT records at the skapare.app DNS provider; then mark DNS/HTTPS verified in Super Admin.
- Add each `https://<sub>.skapare.app` to allowed auth redirect URLs before using password reset / Google sign-in there.
- krish@skaparegroup.com is still an Employee in Relux (Demo) from the same old trigger — left unchanged; confirm the intended company.
- Customer logo upload, per-customer holidays/branding UI and the full Create Customer form with subdomain field are not yet extended.
