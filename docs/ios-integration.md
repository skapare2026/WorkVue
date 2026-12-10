# WORKVUE iPhone background GPS integration

## Current status (Dec 10 2026)

The iOS shell now exists in `ios/` with the native bridge in `ios/App/App/SceneDelegate.swift` (Keychain `WorkvueSession`, Core Location `WorkvueLocation`, fail-closed server-authorized capture mirroring Android, no offline queue) and FCM token exchange in `AppDelegate.swift`. Info.plist carries location, camera and photo descriptions plus `location` and `remote-notification` background modes. **Not compiled or device-tested** — this needs a Mac with Xcode.

Steps on the Mac before building: `bunx cap sync ios`, open `ios/App/App.xcodeproj`; in Signing & Capabilities set the Apple team and add **Push Notifications** and **Background Modes → Location updates, Remote notifications**; File → Add Package Dependencies → `https://github.com/firebase/firebase-ios-sdk` adding **FirebaseCore** and **FirebaseMessaging** to target App; add `GoogleService-Info.plist` from Firebase project **workvue-68bd6** (iOS app `com.skapare.workvue`) to target App; add `PrivacyInfo.xcprivacy` to target App; upload the APNs auth key in Firebase → Cloud Messaging. Without Firebase the app runs and reports notifications as not configured.


## What is ready and what needs external development

WORKVUE now has Capacitor iOS 8 dependencies, a platform-detecting optional `WorkvueLocation` bridge, the shared authenticated device/config/punch/sync API, separate iPhone and Android verified statuses, and tenant-specific settings. iOS points and sessions use the `ios` source; existing Android/browser records are retained. New organizations start with tracking disabled and a three-minute target; Relux Electric alone has tracking enabled for its nine-hour shift on both platforms.

**Requires a Mac, Xcode, an Apple developer signing account, and a physical iPhone:** generate the iOS shell, implement the Swift Capacitor plugin, Core Location driver and encrypted queue, configure capabilities/app links, sign/build, and test through Xcode/TestFlight. None of these native service implementations or physical-device tests has been completed here. A Capacitor wrapper by itself does not enable background GPS.

## 1. Shell and configuration

```sh
bunx cap add ios
bunx cap sync ios
bunx cap open ios
```

Run these on a Mac using tool versions supported by the installed Capacitor 8 release. `capacitor.config.ts` points at the trusted hosted WORKVUE app, which needs its live server. Approved web changes must be published before production shell testing; use a trusted HTTPS staging origin for development. Review Apple rules on remotely hosted interfaces before store submission. Keep arbitrary navigation in Safari/SFSafariViewController, not in a WebView exposing the native bridge. Never enable arbitrary transport-security exceptions.

Merge `ios/Info.fragment.plist` into `ios/App/App/Info.plist`, preserving generated keys. In Xcode's Signing & Capabilities enable **Background Modes → Location updates**. Add and review `ios/PrivacyInfo.xcprivacy`; it declares precise location linked to the employee for app functionality and no advertising tracking. The fragment is not a complete manifest for every dependency: merge required-reason API declarations and SDK manifests after auditing actual plugin/storage APIs. Complete matching App Store privacy labels and the customer-facing privacy policy.

Apple **CoreLocation**, **Security**, **CryptoKit**, **Foundation** and **Network** are system frameworks: no private API key or paid GPS SDK is required. Use `CLLocationManager` and `CLLocationManagerDelegate` inside the Swift Capacitor plugin. Use Keychain for access/refresh tokens and the queue encryption key; use CryptoKit AES-GCM encrypted payloads in Application Support protected with `FileProtectionType.completeUntilFirstUserAuthentication`. Exclude tokens/locations from backups. A reviewed SQLite queue or file-backed queue may be used; do not put raw GPS records in UserDefaults or WebView storage.

## 2. Swift plugin and Core Location driver

Implement the same Capacitor plugin identifier **WorkvueLocation** and methods documented in `android-integration.md` / `src/lib/native-gps.ts`. Register its Swift class and bridged methods according to Capacitor 8 local plugin instructions. `getHealth()` must return real authorization/provider/service/queue state, with a persisted installation UUID and `deviceName`. The JavaScript bridge detects `Capacitor.getPlatform() === "ios"` and registers `platform: "ios"`; no browser user-agent is accepted as installation proof.

Present the company's privacy notice before requesting location. Request **When In Use** first, then **Always** only when clearly justified for checked-in workforce tracking; iOS controls the second prompt and may defer it. Map authorizedAlways to backend `permission: "background"`, When In Use to `foreground`, and denied/restricted to `denied`. Check `accuracyAuthorization` and report reduced accuracy accurately. Use a temporary full-accuracy purpose only if required and declared in Info.plist; do not bypass user choices.

After successful authenticated employee check-in and `start_allowed: true`, configure:

```swift
locationManager.allowsBackgroundLocationUpdates = true
locationManager.showsBackgroundLocationIndicator = true
locationManager.pausesLocationUpdatesAutomatically = true
locationManager.activityType = .otherNavigation
locationManager.desiredAccuracy = kCLLocationAccuracyBest
locationManager.startUpdatingLocation()
```

Choose activity/accuracy settings after battery/field tests; do not suppress Apple's location indicator. Apple's system privacy indicator and background-location indicator are the visible iPhone tracking indicators, not an Android-style persistent notification. If additional local notifications are used, separately request notification permission and do not claim they appear when denied.

Core Location has **no guaranteed three-minute background timer**. Use location delegate updates, discard cached/outdated fixes, and sample/persist at the server's target interval using monotonic time. Stationary devices, auto-pausing, low-power mode, suspended processes and OS scheduling can delay fixes. Background App Refresh and BGTaskScheduler do not provide 2–5 minute continuous GPS. Never use silent push notifications or JavaScript timers to promise reliable collection. A native service is the required architecture, not a guarantee against OS restrictions.

Before accepting/persisting each delegate update, verify signed-in account, actual authorization, eligible category, original backend session and monotonic shift deadline. Stop updates and disable background delivery at checkout, deadline, sign-out, permission/device revocation or backend stop instruction. Exact deadline execution while iOS suspends the process cannot be guaranteed; reject/purge any delayed fixes captured at or after the deadline, never persist or send them. Strictly guaranteed sensor shutdown at an exact second is not available under all iOS restrictions; do not market that guarantee. Do not register significant-change/region monitoring that can resurrect a completed shift. A force-quit app must remain stopped until the employee opens it and re-verifies the current authorized session.

## 3. Authentication, synchronization and privacy

Use the same company-code login, invitation/email-confirmation and backend membership checks as the web app. For system-browser OAuth use `ASWebAuthenticationSession` with trusted universal links / configured callback URLs; validate redirects and return to the public callback before protected navigation. Refresh the employee's session with public application credentials only; no privileged database credential may be bundled. Keep Keychain tokens isolated to the signed-in account and never log them. On expiry/rejection stop collection and require sign-in.

Send `register → health → check_in → config → sync`, using the API contract in `android-integration.md`. `health.running` reflects an actually started Core Location driver, not the presence of a native wrapper. Active status also requires a fresh accepted point; no fresh fix means unavailable, not Connected. Device communication is authenticated but not cryptographic hardware attestation; App Attest/device integrity and mock-location threat modelling require separate implementation if the customer needs anti-spoofing assurance.

Encrypt and bound the offline queue with original UTC `captured_at`, stable record UUID, original device/session/account, accuracy and coordinates. Use `NWPathMonitor` and native network execution when permitted to resume upload; background URLSession may help transfer queued data but is not a GPS timer. Batch 1–100 records per original session, preserve timestamps, and process stored/duplicate/terminal-rejection acknowledgments exactly as on Android. Verify freshness and server-clock offset; wall-clock changes must never extend the authorization deadline. Server receipt timestamps remain authoritative for attendance and device contact. Valid in-shift records can synchronize after checkout; outside-shift, after-checkout, expired and cross-company records are refused.

Offline phones cannot receive immediate remote policy revocation. Respect the cached authorized deadline, stop when connectivity allows policy revalidation, and never persist server-rejected records. For instantaneous revocation requirements, the business must choose to disable offline collection or accept short authorization leases. Employee data is never transferred between account/tenant queue partitions.

## 4. iPhone testing checklist

- [ ] Build on Mac/Xcode with actual plugin and signing; test the current supported iOS versions and physical iPhones.
- [ ] Company login, invitation/email confirmation, password reset, OAuth app-link return, token refresh and sign-out.
- [ ] Denied/restricted/When In Use/Always permissions, reduced/full accuracy, location disabled and authorization revoked mid-shift.
- [ ] Visible Apple location indicator; truthful notification/indicator behavior with permissions denied.
- [ ] Successful authorized check-in only; no native active state from a registration/heartbeat alone.
- [ ] Minimized and screen-locked for at least 30 minutes; stationary vs moving, low-power mode, app auto-pause, force-quit and reboot.
- [ ] Three-minute target and configurable 2–5 minute settings; measure actual delivery delays without promising exact periodicity.
- [ ] Relux nine-hour window on iPhone and Android; other customer defaults remain disabled and their configured hours unchanged.
- [ ] Checkout and scheduled end: driver stops when executable, no out-of-window capture is persisted/sent even after process suspension.
- [ ] Airplane mode encrypted queue, reconnect after checkout, duplicate/out-of-order sync, device clock changes, future/expired/outside-hours records.
- [ ] Wrong user/company/device/session, revoked employee/module/device, manager visibility and retention isolation.
- [ ] Dashboard iPhone label, separate native statuses, permission, last synchronized fix, accuracy, attendance times, route and safe CSV.
- [ ] Keychain/files/backups/logs/bridge origin review; App Store disclosure, privacy labels, manifest and background-mode justification.

## Official references

- https://capacitorjs.com/docs/ios
- https://capacitorjs.com/docs/plugins/creating-plugins
- https://developer.apple.com/documentation/corelocation/handling-location-updates-in-the-background
- https://developer.apple.com/documentation/corelocation/requesting-authorization-to-use-location-services
- https://developer.apple.com/documentation/bundleresources/information-property-list/uibackgroundmodes

Apple's documentation is rendered dynamically; confirm the current API behavior and deployment-target requirements in Xcode's SDK documentation before implementing/releasing the plugin.