# WORKVUE Android deployment guide

For cloud-only builds without Android Studio, use [Cloud mobile deployment and current status](cloud-mobile-deployment.md). That report supersedes the historical Firebase and verification status below.

## Application identity

| Item | Value |
|---|---|
| App name | WORKVUE |
| Android application ID / namespace | `com.skapare.workvue` |
| Developer display name | Skapare Group |
| Website | https://skapare.app |
| Launch address | https://skapare.app/auth |
| Current native workspace allowlist | `skapare.app`, `hr.skapare.app` |
| Android baseline | Android 8.0 / API 26 or newer |
| Compile / target API | 36 |
| Native framework | Capacitor 8 |

This is a native Android application loading the **existing HTTPS-hosted WORKVUE service**. TanStack Start requires its hosted server; this is not a static/offline export. Camera, secure storage and background location are real Android implementations. The Android project does not create or replace customer workspaces or databases.

**Not a deployment approval:** physical-device acceptance, production hosting approval, Firebase configuration, release signing and Play review remain outstanding. Do not describe the application as Play-approved or device-certified.

## What is implemented

- A complete Gradle Android project, launcher icons and splash resources derived from the existing supplied crest.
- The existing password sign-in, verified company membership, organization-specific login and role permissions.
- Official native foreground geolocation for attendance, office geo-fence placement and GPS diagnostics. Existing server-side geo-fence decisions remain authoritative.
- `WorkvueLocation`: a real Android location foreground service using Google Play Services fused location. It checks the existing authenticated device/session API **before each location request**.
- Authorization requires an eligible employee, enabled company field module/GPS, privacy permission, active attendance session, background permission and authorized working window. No sample coordinates are used by the application.
- A visible work-location notification, separate foreground/background permission disclosure, rejection of Android-reported mock background locations, and automatic cancellation at a server-derived elapsed-time deadline.
- Stop on local check-out, sign-out, disabled/revoked authorization, shift deadline, permission loss, or connection/authentication errors. No boot auto-start and no offline collection/queue. Reopen WORKVUE to reconnect after the service stops.
- Device-bound Android Keystore AES-GCM storage for the native authentication session. Native sessions are scoped by workspace hostname; browser/SSR retain the generated browser client and its existing storage. No generated integration files were edited.
- Native receipt camera capture, then the existing private `claim-bills` upload/claim-approval flow. Photos are not automatically saved to the gallery. Broad photo/storage permissions are not requested.
- Firebase notification permission, registration, receipt/tap handling and protected-path navigation. The backend sender now exists; real-device delivery and shared-phone logout safety are not certified (see the cloud status report).

## Important operating limits

1. The Android app needs the hosted native JavaScript changes to be approved and published before its native integration can work at the production address. Nothing was published in this request.
2. The service targets the company's existing interval (normally three minutes); Android battery saving, disabled GPS and OEM restrictions can delay fixes. Do not promise exact interval delivery.
3. A check-out initiated in this app cancels native tracking immediately. A check-out/permission change made elsewhere is discovered by the service's 30-second authorization check; an already in-flight request can be cancelled once this is known. The backend separately rejects records outside the original attendance session. A mobile operating system cannot guarantee instantaneous remote revocation.
4. Loss of internet stops collection rather than gathering unverified offline locations. This is a deliberate privacy safeguard, not offline tracking support.
5. Force-stop prevents background service execution until the employee reopens the app. There is no automatic restart after reboot or force-stop.
6. Existing browser Google/social OAuth behavior is unchanged. Native OAuth external-browser/app-link flows are **not certified**; use the requested email/password login for this release and test recovery/activation links separately.
7. The native branch does not weaken RLS or tenant access. Native HTTP requests carry only the signed-in employee's token. No privileged database/provider keys belong in an APK.

## Install the development tools

1. Install current stable Android Studio that supports Android Gradle Plugin 8.13.
2. In SDK Manager install Android SDK Platform 36, Build Tools 36, Android SDK Platform Tools, and Command-line Tools.
3. Use JDK 21 (Android Studio Settings → Build, Execution, Deployment → Build Tools → Gradle → Gradle JDK).
4. Install Node.js 22+ and Bun. Clone/download the project's source through your existing repository workflow; do not copy repository metadata from another project.
5. From the project root run:

```bash
bun install --frozen-lockfile
bunx cap sync android
bunx cap open android
```

Do **not** point `webDir` at `dist/client`: the HRMS depends on its hosted server and has no standalone static `index.html`. `native-shell` contains the local connection-error screen; Capacitor loads the configured HTTPS application.

Android Studio can also open the repository's `android` directory directly. Allow Gradle sync to finish. On Windows use `gradlew.bat` instead of `./gradlew`.

## Build and install a debug APK

From `android`:

```bash
./gradlew :app:assembleDebug :app:testDebugUnitTest --max-workers=2
```

The debug APK is `android/app/build/outputs/apk/debug/app-debug.apk` relative to the repository root. It is signed with the local debug key and is **not** a Play release.

On a real Android phone:

1. Enable Developer options and USB debugging; connect USB and approve the computer.
2. Check the phone appears in Android Studio's device selector or run `adb devices`.
3. Select the `app` run configuration and click Run, or from the repository root:

```bash
adb install -r android/app/build/outputs/apk/debug/app-debug.apk
```

For manual installation, transfer the APK to the phone, allow installation from that specific file source, install, then turn that permission off again. Do not distribute the debug APK to production staff.

## Generate a signed APK and Android App Bundle

1. Confirm that `applicationId` is exactly `com.skapare.workvue` and that versionCode/versionName in `android/app/build.gradle` identify this release. Increase versionCode for every subsequent Play upload.
2. In Android Studio choose **Build → Generate Signed App Bundle / APK**.
3. Choose APK for controlled device installation, or Android App Bundle for Google Play.
4. Select the `app` module. Choose an existing upload key, or **Create new**.
5. Store the `.jks` file **outside the source repository**. Set strong key/keystore passwords, record the alias, use a long validity (at least 25 years), and keep an encrypted recovery backup. Never send a keystore, password, service-account file or session token in chat or commit it.
6. Select the `release` variant. Finish the wizard and inspect its actual output directory. APKs normally appear under `app/release` or `app/build/outputs/apk/release`; AABs normally under `app/release` or `app/build/outputs/bundle/release` depending on Studio's selected destination.
7. Verify the APK signature with Android SDK Build Tools `apksigner verify --verbose <actual-apk-path>`.
8. Install the signed APK on a real phone and run the checklist below. A signed release build must not expose WebView debugging.
9. Enroll in Play App Signing. Use your protected upload key for submissions and retain Google's app-signing certificate fingerprints for future verified app links. An AAB cannot be installed directly with `adb install`; use Play internal testing or Google's bundletool workflow.

The project does not contain a signing key or embedded signing password. Android Studio's signing wizard is the supported signing path; a plain `bundleRelease` is not automatically a signed/accepted Play submission.

## Firebase push setup — current project workvue-68bd6

The original declined connection was subsequently replaced by the WORKVUE Firebase connection. Device registration migrations and a role/tenant-checked backend sender were implemented in later work. The retained `android/deployment/push-registration.sql` is a historical snapshot, not a migration to apply again. Real-phone receipt is still unverified.

1. In the owner's Firebase project register an **Android** app with package `com.skapare.workvue`.
2. Download the real Android **public** `google-services.json` and place it locally at `android/app/google-services.json`. Never substitute a service-account JSON. Keep credentials/signing material outside repository control.
3. Keep the existing backend registration migrations; do not reapply the historical Android SQL snapshot. Company and employee registration authorization remains enforced by the backend.
4. Keep the existing Firebase Cloud Messaging connection for workvue-68bd6. Android does not require a VAPID key. The server supports approved HR/Finance category sends with tenant scope and stale-token handling; automatic business-event triggers and actual phone delivery are not claimed.
5. Publish the hosted changes only after approval, run `bunx cap sync android`, and rebuild.
6. In the Android app open Account Settings → Security → Enable work notifications. Permission denial and absent configuration must show an error, not a Connected claim.
7. Verify reception with a real test device and a Firebase Console test message; then separately verify authorized application-event sends. Never log a registration token or expose another employee's token.
8. Keep notification text generic (no salary, bank details, personal case information or confidential documents). Notification taps accept only known protected pages and do not bypass login.

## Customer-specific workspaces

The app starts at the existing Customer Login page. Employees use their company code and registered email/password; the existing workspace finder navigates to a verified customer address. This release explicitly allows `hr.skapare.app` as well as the apex. No DNS or domain registration was changed.

Before adding another customer hostname to the APK:

- Verify its organization/domain registry entry and HTTPS using the existing platform process.
- Add the explicit hostname to `capacitor.config.ts` `server.allowNavigation` **and** to `NativeApi.trustedEndpoint` in the Java plugin.
- Never add an unrestricted wildcard, arbitrary external origin or HTTP endpoint to the native bridge.
- Sync, rebuild, and test successful login, wrong-company denial and host-preserving logout on that actual hostname. On every host, session storage is separate.

The browser can continue serving every currently authorized customer domain independently; the native allowlist does not alter web-domain routing.

## Permission and privacy review

| Permission/capability | Purpose |
|---|---|
| Internet / network state | Existing secured workspace and authorization checks |
| Coarse + fine location | Precise attendance geo-fence and field coordinates |
| Background location | Employee-authorized tracking while the app is not visible |
| Foreground service / foreground service location | Visible, shift-bounded field location service |
| Notifications (Android 13+) | Visible tracking notice and optional work updates |
| External camera intent | Employee-initiated receipt capture; no gallery-wide access |

The native prompt discloses collection while checked in, even when the app is closed/not in use; purpose, authorized viewers, working-window limits, retention and revocation. Foreground attendance and background tracking are separate permission decisions. Do not force office-only employees to enable background location for attendance.

Google Play requires an accurate, approved publicly accessible privacy policy and clear in-app prominent disclosure **before** the Android permission prompt. Existing company privacy/retention settings remain unchanged; the new prompt is not a replacement for legal approval. No deductions are imposed solely because GPS fails.

## Real-device acceptance checklist — required before deployment

Use a separately approved test workspace; do not run destructive tests on customer data.

- [ ] Employee password login, wrong company code, no-membership refusal and authorized dashboard on each supported customer hostname.
- [ ] New installation: deny GPS; grant approximate only; grant precise foreground; grant background separately; revoke while active.
- [ ] Real office coordinates: accept inside geo-fence, refuse outside under Block policy, respect accuracy/freshness rules, no browser-only bypass.
- [ ] Eligible field employee: check in, approve disclosure, allow notifications/background, observe actual authenticated device health and real recorded points.
- [ ] Lock the screen and run for a full working session; verify route and battery behavior on at least a Google/Samsung device and an OEM with aggressive battery controls.
- [ ] Local check-out cancels acquisition/service/notification; shift deadline stops even with a closed WebView; remote check-out stops on the next authorization check.
- [ ] Airplane mode/expired token/revoked membership stops capture. Reopening reconnects only if authorization remains valid.
- [ ] Access-token expiry/refresh across a locked-screen session, reopen, logout and account change; no tokens survive sign-out and no prior-company session/route appears.
- [ ] Camera capture/cancel, orientation, receipt under 10 MB, private upload, authorized approval/readback and cross-company denial.
- [ ] Real FCM reception in foreground/background, safe tap, token change and unregister-on-logout (after push setup).
- [ ] Phone/tablet, portrait/landscape, software keyboard, modal scrolling and edge-to-edge/system-bar insets.
- [ ] Force-stop/reboot never secretly restarts location collection; sign-in/authorization is rechecked after reopening.
- [ ] Signed release installed with the intended key, no WebView debugging, backup disabled and encrypted native session storage inspected.

## Google Play submission checklist

- Use an organization developer account with required identity verification and current Play Console agreements.
- Upload a **signed AAB**, target API 36, increase versionCode, and satisfy the target-API policy displayed in Play Console at the actual submission date.
- Complete background-location and location foreground-service declarations. Explain employee field attendance as a core feature and provide a real-device video of the prominent disclosure, permission flow and active service.
- Submit accurate Data Safety answers covering precise location, account identifiers, employee records, expense photos, retention, encryption in transit, sharing/subprocessors and deletion/offboarding policy. Do not invent compliance certifications.
- Provide approved privacy policy, store assets, support contact (`support@skaparegroup.com`), app access instructions and a **dedicated** reviewer test account/workspace. Never use a customer or Super Admin account for review.
- Confirm Play's account-deletion requirements for the actual account creation model; provide any required in-app and web request paths. Enterprise retention/contract restrictions must be documented accurately.
- Test through the internal track and pre-launch report before expanding rollout. Follow any developer-account closed-testing requirement shown in the Console.
- App bundles/libraries are expected to meet modern 64-bit/16 KB page-size requirements; confirm with Play pre-launch checks for the final dependency versions.
- Ensure hosted content and native features offer a functional workforce product, not only a marketing WebView. Play approval is the reviewer's decision.

## Verification performed here

- Android Studio-compatible project generated; an initial temporary debug build compiled successfully.
- Non-database app tests: **137 passed**. Native test/compile results for the final revision are recorded in `docs/android-native-qa.md`.
- Web Customer Login and marketing pages checked at 810×557 and 390×844, with no page errors or horizontal overflow.
- No production schema/data migrations, customer changes, DNS changes, signing key generation or publishing performed.
- Physical GPS, camera, native secure-session lifecycle, signed release installation and Firebase delivery cannot be certified in this sandbox. Unit tests/builds are not substitutes for those checks.

## Official references

- Capacitor Android: https://capacitorjs.com/docs/android
- Android signing: https://developer.android.com/studio/publish/app-signing
- Background location: https://developer.android.com/develop/sensors-and-location/location/permissions/background
- Location foreground service: https://developer.android.com/develop/background-work/services/fgs/service-types#location
- Play target API: https://support.google.com/googleplay/android-developer/answer/11926878
- Play background-location review: https://support.google.com/googleplay/android-developer/answer/9799150
- Firebase Android setup: https://firebase.google.com/docs/android/setup
