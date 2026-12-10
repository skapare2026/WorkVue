# WORKVUE Android preparation verification — December 9, 2026

Historical verification record. See `cloud-mobile-deployment.md` for December 10 cloud workflows and current Firebase status; no physical-device certification is implied.

## Verified

- Capacitor Android synchronization succeeds with all six official plugins and the custom Java location/session plugins registered.
- Android Gradle compilation: `:app:assembleDebug`, `:app:testDebugUnitTest`, `:app:bundleRelease` completed successfully, including release vital lint.
- Temporary debug APK generated (about 10.6 MB) and release AAB generated (about 7.6 MB). Builds ran outside the repository. Neither artifact is a production-approved signed distribution; no owner key was generated.
- Four meaningful native tests cover approved/denied HTTPS tracking endpoints, subtracting authorization network latency and rejecting expired work windows. Generated example arithmetic/package tests were removed.
- 137 non-database app tests pass, including new Android identity, safe notification navigation, browser-client preservation, missing-secure-plugin refusal and native vault adapter tests.
- Android XML parses; the actual existing crest is used for launcher/splash resources. No sample GPS coordinates are embedded in native functionality.
- Browser: Customer Login and marketing pages at 810×557 and 390×844 show no page errors or horizontal overflow.
- Read-only signed-in check as the requester reached the authorized Platform Dashboard. An initial exact-text locator incorrectly expected “Platform Dashboard”; inspecting the page confirmed the existing heading is “Dashboard”, with no runtime errors. The platform console has pre-existing full-page horizontal overflow at 390 px below the first viewport; it was left unchanged because this request is native employee-app preparation, not a console redesign.
- No production database migrations, customer/account changes, DNS edits, emails, notification sends or publishing. Database integration tests were deliberately excluded to avoid creating fixtures in the shared production database.

## Not verified / release blockers

- No physical Android device or emulator UI was connected. Real GPS, geo-fence accuracy, locked-screen tracking, OEM battery behavior, camera capture/upload, native Keystore lifecycle, token refresh, logout and full employee workspace flows require real-device testing.
- The native service is fail-closed online-only tracking, not an offline queue. Remote revocation is discovered by a 30-second heartbeat, not instantaneously.
- The initial Firebase connection was declined; later work linked workvue-68bd6 and implemented backend registration and a tenant/role-checked sender. Android Firebase configuration and actual notification delivery remain unverified; do not reapply the retained SQL deployment snapshot.
- The published website does not yet contain this request's native-only integration. User approval is required before publishing it; a newly installed shell must not be advertised as operational against an older hosted revision.
- Release signing, Play App Signing, reviewer access, approved privacy notice/Data Safety declarations, native OAuth/app-link returns and Play approval remain owner/device review steps.

Follow `docs/android-deployment.md` for Android Studio build, signing, installation, Firebase prerequisites and the complete release checklist.