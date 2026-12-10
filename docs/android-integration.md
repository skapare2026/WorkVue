# WORKVUE Android background GPS integration

For the shared cross-platform overview and iPhone setup, read `mobile-integration.md` and `ios-integration.md`. The shared backend accepts both Android and iOS; platform labels are not inferred from browser user-agent strings.

## Delivery status

**Implemented in WORKVUE:** Capacitor 8 dependencies and secure hosted-shell configuration; a typed `WorkvueLocation` bridge; existing employee login/check-in integration; device registration, health, configuration and offline batch APIs; session/shift/tenant/eligibility/retention validation; live map/filter/report/device-health dashboard; configurable organization GPS hours, categories, 2–5 minute intervals, signal timeout, manager visibility and privacy notice.

**Update, Dec 9 2026:** a buildable Android application, Java `WorkvueLocation` plugin/service, Keystore session storage, camera and push-registration integration now exist. Follow `android-deployment.md` and `android-native-qa.md` for the current implementation and verification. No real Android device, signed release or Play approval has been verified. Firebase delivery is blocked pending owner configuration and the separately approved registration deployment. Browser fallback is unchanged.

**Android Studio / owner required:** configure Firebase, build/sign/install, and complete physical-device tests. The shell and service are already implemented; do not regenerate the Android platform or merge the old fragments. The offline-queue design below is a future extension, not an enabled feature.

## 1. Android shell

Dependencies installed: `@capacitor/core`, `@capacitor/android`, `@capacitor/cli` version 8 (locked in bun.lock). Use the Node/JDK/Android SDK versions required by the installed Capacitor release; verify these in Android Studio before building.

```sh
bunx cap sync android
bunx cap open android
```

`capacitor.config.ts` uses the secure hosted WORKVUE site because TanStack Start needs its live server; `native-shell/index.html` is only a connection fallback, not a static export. Publish approved web changes before testing the production shell. For staging change `server.url` to a trusted staging HTTPS origin; never use cleartext, wildcard navigation or an untrusted host. Remote-hosted app policy must be reviewed before Play submission. Restrict navigation and native bridge exposure to the WORKVUE origin in the Android WebView; open external links in the system browser and never expose the GPS bridge on arbitrary content.

The root `android/` project already declares the actual service, plugins and required permissions. The older fragments are archival guidance only. `MainActivity` registers the real plugins before `super.onCreate`. No privileged database key belongs in the APK.

## 2. Shared native plugin contract

The implemented Java plugin named **WorkvueLocation** matches `src/lib/native-gps.ts`; the following table also documents the shared iPhone handoff:

| Method | Result / responsibility |
| --- | --- |
| `getHealth()` | Return `{ installationId, deviceName, permission, running, pendingCount }` from real permission/service/queue state. Generate installation UUID once on device; it is an identifier, not a credential. |
| `requestPermissions()` | Explain the organization's privacy notice, request precise foreground permission first, then the permitted background flow and notification permission; return real health, never assume grants. |
| `configure({endpoint,accessToken,refreshToken,deviceId})` | Validate HTTPS allowlisted WORKVUE origin; encrypt tokens in Android Keystore-backed storage. Bind queue/account/device together; never log tokens. |
| `start({sessionId,stopAt,intervalMinutes,notice,retentionDays,serverTime})` | Verify permissions, backend session and stop time; start the location foreground service from a visible user action. Start is idempotent. Calculate monotonic stop deadline from backend clock; never extend it from device wall-clock changes. |
| `stop()` | Remove location callbacks immediately, stop foreground service/notification, cancel collection jobs, and report stopped health if connected. Keep only valid already-captured encrypted queue records for later sync. |

An Android shell without this implemented plugin still shows browser-only / no registered-native-device states. OAuth must be tested in the WebView/system-browser return flow with trusted deep/app links; configure verified Android app links and keep current company/invitation checks. Do not bypass email confirmation or invitation membership. Native session refresh uses the user's ordinary auth refresh endpoint with the public application key only; never service-role credentials. Refresh failure stops collection and requires sign-in. Do not expose refresh tokens to external navigation or logs.

## 3. Service implementation requirements

Use Google's `FusedLocationProviderClient` with `LocationRequest.Builder` at the server-selected 2–5 minute interval. Do not use JavaScript timers or WorkManager for continuous location sampling: WorkManager periodic work has a 15-minute minimum and is only suitable for deferred queue synchronization. Use one foreground service with `foregroundServiceType="location"`, created while the employee actively checks in and has granted permission. Android 12+ background-start restrictions and Android 14+ while-in-use/foreground-service permission restrictions must be respected. On Android 11+ request background access separately through the system-supported settings flow; never request foreground and background together. Approximate permission must not be misrepresented as precise GPS. Require a visible persistent notification: **“WORKVUE · Work location tracking active until [shift end]”**, with a privacy/stop action. If notifications are denied, explain the limitation and do not claim a persistent notification is visible.

Before every capture check the monotonic deadline, actual permissions/location-provider state, locally cached signed-in account/session and latest authorized backend configuration. Stop on checkout, shift end, sign-out, revoked permission or device, ineligible category, disabled tracking, or rejected membership/entitlement. Check-out must stop native sampling *before* the network request. If an offline checkout cannot reach the backend, stop locally immediately, show attendance as pending/not confirmed, and do not fabricate a server attendance timestamp. Ordinary attendance punches require connectivity.

Send authenticated heartbeat at the organization's GPS interval and on permission/service/connectivity changes. Each response includes `start_allowed` and the authoritative deadline; obey stop instructions immediately. Keep the native service's own deadline enforcement independent of the WebView (the WebView stops executing when suspended). Do not silently restart from boot, force-stop or expired sessions. Android battery saver, Doze, OEM task killers and force-stop can interrupt service; expose stale/unavailable health rather than promising uninterrupted tracking.

Working hours are IST, inherited from each company's attendance settings unless explicitly overridden. Relux Electric (Demo) alone is configured 10:00–19:00, nine hours; other customers were not given this override. Overnight windows are supported by backend session boundaries; the current attendance punch model remains work-date based, so overnight check-out must be reviewed with the attendance team before offering overnight mobile shifts commercially.

## 4. Future encrypted offline queue (not enabled)

The current Android service stops on connection/authorization failure and collects no offline locations. The following design requires a separate approved implementation; it must not be advertised as delivered.

Implement Room with encrypted record payloads using AES-GCM keys held in Android Keystore (or a reviewed encrypted SQLite implementation compatible with Room). Disable backups for tokens and location records. Store `{id UUID, device_id, session_id, lat, lng, accuracy, captured_at UTC}` only after authorized capture, plus monotonic elapsed timestamp to detect wall-clock changes. Queue no location outside `[session start, min(checkout, shift end))`. Use a bounded queue and delete expired records using organization retention. Never use WebView localStorage, unencrypted Preferences, console logging or a public directory for raw GPS records or credentials.

On network restoration use WorkManager one-time work with CONNECTED constraint and bounded backoff, retaining original capture time/record UUID. Send ordered batches of 1–100, grouped by original session, including closed sessions. The backend uses server receive timestamps for health/attendance and checks original capture bounds for offline records; it rejects future, expired, after-checkout, outside-hours, mismatched-session and too-frequent points. Do not overwrite capture time with synchronization time. Remove `stored` and `duplicate` acknowledgments; remove/quarantine terminal `rejected` and `too_soon` entries with a visible reason, never retry them endlessly. Retain records on transport/401 failures, refresh once if possible, stop sampling on revoked auth, and ask the employee to sign in. Queue partitions never move between users or companies. Purge them on account removal/explicit privacy deletion; explain unsynced-record loss when changing accounts.

Offline collection cannot learn an administrator's remote disable immediately: it must always honor its previously authorized shift deadline and refresh configuration when connectivity returns. Backend rejection prevents revoked data being persisted; if immediate remote revocation during outages is a requirement, disable offline collection entirely or use short-lived authorization leases. Do not claim instantaneous remote stop on an offline phone.

## 5. Authenticated backend API

Endpoint: `POST /api/public/mobile/v1/location` on the trusted WORKVUE origin. Send `Authorization: Bearer <employee access token>` and JSON content type. Although the URL is public, **every request verifies the user's session** and every operation validates membership/device/employee through database functions as the caller; no admin client is used. Ownership/company IDs supplied by clients are not accepted. Responses use `Cache-Control: no-store`.

| Action | Body beyond `action` | Result |
| --- | --- | --- |
| `register` | `installation_id` UUID, `name` (1–100 chars), `platform` android/ios | Device record derived from authenticated active employee/company. |
| `health` | `device_id`, `permission` required/foreground/background/denied, `running` boolean, `pending_count` 0–100000 | Current server configuration; heartbeat timestamp is server-generated. |
| `config` | `device_id` | `enabled`, `eligible`, `interval_minutes`, `retention_days`, `notice`, `server_time`, `session_id`, `stop_at`, `start_allowed`. |
| `check_in` / `check_out` | `device_id`, optional `lat/lng/accuracy/captured_at/error` | `punch` with session/stop time plus `previous_config`; request fresh `config` after success. |
| `sync` | `device_id`, `session_id`, `points: [{id,lat,lng,accuracy,captured_at}]` | Per-record `results`: stored/duplicate/too_soon/rejected; fresh `config` to enforce stop. |

Legacy unregistered `point` calls no longer count as native integration; upgrade callers to `register → health → punch → config → sync`. Attendance times always remain server-generated; callers cannot submit check-in times. Missing/invalid tokens return 401, invalid input 400, unauthorized device/session 403. Strict input schemas reject ownership overrides. Duplicate IDs do not create duplicate locations. Both direct RPC and API calls enforce bounds.

New customer GPS settings default to **disabled**, with a **three-minute target**. Existing customer settings are preserved; Relux alone is explicitly enabled with its nine-hour window. The three-minute setting is a sampling target, not a guaranteed background delivery SLA.

Registered means an authenticated handshake, not cryptographic proof of an unmodified Android installation. Active additionally requires recent accepted GPS, current service-running health and a live authorized session. A client can report false sensor health; Play Integrity/device attestation and mock-location checks are an additional external hardening task if required. GPS is never proof against spoofing.

Dashboard manager visibility follows direct reporting lines only when the company allows it; HR sees their own company and employees see themselves. Location reads are bounded by configured retention. Physical deletion is the existing HR **Apply retention now** operation; no automatic deletion job was scheduled in this delivery. Schedule at most a daily approved maintenance job if automatic physical deletion is required, and verify it with retention tests.

## 6. Testing checklist

- [ ] Build/run the Kotlin plugin on real Android 10, 11, 12, 13, 14+ devices and current target SDK; test OEM battery restrictions.
- [ ] Existing company-code login, email confirmation/invitation, password reset, token refresh and sign-out still work in the Android shell.
- [ ] Register device with linked active employee; nonmembers/inactive/unlinked users and another company's device/session must be refused.
- [ ] Precise/approximate, denied, foreground-only and background grants; provider disabled; notification denied; permission revoked mid-shift.
- [ ] Successful check-in starts service only after permission/shift validation; visible notification persists minimized and screen locked for at least 30 minutes.
- [ ] Real stored GPS advances Active state; registration/heartbeat alone must not. Stale heartbeat or GPS yields unavailable; browser cannot claim native active.
- [ ] Configure 2, 3, 4 and 5 minute intervals; reject 1 and 6; verify battery impact and realistic update timing.
- [ ] Relux nine-hour boundary: no captures before 10:00 or at/after 19:00 IST; another company's hours remain unchanged.
- [ ] Check-out after shift still records attendance but no outside-hours location; check-out/shift completion immediately stops local sensor callbacks.
- [ ] Airplane mode retains encrypted in-session points; reconnect synchronizes once with original capture times, including after checkout; reject future/outside-session/expired captures.
- [ ] Duplicate batch, out-of-order batch, too-frequent records, wrong device, wrong user, company switch, auth expiry and revoked device.
- [ ] Change working hours, category, module entitlement and manager access; backend obeys changes even if UI is stale.
- [ ] No GPS capture after sign-out, force-stop or reboot; service cannot silently resurrect stale authorization.
- [ ] Date/employee filters, last capture vs receipt time, check-in/out markers, accuracy caveats, safe CSV, and pagination beyond 1,000 points.
- [ ] Retention hides expired locations; physical purge deletes only the authorized company's expired records.
- [ ] Security review APK, encrypted queue, logs, backups, trusted WebView origins and tokens; no privileged keys/private credentials embedded.
- [ ] Review Play background-location declaration, prominent disclosure, consent, privacy policy, foreground-service declaration and store distribution rules before release.

## References

- https://capacitorjs.com/docs/config
- https://capacitorjs.com/docs/android
- https://capacitorjs.com/docs/plugins/creating-plugins
- https://developer.android.com/develop/sensors-and-location/location/permissions
- https://developer.android.com/develop/sensors-and-location/location/permissions/background
- https://developer.android.com/develop/background-work/services/fgs/service-types
- https://developer.android.com/develop/background-work/background-tasks/persistent-work