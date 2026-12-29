#!/usr/bin/env bash
# Run the real sourced helper with fake tools. Both iOS jobs use errexit.
set -euo pipefail
cd "$(dirname "$0")/../.."
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT

check() {
  local scenario=$1 expected=$2 calls=$3 result=0
  : >"$tmp/calls"
  SCENARIO="$scenario" CALLS="$tmp/calls" "$BASH" -euo pipefail >"$tmp/log" 2>&1 <<'SH' || result=$?
log() { echo "$*"; }
flutter() {
  [[ $* == 'build ios --config-only --simulator --debug' ]] || return 23
  printf C >>"$CALLS"
  case "$SCENARIO" in
    success|worker|build-error) return 0 ;;
    pub-error) echo 'Package resolution failed' >&2; return 1 ;;
    transient) if [[ $(cat "$CALLS") == CC ]]; then return 0; fi ;;
  esac
  echo 'Building com.snacklist.app for simulator (ios)...'
  if [[ $SCENARIO == project-error ]]; then echo 'error: Invalid project' >&2; fi
  echo 'No Xcode build settings have been found. Please check possible errors above.' >&2
  echo 'Encountered error while building for simulator.' >&2
  if [[ $SCENARIO == interrupted ]]; then return 130; fi
  return 1
}
xcodebuild() {
  [[ $1 == build-for-testing ]] || return 24
  if [[ $SCENARIO == worker ]]; then
    [[ $2 == -jobs && $3 == 2 && $4 == -workspace ]] || return 25
  else
    [[ $2 == -workspace ]] || return 26
  fi
  printf B >>"$CALLS"
  if [[ $SCENARIO == build-error ]]; then return 65; fi
}
SNACKLIST_SIMULATOR_UDID=test
unset SNACKLIST_MAC_CI
if [[ $SCENARIO == worker ]]; then
  SNACKLIST_MAC_CI=1
  exec 8<"$CALLS"
fi
source scripts/ios/build-for-testing.sh
if [[ $SCENARIO == worker ]]; then
  # The lock must stay held across processes after the helper returns.
  /usr/bin/python3 -I -S - "$CALLS" <<'PY'
import fcntl, sys
with open(sys.argv[1]) as other:
    try:
        fcntl.flock(other, fcntl.LOCK_EX | fcntl.LOCK_NB)
    except BlockingIOError:
        pass
    else:
        raise SystemExit("Another simulator could start during the gate")
    fcntl.flock(8, fcntl.LOCK_UN)
    fcntl.flock(other, fcntl.LOCK_EX | fcntl.LOCK_NB)
PY
fi
SH
  if [[ $result != "$expected" || $(cat "$tmp/calls") != "$calls" ]]; then
    echo "$scenario: exit $result, calls $(cat "$tmp/calls"), expected $expected and $calls" >&2
    cat "$tmp/log" >&2
    exit 1
  fi
}

# C is config only. B is the actual build, which must never repeat.
check success 0 CB
check worker 0 CB
check transient 0 CCB
check persistent 1 CC
check project-error 1 C
check pub-error 1 C
check interrupted 130 C
check build-error 65 CB
echo "iOS simulator configuration checks passed"
