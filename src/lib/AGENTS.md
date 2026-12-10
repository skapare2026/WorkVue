# Server security
- Platform privileged-client helpers verify staff membership and explicit organization MFA policy before importing the client — why: screens are not authorization.
- `mfa-policy.ts` checks explicit organization policy; actual aal2 remains required to change authenticators or issue recovery codes — why: optional login must not weaken factor management.
- Public legal identity uses an explicit-column read function; raw settings are privileged-only — why: future internal columns must stay private.
- Geo-fence checks run only in `attendance_punch_geo` against active `geofence_assignments`; plain `attendance_punch` is refused when GPS/geo-fencing applies, and outcomes go to `attendance_location_events` — why: clients must not bypass distance validation.
- Resolve the generated browser client through an exact Vite alias to `native-backend` for Android and iOS; preserve the relative generated-client import for browser/SSR — why: native sessions use Keystore/Keychain without editing generated integration files or changing web storage.
- Android location requests require fresh server permission, a live attendance session and an elapsed-time stop deadline; stop on offline/auth errors and never auto-restart at boot — why: background collection must fail closed, not merely rely on rejected uploads.
- Push sending only through `sendPushNotification` → `sendCompanyPush`: sender role per `push-rules.ts`, company from verified membership, devices filtered to current company members, stale tokens deleted, every send audited — why: no cross-organization delivery.
