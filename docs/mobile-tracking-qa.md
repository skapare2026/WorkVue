# WORKVUE mobile tracking verification

## Scope

This report covers web/backend preparation for Android and iPhone, not a built or device-tested native application. No publication was performed. Temporary fictional employee/device/session/location/role records used for verification were removed afterward.

## Passed

- All 46 project unit tests, including three strict mobile request-schema tests and eight tracking-health/window/export tests.
- Authenticated temporary employee linked through the HR-only account-linking function.
- Android and iPhone registration through the live mobile API; stored OS labels matched requested platforms.
- Foreground-only permission refused background start. No checked-in session/outside shift refused start even with reported background permission.
- Missing authentication returned 401; unauthorized device and wrong-device/session synchronization returned 403; client-supplied company ownership returned 400.
- Historical closed iPhone session: two authorized sample points synchronized with original capture times; one-minute interval sample was too soon; pre-check-in and after-checkout samples were rejected; repeated record UUID was acknowledged as duplicate.
- Dashboard read those stored records through the signed-in UI, showed iPhone/background permission/Tracking stopped, original fix and receipt times, accuracy, route and estimated distance, and exported a CSV.
- Separate Android and iPhone statuses on attendance did not report Active merely because registration succeeded.
- Desktop and 390-pixel mobile page checks: no page errors and no page-level horizontal overflow; wide tracking table scrolls within its container.
- Map tiles and route rendered; exact requested Android/iOS browser warning displayed.
- Latest automated preview build passed.

## Not verified / not implemented

- Kotlin/Swift `WorkvueLocation` plugins, foreground/Core Location drivers, encrypted native offline queues, generated native platform projects and signed APK/IPA are not implemented here.
- Physical-phone background/locked-screen capture, real permission prompts, visible native indicators, battery restrictions, process suspension/force-quit/reboot, native OAuth return and token refresh are not tested.
- Native service communication was simulated through authenticated API calls for the backend checks; it is not evidence of a working physical phone.
- Successful live native check-in/start/checkout was not tested on a real device. Tests ran before the Relux shift; backend correctly denied starting then. Historical sample session was inserted explicitly for offline validation, not produced by live attendance punches.
- No second customer account was used for a cross-tenant browser test in this delivery; wrong-device/session and caller-derived ownership checks passed, but do not substitute for that complete test.
- Exact three-minute delivery and exact-second native sensor shutdown cannot be guaranteed under all Android/iOS restrictions. Native code must discard delayed out-of-window fixes and independently enforce cached authorization.
- Automatic physical retention deletion is not scheduled; existing authorized retention purge remains available.

Implementation and physical-device acceptance checklists: `mobile-integration.md`, `android-integration.md`, `ios-integration.md`.