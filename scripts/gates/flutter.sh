#!/usr/bin/env bash
# Generated l10n matches the ARB files, format, analyze with infos as errors, unit and widget tests;
# the same for the Widgetbook (app/widgetbook/). --no-tests leaves the tests out (scripts/push-checks.sh).
set -euo pipefail
source "$(dirname "$0")/../lib.sh"
tests=1
[[ ${1:-} == --no-tests ]] && tests=0
require_ci_flutter
no_posthog_in_ci
# A memory-constrained local VM can run the exact same suite in fewer
# workers. The hosted runner keeps the concurrency in dart_test.yaml.
test_args=()
if [[ -n ${FG_FLUTTER_TEST_CONCURRENCY:-} ]]; then
  [[ $FG_FLUTTER_TEST_CONCURRENCY =~ ^[1-9][0-9]*$ ]] || exit 2
  test_args+=("--concurrency=$FG_FLUTTER_TEST_CONCURRENCY")
fi
# When Flutter is the longest gate, hosted CI runs checks and Widgetbook
# in one job and partitions all app tests across the other three. Local
# verification and nightly CI always run the ordinary combined gate.
part=${FG_FLUTTER_PART:-full}
[[ $part == full || ( $tests == 1 && $part =~ ^(checks|tests-[123])$ ) ]] || exit 2
cd "$REPO_ROOT/app"
# Resolve once per package. Implicit pub gets in analyze/test bypass the
# enforced lock and rewrite Widgetbook's path version after restoration.
flutter pub get --enforce-lockfile >/dev/null
flutter gen-l10n
if [[ $part == tests-* ]]; then
  batch=$(mktemp)
  trap 'rm -f "$batch"' EXIT
  "$REPO_ROOT/scripts/ci/flutter-batch.sh" "${part#tests-}" > "$batch"
  mapfile -d '' -t files < "$batch"
  (( ${#files[@]} > 0 ))
  flutter test --no-pub "${test_args[@]}" "${files[@]}"
  exit 0
fi
git diff --exit-code -- lib/l10n || {
  echo "app/lib/l10n does not match the ARB files: run flutter gen-l10n in app/ and commit lib/l10n" >&2
  exit 1
}
dart format --output=none --set-exit-if-changed lib test || {
  echo "dart format would change the files above: run dart format lib test in app/ and commit" >&2
  exit 1
}
flutter analyze --no-pub --fatal-infos
if [[ $tests == 1 && -n ${INCIDENT_BASE:-} ]]; then
  (cd "$REPO_ROOT" && node scripts/release/prove-repair.mjs)
fi
[[ $tests == 0 || $part == checks ]] || flutter test --no-pub "${test_args[@]}"

# Job 52: the Widgetbook (app/widgetbook/, its own package) under the same rules; its tests render
# every story in light and dark. scripts/widgetbook.sh builds it for the web.
cd "$REPO_ROOT/app/widgetbook"
# pub's own message does not say which package's lock it refused.
# The path dependency records the app version. Copy that one field from
# app/pubspec.yaml for this check and put the lock back, so a marketing-version
# bump stays the one line in app/pubspec.yaml. A dependency change still fails
# the enforced lock, and the message below.
lock=pubspec.lock
bak="$(mktemp)"
cp "$lock" "$bak"
restore_lock() {
  if [[ -f "$bak" ]]; then
    cp "$bak" "$lock"
    rm -f "$bak"
  fi
}
trap restore_lock EXIT
python3 - "$REPO_ROOT/app/pubspec.yaml" "$lock" <<'PY'
import pathlib, re, sys

pubspec, lock = sys.argv[1:]
version = re.search(r"^version:\s*(\S+)\s*$", pathlib.Path(pubspec).read_text(), re.M)
if version is None:
    sys.exit("app/pubspec.yaml has no version line")
text = pathlib.Path(lock).read_text()
pattern = r'(^  family_groceries:\n(?:    .*\n)*?^    source: path\n    version: ")[^"]+(")'
new, count = re.subn(pattern, r"\g<1>" + version.group(1) + r"\2", text, count=1, flags=re.M)
if count != 1:
    sys.exit("app/widgetbook/pubspec.lock has no path dependency on family_groceries")
pathlib.Path(lock).write_text(new)
PY
flutter pub get --enforce-lockfile >/dev/null || {
  echo "flutter pub get --enforce-lockfile failed in app/widgetbook. After a dependency change in app/, run 'flutter pub get' in app/widgetbook and commit its pubspec.lock." >&2
  exit 1
}
restore_lock
trap - EXIT
dart format --output=none --set-exit-if-changed lib test || {
  echo "dart format would change the files above: run dart format lib test in app/widgetbook and commit" >&2
  exit 1
}
flutter analyze --no-pub --fatal-infos
[[ $tests == 0 ]] || flutter test --no-pub "${test_args[@]}"
