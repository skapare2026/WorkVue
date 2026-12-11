#!/usr/bin/env bash
set -euo pipefail
# Only builds: never deploys hosted code or applies migrations.
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"
MODE="${1:-}"
SDK_PACKAGES=("platforms;android-36" "build-tools;36.0.0" "build-tools;35.0.0" "platform-tools")
fail() { echo "$*" >&2; exit 1; }
resolve_sdk() {
  local sdk="${ANDROID_SDK_ROOT:-${ANDROID_HOME:-}}"
  [[ -z "$sdk" && -d /usr/local/share/android-sdk ]] && sdk=/usr/local/share/android-sdk
  [[ -n "$sdk" && -d "$sdk" ]] || fail "Android SDK not found: set ANDROID_SDK_ROOT or ANDROID_HOME (checked '${sdk:-unset}')"
  export ANDROID_SDK_ROOT="$sdk" ANDROID_HOME="$sdk"
}
find_sdkmanager() {
  local c
  for c in "$ANDROID_SDK_ROOT/cmdline-tools/latest/bin/sdkmanager" "$ANDROID_SDK_ROOT"/cmdline-tools/*/bin/sdkmanager \
           "$ANDROID_SDK_ROOT/tools/bin/sdkmanager" "$(command -v sdkmanager 2>/dev/null || true)"; do
    if [[ -n "$c" && -x "$c" ]]; then SDKMANAGER="$c"; return 0; fi
  done
  fail "sdkmanager not found in $ANDROID_SDK_ROOT/cmdline-tools/*/bin or PATH"
}
preflight() {
  command -v java >/dev/null || fail 'Java is not installed on this runner'
  local java_major node_major
  java_major="$(java -version 2>&1 | head -1 | sed -E 's/.*version "([0-9]+).*/\1/')"
  [[ "$java_major" =~ ^[0-9]+$ && "$java_major" -ge 21 ]] || fail "Java 21 or newer is required (found '${java_major}')"
  node_major="$(node -v | sed -E 's/^v([0-9]+).*/\1/')"
  [[ "$node_major" =~ ^[0-9]+$ && "$node_major" -ge 22 ]] || fail "Node.js 22 or newer is required (found '${node_major}')"
  resolve_sdk
  find_sdkmanager
  export PATH="$(dirname "$SDKMANAGER"):$ANDROID_SDK_ROOT/platform-tools:$PATH"
  local pkg missing=()
  for pkg in "${SDK_PACKAGES[@]}"; do [[ -d "$ANDROID_SDK_ROOT/${pkg//;//}" ]] || missing+=("$pkg"); done
  (yes 2>/dev/null || true) | "$SDKMANAGER" --sdk_root="$ANDROID_SDK_ROOT" --licenses > /dev/null
  if (( ${#missing[@]} )); then "$SDKMANAGER" --sdk_root="$ANDROID_SDK_ROOT" --install "${missing[@]}"; fi
  for pkg in "${SDK_PACKAGES[@]}"; do [[ -d "$ANDROID_SDK_ROOT/${pkg//;//}" ]] || fail "Android SDK package still missing: $pkg"; done
  # Codemagic runs each step in a new shell; CM_ENV carries the SDK paths to later steps.
  if [[ -n "${CM_ENV:-}" ]]; then
    printf 'ANDROID_SDK_ROOT=%s\nANDROID_HOME=%s\nPATH=%s\n' "$ANDROID_SDK_ROOT" "$ANDROID_SDK_ROOT" "$PATH" >> "$CM_ENV"
  fi
  echo "Preflight OK: Java $java_major, Node $node_major, SDK $ANDROID_SDK_ROOT, sdkmanager $SDKMANAGER"
}
case "$MODE" in
  preflight) preflight ;;
  prepare)
    preflight
    if [[ -z "${GOOGLE_SERVICES_JSON_BASE64:-}" && -z "${GOOGLE_SERVICES_JSON:-}" ]]; then
      for name in GOOGLE_SERVICES_JSON GOOGLE_SERVICES_JSON_BASE64; do
        if [[ -n "${!name+x}" ]]; then echo "$name is imported but its value is empty" >&2; else echo "$name is not present in this build" >&2; fi
      done
      echo 'Add GOOGLE_SERVICES_JSON (or GOOGLE_SERVICES_JSON_BASE64) to protected workvue_firebase variables' >&2
      exit 1
    fi
    node scripts/validate-android-firebase.mjs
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
      resolve_sdk
      "$ANDROID_SDK_ROOT/build-tools/36.0.0/apksigner" verify app/build/outputs/apk/release/app-release.apk
      jarsigner -verify app/build/outputs/bundle/release/app-release.aab > /tmp/workvue-aab-signature.txt
      grep -q 'jar verified' /tmp/workvue-aab-signature.txt || { echo 'AAB signature verification failed'; exit 1; }
    fi
    ;;
  *) echo 'Usage: bash scripts/cloud-android.sh preflight|prepare|debug|release' >&2; exit 1 ;;
esac