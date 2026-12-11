# WORKVUE iOS cloud build (Codemagic)

Workflows in `codemagic.yaml` (Android workflows unchanged):
- `ios-unsigned` — compile check on macOS (Xcode 16.4). Produces an unsigned IPA that cannot be installed. Firebase plist optional.
- `ios-testflight` — signed App Store IPA, uploaded to TestFlight only (`submit_to_app_store: false`). Firebase plist required.

## Variables (group `workvue_firebase`, Secret enabled)
- `GOOGLE_SERVICE_INFO_PLIST_BASE64` — Base64 of the public `GoogleService-Info.plist` for project workvue-68bd6, bundle `com.skapare.workvue`. Raw XML is also accepted under `GOOGLE_SERVICE_INFO_PLIST`. Never a service-account key.

## Apple setup (owner)
1. Apple Developer Program membership for Skapare Group.
2. Register App ID `com.skapare.workvue` with Push Notifications and Background Modes (Location updates, Remote notifications).
3. App Store Connect: create app "WORKVUE – HR & Workforce" with that bundle ID.
4. App Store Connect → Users and Access → Integrations → App Store Connect API: create a key (App Manager), download the .p8 once.
5. Codemagic → Team settings → Integrations → Developer Portal: add the key, name it exactly `WORKVUE App Store Connect`.
6. Codemagic → Code signing identities → iOS: generate/upload an Apple Distribution certificate and fetch an App Store profile for `com.skapare.workvue`.
7. Firebase workvue-68bd6 → Cloud Messaging → upload an APNs auth key (.p8) for iOS push.

## Pending in code
- Firebase iOS SDK (FirebaseMessaging) is not yet linked in the Xcode project; push code is behind `canImport` and stays off until it is added.
- Nothing has run on a real iPhone.
