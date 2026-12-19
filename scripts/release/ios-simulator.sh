#!/usr/bin/env bash
# Called from app/ after RunnerTests. Reuse the compiled simulator dependencies
# and keep the UI test target, scheme and results outside the shipping project.
set -euo pipefail
device=$1 derived=$2 out=$3
here=$(cd "$(dirname "$0")" && pwd)
name="Snacklist verification"
if [[ ${GITHUB_ACTIONS:-} == true && ${RUNNER_ENVIRONMENT:-} == github-hosted ]]; then
  name=""
fi
xcrun simctl list devices available --json | jq -e --arg id "$device" --arg name "$name" '
  [.devices[][] | select(.udid == $id and .state == "Booted"
    and (.deviceTypeIdentifier | startswith("com.apple.CoreSimulator.SimDeviceType.iPhone-"))
    and ($name == "" or .name == $name))] | length == 1' >/dev/null ||
  { echo "Use a dedicated Snacklist verification iPhone simulator." >&2; exit 1; }

work=$(mktemp -d "$out/snacklist-recovery.XXXXXXXX")
bundle check >/dev/null || BUNDLE_FROZEN=true bundle install
bundle exec ruby "$here/ios-smoke.rb" "$work"
# Limit overrides to this one build. The real app's entry point and the
# generated Xcode config are left alone. All test traffic stays on loopback.
xcodebuild build -workspace ios/Runner.xcworkspace -scheme Runner -configuration Debug \
  -destination "id=$device" -derivedDataPath "$derived" -disableAutomaticPackageResolution \
  COMPILER_INDEX_STORE_ENABLE=NO FLUTTER_TARGET=test_driver/update_gate_probe.dart \
  DART_DEFINES="$(printf '%s' 'SUPABASE_URL=http://127.0.0.1:1' | base64)"
xcrun simctl install "$device" "$derived/Build/Products/Debug-iphonesimulator/Runner.app"
# Prefer a launch without a permission prompt. If SpringBoard still asks
# on this runtime, the UI test explicitly declines Siri on this simulator.
xcrun simctl privacy "$device" revoke siri com.snacklist.app
result="$work/recovery.xcresult"
xcodebuild test -project "$work/SnacklistRecovery.xcodeproj" -scheme SnacklistRecovery \
  -configuration Debug -destination "id=$device" -parallel-testing-enabled NO \
  -derivedDataPath "$work/Derived" -resultBundlePath "$result"
xcrun xcresulttool get test-results summary --path "$result" |
  jq -e '.result == "Passed" and .passedTests == 1 and .skippedTests == 0 and .failedTests == 0' >/dev/null
xcrun xcresulttool export attachments --path "$result" --output-path "$work/attachments" >/dev/null
echo "Update, retry and sign-in passed. Screenshots in $work/attachments"
