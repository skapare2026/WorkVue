# WORKVUE Android and iPhone integration handoff

## Available now

- Capacitor 8 preparation for Android and iOS, using the hosted WORKVUE app and existing company login/attendance.
- Shared employee-authenticated device registration, permission/service health, shift configuration, punches and deduplicated offline synchronization API.
- Relux Electric only: GPS enabled for field employees, nine hours 10:00–19:00 IST, three-minute target. New customers default to disabled; existing configured customers retain their settings.
- Dashboard: authorized roster/counts, Android/iPhone/Browser type, separate Android/iPhone status, permission, live state, original capture and synchronization time, accuracy, attendance and punch locations, route, estimated distance, date/employee filters and spreadsheet-safe report.
- Organization controls: eligibility, GPS hours, interval, signal timeout, retention, direct-manager access and privacy notice.

## Android implementation update (Dec 9, 2026)

The Android project now exists in `android/`, with a real Java `WorkvueLocation` foreground service, official foreground GPS/camera/notification plugins and Android Keystore session storage. Read `android-deployment.md` for building, signing, installation, privacy, Firebase prerequisites and the real-device checklist. The Android driver deliberately stops when offline instead of collecting unverified offline locations.

The **Swift driver, offline queues, signed distribution, native OAuth/app-link verification, Firebase delivery, store submissions and physical locked-screen tests are not completed**. Compilation is not proof of actual connected device health. The web application remains independent and continues reporting browser-only/no verified-native-device states until authenticated native communication is observed.

Use Android Studio and a real Android phone for the Android checklist; use a Mac with Xcode, Apple signing and a real iPhone for the iOS checklist. Neither platform guarantees exact three-minute background delivery under all OS restrictions. The backend refuses unauthorized points, but a native driver must independently stop collection and protect queued data; server validation is not a substitute for on-device privacy enforcement.

## Included guides and files

1. `android-integration.md`: shared API/bridge contract, Android service/queue architecture, permissions, configuration and tests.
2. `ios-integration.md`: Core Location, iPhone permissions/indicators, encrypted queue, Xcode setup and tests.
3. `android/AndroidManifest.fragment.xml` and `android/location-dependencies.gradle.kts`: historical configuration fragments; the maintained buildable Android project is the repository-root `android/` directory. Do not merge these fragments into it again.
4. `ios/Info.fragment.plist` and `ios/PrivacyInfo.xcprivacy`: merge/review iPhone configuration fragments.
5. Project `capacitor.config.ts`, `src/lib/native-gps.ts`, `src/lib/mobile-location-schema.ts`: configured shell, optional typed native bridge and strict API schema.

Raw GPS stays tenant-scoped and employee-owned. HR/direct managers (when enabled)/self read only their authorized records. Tokens are user-scoped; privileged keys never go into the mobile application. Retention hides expired points and the existing HR purge physically deletes them; automatic physical purge is not scheduled. No publishing was performed.