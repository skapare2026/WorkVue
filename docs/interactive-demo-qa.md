# Interactive demo validation

Validated on 26 November 2026 in the live preview against the real backend.

## Automated checks
- TypeScript: clean.
- Unit/business-rule tests: 49 passed, including leave days, ₹5,000 advance arithmetic and safe CSV output.

## Browser and backend checks
- One-click Employee and HR Admin entry creates passwordless sessions with no permanent credentials in frontend source.
- Template contains 35 fictional employees, 420 attendance records, 35 sample payslips and 8 simulated route points.
- Employee checkout and fictional payslip download work.
- Employee submitted leave, a claim and an advance request; HR switched account and approved each one.
- Claim moved through simulated Technical Manager verification, Finance Manager approval and cash-book settlement.
- Cash arithmetic verified: ₹3,750 opening balance − ₹300 claim + ₹500 top-up = ₹3,950.
- Sample payroll processing and round-trip HR/Employee role switching preserve statuses.
- Employee direct API reads returned no customer companies or customer roles, only EMP001 demo profile data; HR actions and platform-staff status were denied.
- Direct `/super-admin` access is denied to demo users.
- A second visitor received a different pristine workspace with 35 employees and none of the first visitor's changes.
- Exit Demo returns to login and protected demo URLs require a new session.
- Mobile viewport 390px has no horizontal document overflow.
- Staff created a personalized private link, reset demo data, and opened the link in a fresh Employee session.

## Deliberate limitations
- All demo records are fictional. No real GPS, emails, SMS, payments or confidential document uploads occur.
- Android/iOS tracking remains Not Connected in the demo; route history is simulated.
- Payroll is illustrative, not statutory payroll.
- The additional per-network demo-start rate limit was skipped at the user's choice. Expiry and event-driven cleanup remain active.
- Expired demo workspaces and authentication aliases are cleaned when a demo starts or staff opens Demo Management, not by a continuously running scheduler.
- Nothing was published.
