# WORKVUE universal branding and pricing upgrade — QA

Date: 2026-11-26 (UTC)

## Scope delivered

### Public pages
- **Home (`/`)**: removed the electrical/EV/field-service restriction and old tagline; added universal positioning, the approved product description and cross-industry messaging.
- **Solutions (`/solutions`)**: replaced customer-origin positioning with IT, manufacturing, engineering, healthcare, retail, construction, oil and gas, logistics, staffing, professional services and other-industry solutions.
- **Pricing (`/pricing`)**: Essential ₹149 annual / ₹179 monthly; Professional ₹249 annual / ₹299 monthly with Recommended highlight; Enterprise Custom Pricing. Added annual/monthly toggle, minimum commitments, employee calculator, add-ons, comparison matrix, implementation terms and commercial disclaimers.
- **Contact (`/contact`)**: added Enterprise and add-on enquiry forms with company/contact details, industry, country, workforce counts, current HRMS, modules, customization, preferred demo date and comments. References are shown only after a successful backend insert.
- **Common login (`/auth`)**: universal HRMS & Workforce Management presentation, work email/password sign-in, forgot password, independent HR Administrator and Employee demos, and Request Personalized Demo.
- **Registration (`/register`)**: public plan choices now Essential, Professional and Enterprise; legacy Field Pro records remain supported internally.
- **Shared marketing header/footer and metadata**: WORKVUE — Powered by Skapare Group; Smarter HR. Connected Workforce. Better Business.; India | USA | UAE.

### Authenticated and demo experiences
- Organization dashboard, settings and sample payslip now derive organization naming from the signed-in company rather than hardcoding Relux Electric.
- Generic guided-tour, employee-email placeholder and simulated-assistant wording use WORKVUE rather than Relux.
- Interactive demos continue to use isolated WORKVUE Demo Company workspaces with 35 fictional employees.
- Fixed demo role switching so changing from HR Administrator to Employee performs a full session reload; stale HR dashboard data no longer remains visible.
- Fixed small-screen marketing-header overflow and validated the pricing calculator at 390px.

### Super Admin
- Plan Pricing controls annual/monthly rates, billing minimums, implementation charges, employee limits, modules, public features, visibility, Recommended status, promotional offers, volume discounts and disclaimers.
- Premium Add-ons controls names, descriptions, icons, display order and public visibility.
- Quotations provides staff-only enquiry detail and confidential customer quotation editing for recurring charges, customization, implementation, discounts, contract duration, validity, payment/tax terms and feature availability.
- Fixed new-quotation creation so an empty browser ID is not sent as an invalid UUID.

## Database changes

Migration: `0023_universal_public_pricing_and_quotations.sql`
- Extended `subscription_plans` with separate public annual/monthly rates and minimums, public features/presentation, promotions, volume discounts and disclaimers. Existing internal entitlements and customer subscription overrides remain intact.
- Added `premium_addons`; only authorized Skapare staff can read or manage it through authenticated data access. The public server function returns only visible, explicitly selected safe fields.
- Extended `demo_leads` with quote requirements and generated enquiry references; staff-only read/update policies remain in force.
- Added `customer_quotations` with staff-only RLS. Negotiated commercial terms are never selected by the public pricing function.
- Sequence execution is restricted to the service role used by validated server functions.

## Verification completed

- TypeScript check passed.
- Pricing unit tests cover ₹149/₹179 and ₹249/₹299 rates, ₹3,999/₹4,799 and ₹6,999/₹8,399 minimums, annual multiplication and Enterprise no-automatic-price behavior.
- Browser checks passed for universal home content, absence of public Relux branding, annual/monthly cards, 50-employee Professional monthly calculation (₹14,950), custom quote reference generation and premium add-on enquiry generation.
- Browser checks passed for HR Administrator entry, WORKVUE Demo Company naming, secure switch to Employee / Arjun self-service, and no browser page errors.
- Mobile checks passed at 390px for pricing/calculator and common login with no document-level horizontal overflow. The comparison table retains its own intentional horizontal scroll container.
- Signed-in staff checks passed for plan values, add-ons, enquiry visibility, quotation editor, saving unchanged approved Essential pricing and creating a confidential quotation.
- Database read-back confirmed Relux Electric (Demo), code RELUX-DEMO, remains active with its original 30 employee records.
- Fictional Northstar QA enquiries and quotation were deleted after validation. Temporary interactive demo sessions expire through the existing demo lifecycle.

## Truthful limitations / pending implementation

- Native Android/iOS background GPS and locked-screen behavior remain subject to native implementation, integration testing and physical-device verification. Public copy states this qualification.
- AI-powered HR is presented as planned/custom; the current assistant remains an AI Workflow Simulation.
- Payroll preview remains illustrative, not a statutory payroll engine.
- No payment gateway, automatic email, SMS, salary payment or real GPS was added.
- Nothing was published.
