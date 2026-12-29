# shellcheck shell=bash
# Sourced by the ios and ios-storekit gates (job 304): the app and RunnerTests built once for the
# newest iPhone simulator installed, as `udid` and the products under `derived`. The ios gate's
# checks read the built app; both gates test it with xcodebuild test-without-building.
# Expects lib.sh sourced and the working directory app/.
log "phase config"
# Flutter can return empty Xcode settings on a cold runner after fetching
# Swift packages (52016517998). Retry only that config-only invocation on
# the same Mac. A compiler diagnostic or a failed test must stay red.
configure_simulator() (
  local config_log config_status
  config_log=$(mktemp)
  trap 'rm -f "$config_log"' EXIT
  set -- build ios --config-only --simulator --debug
  if flutter "$@" 2>&1 | tee "$config_log"; then
    return 0
  else
    config_status=("${PIPESTATUS[@]}")
  fi
  ((config_status[1] == 0)) || return "${config_status[1]}"
  [[ ${config_status[0]} == 1 && $(tail -n 3 "$config_log") == 'Building com.snacklist.app for simulator (ios)...
No Xcode build settings have been found. Please check possible errors above.
Encountered error while building for simulator.' ]] || return "${config_status[0]}"
  log "Xcode returned no simulator settings. Retrying configuration once."
  flutter "$@"
)
configure_simulator
# The newest iPhone, never on a one-device runtime such as Xcode 27's iOS-27-2-iPhone19-4 (job 306).
udid="${SNACKLIST_SIMULATOR_UDID:-$(xcrun simctl list devices available -j | python3 -c '
import json, re, sys
devices = json.load(sys.stdin)["devices"]
def version(runtime):
    return [int(n) for n in re.findall(r"\d+", runtime.rsplit("iOS", 1)[-1])]
ios = sorted((r for r in devices if re.search(r"\.SimRuntime\.iOS-[0-9-]+$", r)), key=version, reverse=True)
print(next(d["udid"] for r in ios for d in devices[r] if d["name"].startswith("iPhone")))')}"
log "phase build"
derived=build/ios/derived
# Three independent simulator jobs can share the operator's Mac. Limit
# parallel compiler work there without replacing Xcode or SwiftPM.
build_options=(build-for-testing)
if [[ ${SNACKLIST_MAC_CI:-} == 1 ]]; then build_options+=(-jobs 2); fi
xcodebuild "${build_options[@]}" -workspace ios/Runner.xcworkspace -scheme Runner -configuration Debug \
  -destination "id=$udid" -derivedDataPath "$derived" COMPILER_INDEX_STORE_ENABLE=NO

# Three booted runtimes put the operator's 24 GB Mac under memory pressure.
# The parent owns descriptor 8 until cleanup. Hosted jobs have their own VM.
if [[ ${SNACKLIST_MAC_CI:-} == 1 ]]; then
  log "phase wait for simulator"
  /usr/bin/python3 -I -S -c 'import fcntl; fcntl.flock(8, fcntl.LOCK_EX)'
  log "phase simulator acquired"
fi
