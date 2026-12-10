# WORKVUE Android

The maintained Android application is in this directory. Follow `docs/android-deployment.md` at the repository root. Package identity is `com.skapare.workvue`.

This is an HTTPS-hosted Capacitor application, not an offline static export of the HRMS. Keep the hosted service available. Native plugins are real Android implementations; they are not evidence of physical-device certification.

Never put signing keys, passwords, service accounts or customer exports in source control. Put the Android Firebase public configuration in `app/google-services.json` locally only. Device and Play acceptance testing remain mandatory.
