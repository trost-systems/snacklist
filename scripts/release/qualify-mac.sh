#!/usr/bin/env bash
# Run only from a reviewed checkout on a trusted Mac. No runner registration,
# attached phones, live accounts, store keys or paid device service.
set -euo pipefail
cd "$(dirname "$0")/../.."
[[ $(uname -s) == Darwin && -z ${GITHUB_ACTIONS:-} ]] || { echo "Use a trusted Mac" >&2; exit 1; }
[[ $# -le 1 ]] || exit 2
out=$(mktemp -d "${TMPDIR:-/tmp}/snacklist-native.XXXXXXXX")
echo "Native evidence: $out"
export SNACKLIST_IOS_RESULTS="$out"
git rev-parse HEAD >"$out/commit"
git status --porcelain >"$out/changes"

run_ios() (
  set -euo pipefail
  local info model runtime simulator
  info=$(xcrun simctl list runtimes -j)
  jq -e 'any(.runtimes[]; .isAvailable and .platform == "iOS" and (.version|startswith("26.2")))' <<<"$info" >/dev/null ||
    { echo "Install the iOS 26.2 simulator for the StoreKit tests." >&2; exit 1; }
  read -r runtime model < <(jq -r '[.runtimes[]|select(.platform=="iOS" and .isAvailable)]|
    sort_by(.version|split(".")|map(tonumber))|last|
    [.identifier, (.supportedDeviceTypes|map(select(.name|startswith("iPhone")))|first.identifier)]|@tsv' <<<"$info")
  # Workers can compile in parallel. Hold a single simulator slot from
  # the end of each build until its device is deleted. Explicitly unlock
  # even if a background Xcode process inherited the descriptor.
  if [[ ${SNACKLIST_MAC_CI:-} == 1 ]]; then
    exec 8</private/var/snacklist-ci/simulator.lock
    release_simulator() { /usr/bin/python3 -I -S -c 'import fcntl; fcntl.flock(8, fcntl.LOCK_UN)'; }
    trap release_simulator EXIT
  fi
  # StoreKit boots its own runtime. Release this gate's device first, even
  # on a test failure, so parallel workers need at most one device each.
  (
    simulator=$(xcrun simctl create "Snacklist verification" "$model" "$runtime")
    trap 'xcrun simctl delete "$simulator" >/dev/null' EXIT
    export SNACKLIST_SIMULATOR_UDID="$simulator"
    scripts/gates/ios.sh
  )
  if [[ ${SNACKLIST_MAC_CI:-} == 1 ]]; then release_simulator; fi
  scripts/gates/ios-storekit.sh
)

run_android() (
  set -euo pipefail
  local sdk
  sdk=${ANDROID_HOME:-"$HOME/Library/Android/sdk"}
  export ANDROID_HOME="$sdk" ANDROID_SDK_ROOT="$sdk" SNACKLIST_ANDROID_RESULTS="$out"
  export GRADLE_USER_HOME="${SNACKLIST_MAC_GRADLE:-$HOME/Library/Caches/SnacklistRelease/gradle}"
  export GRADLE_RO_DEP_CACHE="$HOME/.gradle/caches"
  JAVA_HOME=$(/usr/libexec/java_home -v 17)
  export JAVA_HOME PATH="$sdk/emulator:$sdk/cmdline-tools/latest/bin:$sdk/platform-tools:$JAVA_HOME/bin:$PATH"
  mkdir -p "$GRADLE_USER_HOME"
  scripts/gates/android.sh
)

case ${1:-all} in
  ios) run_ios ;;
  android) run_android ;;
  all) run_android; run_ios ;;
  *) echo "Use ios, android or all" >&2; exit 2 ;;
esac
echo "Native checks passed. Evidence: $out"
