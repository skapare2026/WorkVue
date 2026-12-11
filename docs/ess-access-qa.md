# Employee Self-Service access verification — December 11, 2026

## Implemented behavior

- Employee password sign-in resolves organization membership from `user_roles`; employee-only accounts land on `/self-service`. No company code or default organization is stored in the app.
- HR can create a new employee with a secure 48-hour, single-use activation link, resend an invitation, and activate or deactivate ESS from Employees → ESS Access Management.
- Accepting an employee invitation grants only the invited organization's `employee` role and links the matching unlinked employee record by company and normalized email. It refuses other organizations, mismatched email addresses, ambiguous duplicates and deactivated employees.
- Deactivation sets a separate ESS access timestamp; it does not delete or deactivate the employee, membership, payroll or historical records. The existing employee-status safeguards remain unchanged.
- The authenticated shell rechecks ESS access on navigation, focus and every 30 seconds. Database membership helpers reject deactivated employees for ordinary organization data. Reactivation restores access without recreating accounts.
- Employee-only users see attendance, leave, payroll, claims, cash book and notifications; staff navigation and the settings screen remain restricted. GPS status now distinguishes missing hardware, disabled location services, missing permission and foreground-only access.
- Push registration already used active organization membership. Push sending now also excludes deactivated employee accounts while retaining active HR recipients.

## Real-backend tests

`src/test/ess-access-db.integration.test.ts` uses disposable companies/users and cleans them up:

1. Invitation acceptance creates exactly one membership, links the employee and resolves own ESS access and profile.
2. Deactivation immediately blocks the employee's company data and own profile, and revokes a pending invitation; reactivation restores both without changing the employee's active employment status.
3. HR-only activation controls deny employee and cross-company callers, and prevent HR self-deactivation.
4. Employee and HR cannot read or punch into another company.

## Signed-in browser verification

Using a disposable production-schema company and two temporary fictional accounts:

- HR created and copied a secure activation link from ESS Access Management.
- The employee accepted it in a fresh browser, reached the mobile ESS dashboard and saw only employee navigation.
- HR deactivated access; the employee's already-open session changed to the deactivated gate without creating a new account.
- HR reactivated access; the employee's existing session returned to ESS.
- HR added another employee from the employee dialog and received one activation link; the employee appeared once in the access table.
- No browser page errors occurred in the main HR → invitation → employee → deactivate → reactivate flow.

The forgot-password form rejects the reserved `example.com` test domain, as intended by the email provider. The reset form renders its recovery state, but a delivered email and inbox reset link were not verified. Invitation emails are not sent automatically; links must be shared through an HR-approved channel.

## Android and deployment limits

- The hosted shell means web changes reach an installed Android app only after an owner-approved publish. Nothing was published during this work.
- `WorkvueLocationPlugin.java` changed to report actual GPS hardware and location-service state, so a **new APK is required** for that native change. The previous build #9 APK does not contain it.
- No physical Android device was connected. Native GPS, camera, background tracking, push delivery and the complete login workflow on the APK remain unverified.
- Temporary browser fixtures must be removed after verification; no existing customer company or employee record was edited.
