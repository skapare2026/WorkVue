# Permanent company deletion confirmation — QA

Verified on 2026-12-01 in the running preview against Lovable Cloud using a disposable administrator, a disposable administrator workspace, and a separate disposable target company. No existing customer was deleted or modified. Temporary companies, account, and platform staff access were removed after each run; deletion audit entries remain.

## Confirmed

- Dialog height is at most 85% of the viewport at 1280×1800, 989×557, 768×1024, 390×844, and 320×568.
- Scrolling the body does not move the header or footer; both footer buttons fit on each tested screen.
- The confirmation input is visible near the top of the body, including for a long legal company name.
- Incorrect capitalization and extra spaces disable deletion. Missing password, reason, eligibility checks, and an in-progress request also block submission through the shared tested guard.
- A wrong password is rejected by the real server; the modal remains open, no success notice appears, and the company and its invitation remain intact.
- Correct-password deletion was exercised through the actual UI and existing authenticated server function. The target company was confirmed absent through a fresh database read.
- The real server response was temporarily held by the browser test (not mocked) to verify the loading spinner, disabled action buttons, Escape protection, and absence of a premature success notice.
- On successful response, the success notice appears, the modal closes, the target disappears from All customers, and the dashboard total matches a fresh database read.
- The existing invitation foreign key cascades removal atomically with company deletion. The target's outstanding invitation disappeared, and attempting to accept its old token as the signed-in matching email returned invalid/used/expired.
- Every pre-existing company's presence, employee count, and invitation count remained unchanged.
- No browser runtime errors occurred in the successful run.

## Scope

No database schema, access policy, staff authorization, password re-authentication mechanism, or other company lifecycle behavior was changed. Tests used Chromium's viewport emulation, not physical mobile/tablet devices or the published customer domains. Nothing was published.