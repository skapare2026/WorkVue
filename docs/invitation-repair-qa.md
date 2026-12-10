# Invitation repair verification — 2 December 2026

## Completed
- Confirmed pgcrypto is already installed in `extensions`. The failing `resend_invitation` function had a public-only search path and unqualified `gen_random_bytes`; repaired with `extensions.gen_random_bytes`.
- Migration 0033 adds hash-only token persistence and retained revocation history. Existing links are hashed without invalidating their raw URLs; accepted accounts remain unchanged. Duplicate pending links were retained as revoked history, not deleted.
- New and regenerated invitations use 24 cryptographically random bytes and a 48-hour expiry. Creation is serialized per company/email/role to prevent concurrent duplicates. Authenticated direct insertion/deletion is denied; lifecycle RPCs authorize and audit changes.
- Overview no longer returns token or hash fields. Copy uses only a newly issued link held in dialog memory; lost links require regeneration. Existing invitation expiry dates are preserved until regeneration.
- Acceptance checks email verification, exact invited email, expiry, revocation, single use, active company and membership; it does not silently delete or transfer another company's membership.
- User explicitly authorized transferring `hr@skaparegroup.com` from SKAPARE to SKAPARE-IN. Original membership was backed up in `tenant_fix_backup`; the same user account and password were preserved; transfer recorded in `platform_audit`. No linked employee needed moving.

## Browser and database verification
- Signed in as the real Super Admin; opened Companies → SKAPARE-IN → Manage Subscription → Invites & import.
- Duplicate HR Admin invitation rejected with a friendly notification.
- Regenerated the HR invitation and copied its new link; database confirmed the repaired cryptography and zero stored raw tokens.
- Signed in as the invited HR Administrator, accepted the link, and reached the SKAPARE-IN dashboard. Reopening the link was rejected. Database confirmed accepted status and HR Admin membership solely in SKAPARE-IN.
- HR's authenticated database reads returned no old-company employees; cross-company invitation creation was denied.
- Disposable invitation: created through the UI, listed, revoked, revoked-link rejection, expiry status, regeneration, and expired-link rejection verified. Disposable unaccepted invitation removed afterwards; audit history retained.
- Checked 1280×1800, 810×517 and 390×844. Dialog and form fit; wide table scrolls horizontally. No browser runtime errors in the completed central flows.
- All 82 automated tests passed; latest application check reported build OK.

## Not completed / prerequisite
No email sender domain is configured. No invitation email was sent; delivery is not claimed. Automatic sending, resend email, branded template and delivery tracking must be completed after the user sets up their owned sender domain. The UI keeps email resending disabled and reports delivery as untracked rather than claiming success. No email infrastructure tables, queues or schedules were created.

Nothing published. Database fixes and the explicitly approved membership transfer are already applied to the shared backend; UI changes are saved for preview and a later approved publish.