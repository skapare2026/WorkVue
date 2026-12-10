# WORKVUE public legal and trust review — 4 December 2026

## Changes
- Consistent WORKVUE / Skapare Group branding, shared header/footer and Trust & Security navigation across all thirteen legal routes.
- Removed public draft banners, approval/development notes, blank-field placeholders and draft-focused search/social descriptions.
- Public page loader returns only approved, effective policy versions, selecting the newest eligible version per policy. Newer drafts never replace an approved version.
- All thirteen existing versions are drafts. Their policy bodies are no longer shown on customer-facing pages; a neutral document-availability message appears instead. Nothing was silently approved or converted into a binding agreement.
- Privacy and Cookie pages retain factual website-data and cookie information. The requested cloud infrastructure paragraph is included, without claiming Skapare owns third-party infrastructure.
- Dedicated Subprocessor Disclosure page names observed services: Lovable, Supabase, Google Fonts / optional Google sign-in and OpenStreetMap tiles. Purpose-specific privacy links remain disclosures, not promotional links. No locations, contract safeguards, compliance certification or complete approved inventory are invented.
- Required Lovable analytics disclosure/link and necessary-hosting-cookie description remain on privacy/cookie information. Visitor analytics and click tracking are enabled; no consent banner was identified. Analytics uses no cookies and does not identify visitors. Requirements vary by country and need review for the site's visitors.
- Existing registered company, office address, CIN, GSTIN, privacy, support and grievance fields are reused in Super Admin. Blank fields are omitted publicly. Effective date remains a per-version field; configurable last-updated date is stored within the existing policy body, requiring no new database fields.
- Customer Policy & Privacy hides draft entries; customer compliance notice no longer describes internal approval work.
- Published hosting badge was already hidden. No setting was changed. Existing “Continue with Lovable” is an actual optional authentication provider, not promotion; it remains to preserve authentication functionality.

## Preserved
No migrations, database writes, customer-record changes, authentication-provider changes, hosting/DNS changes, domain disconnects, tracking changes or publishing were performed. Existing private Super Admin drafts and approval evidence controls remain intact.

## Outstanding requirements
1. Approve exact policy versions with genuine legal evidence, effective date and the applicable customer agreement before publication. This review does not itself establish approved Privacy, Terms, DPA, Refund, Security or other binding policies.
2. Supply registered office address, CIN, GSTIN, privacy email, customer support email and grievance contact; currently blank. Confirmed entity remains Skapare IT Solutions Private Limited.
3. Verify provider legal entities, contracts, processing regions, transfer safeguards and change/objection process before making contractual commitments.
4. **Direct draft-read limitation:** the existing `policy_public_read` database permission permits anonymous/authenticated direct reads of draft versions. The public app loader and customer pages now exclude them, but full private storage requires a narrow permission change. This was not performed because the brief explicitly prohibits database changes; a separate approval question has been raised. No claim of database-level draft confidentiality is made.
5. Changes are saved for preview only and need explicit publishing approval to appear on the live custom domains.

## Verification
- Browser: all thirteen public legal routes returned 200, unique WORKVUE titles and social metadata; no internal approval/placeholders displayed and no runtime errors.
- Responsive checks: 810×557, 390×844 and 320×568; no horizontal overflow on Privacy and Subprocessor Disclosure; screenshots inspected.
- Marketing home, customer login, company-code login, staff sign-in and demo entry were reviewed signed-out. Signed-in Super Admin identity/date saving and live custom-domain sessions were not exercised, because this task prohibits database/customer/auth changes.
- Focused tests: seventeen passing publication/compliance tests, including draft exclusion, effective dates, approved-version selection and configurable document dates.
- Preview build: clean after edits.

- Regression suite: 99 tests passed across 15 non-database test files; database integration tests were not run to avoid writing disposable records.
