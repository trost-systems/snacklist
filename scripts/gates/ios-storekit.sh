#!/usr/bin/env bash
# Job 304: RunnerTests' StoreKit tests (LifetimeStoreKitTests), in a job of their own beside the
# ios gate's: their simulator's first boot and xcodebuild's wait for it took 6 to 18 of that
# job's 23 to 35 min (scripts/ci-ios-phases.sh). The build is the ios gate's
# (scripts/ios/build-for-testing.sh); the tests run on an iOS 26.2 simulator, downloaded while it
# builds, whose storekitd still gives the local test store to an ad-hoc signed build (DECISIONS 127,
# job 306). Needs macOS.
set -euo pipefail
source "$(dirname "$0")/../lib.sh"
require_ci_flutter
cd "$REPO_ROOT/app"
# The StoreKit tests need storekitd to take Snacklist.storekit. From iOS 26.4 on it refuses that to
# this ad-hoc signed build ("not installed for development"); iOS 26.2's still takes it, so they
# run on a 26.2 simulator, and every one of them must pass (DECISIONS 127;
# scripts/ios-storekit-probe.sh checks other runtimes).
# GitHub's xcode-27 image has only iOS 27 runtimes. On a fresh one the first Ask to Buy purchase
# hangs and purchases carry over into the next run (job 306), so the gate downloads 26.2
# (8.4 GB, 7 to 13 min) while it builds.
storekit_ios=26.2
storekit_runtime() {
  xcrun simctl list runtimes -j | python3 -c '
import json, sys
for r in json.load(sys.stdin)["runtimes"]:
    if r["platform"] == "iOS" and r["isAvailable"] and r["version"].split(".")[:2] == sys.argv[1].split("."):
        iphones = {t["name"]: t["identifier"] for t in r["supportedDeviceTypes"] if t["productFamily"] == "iPhone"}
        name = next((n for n in ("iPhone 17 Pro", "iPhone 16 Pro", "iPhone 16") if n in iphones), list(iphones)[-1])
        print(r["identifier"], iphones[name]); break' "$storekit_ios"
}
outdir="${SNACKLIST_IOS_RESULTS:-/tmp}"
storekit_download="$outdir/snacklist-storekit-runtime.log"
if [[ -z $(storekit_runtime) ]]; then
  # One more try: a broken download should not fail the gate.
  { xcodebuild -downloadPlatform iOS -buildVersion "$storekit_ios" ||
    xcodebuild -downloadPlatform iOS -buildVersion "$storekit_ios"; } >"$storekit_download" 2>&1 &
  storekit_download_pid=$!
fi
source "$REPO_ROOT/scripts/ios/build-for-testing.sh"

# xcodebuild -downloadPlatform has exited 0 without a runtime simctl will list (run
# 46868237323: the build finished, the download process was already gone, and iOS 26.2 was
# still missing). A second download, in the foreground, is the same retry the first
# attempt already allows itself, and the log is what the next failure needs.
storekit_download_once() {
  xcodebuild -downloadPlatform iOS -buildVersion "$storekit_ios" >"$storekit_download" 2>&1 || {
    tail -c 2000 "$storekit_download" >&2
    echo "ios-storekit: downloading the iOS $storekit_ios simulator runtime failed" >&2
    return 1
  }
}
if [[ -n ${storekit_download_pid:-} ]]; then
  log "phase storekit_download"
  wait "$storekit_download_pid" || storekit_download_once
fi
log "phase storekit_boot iOS $storekit_ios"
read -r runtime devicetype <<<"$(storekit_runtime)"
if [[ -z ${runtime:-} ]]; then
  echo "ios-storekit: iOS $storekit_ios is not listed after the download; the log and another try follow" >&2
  tail -c 2000 "$storekit_download" >&2 || true
  storekit_download_once
  read -r runtime devicetype <<<"$(storekit_runtime)"
fi
[[ -n ${runtime:-} ]] || { echo "ios-storekit: the runner image has no iOS $storekit_ios simulator runtime for the StoreKit tests; run scripts/ios-storekit-probe.sh on it to find a runtime whose storekitd takes Snacklist.storekit and set storekit_ios (DECISIONS 127)" >&2; xcrun simctl list runtimes >&2 || true; exit 1; }
# Created and booted after the build: booting while it builds made the build 3 to 7 min slower on
# 3-core runners (job 118).
storekit_create() {
  storekit_udid="$(xcrun simctl create "Snacklist StoreKit" "$devicetype" "$runtime")"
  xcrun simctl boot "$storekit_udid"
  xcrun simctl bootstatus "$storekit_udid" -b || true
}
storekit_create
trap 'xcrun simctl delete "$storekit_udid" >/dev/null 2>&1 || true' EXIT

log "phase storekit_tests"
storekit_result="$outdir/snacklist-storekit-tests.xcresult"
storekit_log="$outdir/snacklist-storekit-tests.log"
# Minutes after this first boot of the runtime, an xcodebuild started on the loaded runner can see
# no simulator at all, while simctl lists this one. The default search gave up after about a
# minute ("Unable to find a device", 6 of 40 runs); xcodebuild picks the simulator up once its
# list fills, so it searches for 5 min (DECISIONS 164). Xcode 27 also exits at once with
# "Unable to find a destination" when that simulator has shut down and its runtime is null
# (run 46883316577, arch unknown). A new simulator is the same boot the gate already does.
storekit_search=300
storekit_run_tests() {
  rm -rf "$storekit_result"
  status=0
  xcodebuild test-without-building -workspace ios/Runner.xcworkspace -scheme Runner \
    -destination "id=$storekit_udid,arch=arm64" -destination-timeout "$storekit_search" -derivedDataPath "$derived" \
    -only-testing:RunnerTests/LifetimeStoreKitTests -parallel-testing-enabled NO -test-timeouts-enabled YES \
    -resultBundlePath "$storekit_result" 2>&1 | tee "$storekit_log" || status=$?
}
storekit_destination_missed() {
  grep -q -e "Unable to find a device matching the provided destination specifier" \
    -e "Unable to find a destination matching the provided destination specifier" "$storekit_log"
}
storekit_run_tests
if storekit_destination_missed; then
  echo "ios-storekit: xcodebuild did not see iOS $storekit_ios simulator $storekit_udid; creating another" >&2
  xcrun simctl delete "$storekit_udid" || true
  storekit_create
  storekit_run_tests
fi
if storekit_destination_missed; then
  echo "ios-storekit: xcodebuild listed no iOS $storekit_ios simulator $storekit_udid within ${storekit_search} s; no StoreKit test ran (DECISIONS 164)" >&2
  exit 1
fi
[[ -d $storekit_result ]] || exit "${status:-1}"
xcrun xcresulttool get test-results tests --path "$storekit_result" >"$outdir/snacklist-storekit-tests.json"
python3 - "$storekit_ios" "$outdir/snacklist-storekit-tests.json" <<'PY'
import json, sys
cases = []
def walk(node):
    if node.get("nodeType") == "Test Case":
        cases.append(node)
    for child in node.get("children", []):
        walk(child)
for node in json.load(open(sys.argv[2]))["testNodes"]:
    walk(node)
for case in cases:
    why = "; ".join(c.get("name", "") for c in case.get("children", [])) if case.get("result") != "Passed" else ""
    print("%s %s%s" % (case.get("result"), case.get("nodeIdentifier"), ": " + why if why else ""))
if not cases or any(c.get("result") != "Passed" for c in cases):
    sys.exit("ios-storekit: every LifetimeStoreKitTests case must pass on iOS %s (a skip means storekitd refused Snacklist.storekit)" % sys.argv[1])
PY
exit "${status:-0}"
