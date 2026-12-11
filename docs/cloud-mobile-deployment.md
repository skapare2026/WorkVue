# WORKVUE cloud mobile builds and implementation status

Updated: December 10, 2026. Developer: Skapare Group. Website: https://skapare.app.

## Outcome and architecture

`codemagic.yaml` provides two **manually started** Android workflows: an internal debug APK and a separately signed release APK/AAB. No local Android Studio is required. Codemagic supplies Linux, Node 22, Java 21 and Android command-line tools; the workflow installs Bun 1.3.10, uses `bun.lock`, installs SDK/Build Tools 36, and uses the committed Gradle 8.14.3 wrapper with Android Gradle Plugin 8.13.0 and Capacitor 8. Minimum Android API is 26; target/compile API is 36.

The app identity remains **WORKVUE / com.skapare.workvue**. This is a native shell loading the existing HTTPS-hosted HRMS, not a static export. `bun run build` validates the hosted application in CI; `bunx cap sync android` packages `native-shell`, **not** SSR output. CI does not deploy the website, alter DNS, apply migrations, create accounts, or send notifications. The installed APK still requires the compatible hosted revision to be separately approved and published.

## Implementation status — no device certification implied

| Requirement | Status | Evidence / limitation |
|---|---|---|
| Capacitor Android project and WORKVUE branding | Implemented | Existing launcher crest, splash, Java plugins and Gradle project |
| Mobile employee navigation | Existing implementation retained | Role-filtered drawer closes after selection; attendance, leave, claims, cash book and self-service remain their existing screens; payroll visibility remains restricted |
| Password login / organization identification | Existing implementation retained | Verified memberships, hostname matching, role checks, RLS and per-host Android Keystore sessions; native login/account-switch still needs a physical phone |
| Native GPS / attendance geo-fencing | Implemented on Android | Official Geolocation plugin and authoritative backend office/site validation; no sample locations used in runtime code |
| Screen-locked/minimized field tracking | Android native service implemented, device verification pending | Fused location, visible foreground-service notification, privacy disclosure and background permission; Android/OEM restrictions apply |
| Stop after check-out / hours | Implemented with limits | Immediate local stop; remote changes detected on authorization heartbeat; server-derived deadline; backend rejects invalid session points |
| Location synchronization | Implemented, online only | Employee/device/session authorization; network or auth failure stops capture; no offline collection or reboot auto-start |
| Secure sessions / sign-out | Android Keystore implementation retained | No browser security changes; physical token-refresh, logout and shared-device tests pending |
| Receipt camera | Implemented Android plugin path | User-initiated capture into existing private claim upload; actual capture/upload still needs device testing |
| Firebase project | Configured target: workvue-68bd6 | Cloud validation rejects the previous project, another package or a service-account key |
| Device registration and sending | Existing backend flow implemented | Company-bound registration; HR/Finance category checks and member-scoped sends; provider stale-token cleanup; real-phone receipt not verified |
| Shared-device push logout | Known release follow-up | Local unregister is best effort; authenticated server de-registration lifecycle still needs a separately approved change and real account-switch testing |
| Debug APK cloud workflow | Prepared | Configuration and validation tests run here; owner's Codemagic execution awaits configuration |
| Signed release APK/AAB workflow | Prepared | Requires protected owner upload key; verifies APK and AAB signatures; no automatic store upload |
| iOS compatibility | Shared dependencies/contracts and guidance only | No generated iOS project, Swift GPS service, Keychain session adapter or signed IPA exists; Android implementation must not be presented as iPhone-ready |
| Store readiness | Checklist, not approval | Privacy review, background-location declaration, real-device testing, signing and store review remain outstanding |

The only allowed native WebView/work-location API hosts currently are `skapare.app` and `hr.skapare.app`. Other customer workspaces remain available on the web but are not automatically native-enabled. Add a new **verified HTTPS** hostname to both `capacitor.config.ts` and `NativeApi.trustedEndpoint`, rebuild, and test it; never add wildcard native-bridge access.

## Set up Codemagic entirely in the cloud

1. Connect the existing source repository to your Codemagic account. Select YAML configuration and the branch containing `codemagic.yaml`. Keep builds manual until acceptance is complete.
2. In Firebase **workvue-68bd6**, select/register Android app `com.skapare.workvue`, then download its **Android** `google-services.json`. The Lovable server connector and this public Android configuration have different purposes. Never use the Firebase service-account file here.
3. Encode the Android file as base64 using a trusted tool on your own device or protected cloud workstation; do not use a public online encoder. For example, `base64 < google-services.json | tr -d '\n'`. Do not paste its output in chat or commit it.
4. In Codemagic application environment variables, create group **workvue_firebase** and variable **GOOGLE_SERVICES_JSON** (raw JSON or Base64; GOOGLE_SERVICES_JSON_BASE64 also accepted), marked Secure. The pipeline validates project/package, decodes it only into the disposable runner's `android/app/google-services.json`, and never prints its content.
5. If hosted build validation needs additional environment settings, add only the existing **public VITE configuration** through Codemagic's protected variables. Do not copy private Lovable connector credentials, service-account keys, database passwords, session tokens or customer data into CI. The mobile build does not send server-side requests.
6. Start **WORKVUE Android internal testing**. A run installs dependencies, validates Firebase configuration, builds the hosted app, synchronizes the native shell, executes Java unit tests and compiles the debug APK. Any failed step stops the build.
7. Download `android/app/build/outputs/apk/debug/app-debug.apk` from build artifacts. Install only on controlled test phones, allow installation from that chosen source, then turn that permission off again. No Android Studio is needed. Do not use the debug APK for production distribution.

Missing Firebase configuration deliberately fails both workflows: a successful build must not silently omit push support. A real `google-services.json` has not been provided in this request.

## Signed release workflow

1. Obtain your organization's existing upload keystore, alias and passwords. If this is the first release, create an upload key using `keytool` in a protected cloud workstation; keep an encrypted backup outside the repository. Do not regenerate an existing application's identity key without the Play recovery process.
2. In Codemagic **Code signing identities → Android keystores**, upload the keystore and its passwords/alias under reference **workvue_upload_key**. Codemagic provides `CM_KEYSTORE_PATH`, `CM_KEYSTORE_PASSWORD`, `CM_KEY_ALIAS`, `CM_KEY_PASSWORD` only to the release runner. Do not put a keystore, key properties or signing values in GitHub.
3. Set `WORKVUE_VERSION_NAME` for the intended release. By default `WORKVUE_VERSION_CODE` is `1000 + BUILD_NUMBER`; override it with a positive integer **higher than every previous Play upload**. A new Codemagic app or workflow counter must not reuse version codes. Local Android Studio builds retain versionCode 1/versionName 1.0 unless explicitly overridden.
4. Start **WORKVUE Android signed APK and AAB** manually. It runs native tests, builds signed release files and verifies their signatures. Missing signing values stop the workflow; a plain local unsigned bundle is not treated as a release.
5. Download `android/app/build/outputs/apk/release/app-release.apk` and `android/app/build/outputs/bundle/release/app-release.aab`. Native test reports are also retained. The keystore, Firebase JSON, web build output and private environment values are not artifact paths.
6. Install the signed APK on controlled devices. An AAB is not directly installable; use Play internal testing or bundletool. Complete the real-device checklist in `android-deployment.md`, then upload the AAB manually to Play Console with Play App Signing. This workflow never automatically publishes to Google Play or the WORKVUE website.

Cloud builds consume Codemagic runner time under the owner's plan. No Codemagic account, signing key, Firebase Android file, build run, store upload or billing change was created on your behalf.

## iOS: future cloud path, not implemented

Codemagic's macOS runners can replace a local Mac/Xcode installation, but they cannot replace native development or an Apple Developer account. Before adding an IPA workflow:

- Generate/review the iOS Capacitor project using a Capacitor-8-compatible Xcode runner.
- Implement and register the Swift `WorkvueLocation` plugin, Core Location authorization/background behavior and per-account Keychain sessions. The current secure session bridge and push initialization are Android-specific.
- Configure iOS Firebase app configuration, APNs authentication in Firebase, Apple entitlements, permission descriptions and audited privacy manifests.
- Provide protected distribution certificate/provisioning profile or App Store Connect signing configuration, then compile/sign and validate on physical iPhones/TestFlight.
- Respect Apple's location indicators and scheduling limits; never promise Android's persistent notification or fixed three-minute collection on iPhone.

See `ios-integration.md` for the contract and missing implementation checklist. No placeholder Swift service or misleading IPA workflow was added.

## Verification for this change

- Eight retained Node tests pass: five cover Firebase project/package/private-key validation, and three cover debug command flow, missing signing key refusal and positive version-code validation. Command-flow tests mock Gradle; they are not device or signature certification.
- Thirteen existing native bridge/GPS/mobile authorization tests and five push-role/stale-response tests pass.
- Both YAML workflows parse; all inline scripts and `cloud-android.sh` pass Bash syntax validation. No automatic triggers or publishing sections are configured.
- Browser checks: Customer Login renders without page errors or horizontal overflow at 1122×679 and 390×844; a read-only signed-in check reaches the requester's authorized Platform Dashboard with no runtime errors. Employee native login/organization identification is still a device acceptance item, not proven by this platform check.
- Fresh isolated Android build succeeded with Java 21 / SDK 36: `assembleDebug`, `testDebugUnitTest` and `bundleRelease`; four Java tests passed with zero failures/errors. Debug APK: 10,623,483 bytes; unsigned release AAB: 7,602,558 bytes. The initial attempt missed generated Cordova files; running the same Capacitor sync used by CI resolved that build-preparation failure. No real Firebase Android file or owner signing key was available, so this compilation does **not** verify FCM resource generation, signed release execution, the owner's Codemagic account or physical delivery. Both configured cloud workflows require the real Firebase file; the release workflow additionally requires the owner signing key.
- No production account, customer row, payroll data, organization setting, authentication rule or location policy was changed. No publication or real notification was performed.

## Remaining acceptance work

Owner Codemagic access, the real Android Firebase file and protected release signing key are required to execute the cloud workflows. Physical Android tests must cover native login, wrong-company denial, permission refusal/revocation, real office/site geo-fences, locked-screen tracking, check-out/deadline stop, battery saver, camera upload, push reception/taps, token refresh and shared-device logout. iOS additionally needs the native development listed above. Release requires approved legal/privacy disclosures and separate hosted-publication approval.

References: https://docs.codemagic.io/yaml-basic-configuration/yaml-getting-started/ ; https://docs.codemagic.io/yaml-code-signing/signing-android/ ; https://capacitorjs.com/docs/android ; https://capacitorjs.com/docs/ios