#!/usr/bin/env bash
set -euo pipefail
# Only builds: never deploys hosted code, applies migrations or releases to the App Store.
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"
MODE="${1:-}"
PROJECT=ios/App/App.xcodeproj
fail() { echo "$*" >&2; exit 1; }
has_plist() { [[ -n "${GOOGLE_SERVICE_INFO_PLIST_BASE64:-}${GOOGLE_SERVICE_INFO_PLIST:-}" ]]; }
preflight() {
  [[ "$(uname)" == Darwin ]] || fail 'iOS builds need a macOS build machine'
  command -v xcodebuild >/dev/null || fail 'Xcode is not installed on this runner'
  local xcode_major node_major
  xcode_major="$(xcodebuild -version | head -1 | sed -E 's/Xcode ([0-9]+).*/\1/')"
  [[ "$xcode_major" =~ ^[0-9]+$ && "$xcode_major" -ge 16 ]] || fail "Xcode 16 or newer is required (found '${xcode_major}')"
  node_major="$(node -v | sed -E 's/^v([0-9]+).*/\1/')"
  [[ "$node_major" -ge 22 ]] || fail "Node.js 22 or newer is required (found '${node_major}')"
  grep -q 'PRODUCT_BUNDLE_IDENTIFIER = com.skapare.workvue;' "$PROJECT/project.pbxproj" || fail 'Bundle ID must be com.skapare.workvue'
  for key in NSLocationWhenInUseUsageDescription NSLocationAlwaysAndWhenInUseUsageDescription NSCameraUsageDescription; do
    /usr/libexec/PlistBuddy -c "Print :$key" ios/App/App/Info.plist >/dev/null || fail "Info.plist is missing $key"
  done
  echo "Preflight OK: Xcode $xcode_major, Node $node_major"
}
prepare() {
  local require_firebase="$1"
  preflight
  if has_plist; then
    node scripts/validate-ios-firebase.mjs
    gem list -i xcodeproj >/dev/null || gem install xcodeproj --no-document
    ruby scripts/ios-add-firebase-plist.rb
  elif [[ "$require_firebase" == yes ]]; then
    fail 'Add GOOGLE_SERVICE_INFO_PLIST_BASE64 to the protected workvue_firebase group'
  else
    echo 'No iOS Firebase plist: compiling without push notifications'
  fi
  bun run build
  bunx cap sync ios
  local n="${BUILD_NUMBER:-1}"
  sed -i '' -E "s/CURRENT_PROJECT_VERSION = [0-9]+;/CURRENT_PROJECT_VERSION = $((1000 + n));/" "$PROJECT/project.pbxproj"
}
case "$MODE" in
  preflight) preflight ;;
  prepare-unsigned) prepare no ;;
  prepare-signed) prepare yes ;;
  unsigned)
    xcodebuild -project "$PROJECT" -scheme App -configuration Release -sdk iphoneos -destination 'generic/platform=iOS' \
      -archivePath build/WORKVUE.xcarchive CODE_SIGNING_ALLOWED=NO CODE_SIGNING_REQUIRED=NO archive
    mkdir -p build/Payload && cp -R build/WORKVUE.xcarchive/Products/Applications/App.app build/Payload/
    (cd build && zip -qry WORKVUE-unsigned.ipa Payload)
    echo 'Unsigned IPA built (compile check only; cannot be installed on a phone)'
    ;;
  *) echo 'Usage: bash scripts/cloud-ios.sh preflight|prepare-unsigned|prepare-signed|unsigned' >&2; exit 1 ;;
esac
