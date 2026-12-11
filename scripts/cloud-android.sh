#!/usr/bin/env bash
set -euo pipefail
# Only builds: never deploys hosted code or applies migrations.
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"
MODE="${1:-}"
case "$MODE" in
  prepare)
    : "${ANDROID_SDK_ROOT:=${ANDROID_HOME:-}}"
    : "${ANDROID_SDK_ROOT:?Android SDK is required on the cloud runner}"
    export ANDROID_SDK_ROOT ANDROID_HOME="$ANDROID_SDK_ROOT"
    if [[ -z "${GOOGLE_SERVICES_JSON_BASE64:-}" && -z "${GOOGLE_SERVICES_JSON:-}" ]]; then
      for name in GOOGLE_SERVICES_JSON GOOGLE_SERVICES_JSON_BASE64; do
        if [[ -n "${!name+x}" ]]; then echo "$name is imported but its value is empty" >&2; else echo "$name is not present in this build" >&2; fi
      done
      echo 'Add GOOGLE_SERVICES_JSON (or GOOGLE_SERVICES_JSON_BASE64) to protected workvue_firebase variables' >&2
      exit 1
    fi
    node scripts/validate-android-firebase.mjs
    sdkmanager "platforms;android-36" "build-tools;36.0.0" "platform-tools"
    printf 'sdk.dir=%s\n' "$ANDROID_SDK_ROOT" > android/local.properties
    bun run build
    bunx cap sync android
    chmod +x android/gradlew
    ;;
  debug|release)
    export WORKVUE_VERSION_CODE="${WORKVUE_VERSION_CODE:-$((1000 + ${BUILD_NUMBER:-1}))}"
    [[ "$WORKVUE_VERSION_CODE" =~ ^[1-9][0-9]*$ ]] || { echo 'Version code must be a positive integer'; exit 1; }
    if [[ "$MODE" == release ]]; then
      : "${CM_KEYSTORE_PATH:?Upload workvue_upload_key in Codemagic Code signing identities}"
      : "${CM_KEYSTORE_PASSWORD:?Missing signing store password}"
      : "${CM_KEY_ALIAS:?Missing signing alias}"
      : "${CM_KEY_PASSWORD:?Missing signing key password}"
      test -f "$CM_KEYSTORE_PATH"
    fi
    cd android
    ./gradlew :app:testDebugUnitTest --no-daemon --max-workers=2
    if [[ "$MODE" == debug ]]; then
      ./gradlew :app:assembleDebug --no-daemon --max-workers=2
    else
      ./gradlew :app:assembleRelease :app:bundleRelease --no-daemon --max-workers=2
      SDK="${ANDROID_SDK_ROOT:-${ANDROID_HOME:-}}"
      "${SDK:?Android SDK required}/build-tools/36.0.0/apksigner" verify app/build/outputs/apk/release/app-release.apk
      jarsigner -verify app/build/outputs/bundle/release/app-release.aab > /tmp/workvue-aab-signature.txt
      grep -q 'jar verified' /tmp/workvue-aab-signature.txt || { echo 'AAB signature verification failed'; exit 1; }
    fi
    ;;
  *) echo 'Usage: bash scripts/cloud-android.sh prepare|debug|release' >&2; exit 1 ;;
esac