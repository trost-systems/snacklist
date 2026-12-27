#!/usr/bin/env bash
# The app's own Kotlin (the on-device speech check, job 4b) compiles in a debug APK, and its JVM
# unit tests (the home widget's payload parser, job 63) pass.
set -euo pipefail
source "$(dirname "$0")/../lib.sh"
require_ci_flutter
# Issue 867: Maven Central answers GitHub runners with 429. The init script sends those
# requests to Google's mirror first, including a Flutter plugin's own buildscript.
"$REPO_ROOT/scripts/ci/gradle-maven-mirror.sh"
cd "$REPO_ROOT/app"
# Maven Central sometimes fails the first metadata fetch; Gradle then disables the
# repo for that daemon ("Could not resolve com.posthog:posthog-android"). A second
# build, after the daemon is stopped, asks again.
if ! flutter build apk --debug; then
  (cd android && ./gradlew --stop) || true
  flutter build apk --debug
fi
# The Flutter build writes the Gradle wrapper (not committed).
results=build/app/test-results/testDebugUnitTest
rm -rf "$results"
# Check the included SDK build in the existing Gradle invocation.
mirror_log="$(mktemp)"
trap 'rm -f "$mirror_log"' EXIT
(cd android && ./gradlew --no-daemon --console=plain \
  --init-script "$REPO_ROOT/scripts/ci/maven-central-mirror.test.gradle" :app:testDebugUnitTest) | tee "$mirror_log"
grep -Fxq 'Verified Flutter plugin repositories' "$mirror_log" || {
  echo 'android: did not verify the included Flutter plugin repositories' >&2
  exit 1
}
# A task that ran no test leaves no report; say which suites ran, so the log proves it.
shopt -s nullglob
reports=("$results"/*.xml)
[[ ${#reports[@]} -gt 0 ]] || { echo "android: no JVM unit test reports in app/$results" >&2; exit 1; }
grep -ho '<testsuite name="[^"]*" tests="[0-9]*" skipped="[0-9]*" failures="[0-9]*" errors="[0-9]*"' "${reports[@]}" \
  | sed 's/^<testsuite /android unit tests: /'

# Only the native CI job and an explicit local qualification opt in. Keep
# ordinary local JVM tests independent of the installed emulator images.
if [[ ${GITHUB_ACTIONS:-} == true || -n ${SNACKLIST_ANDROID_RESULTS:-} ]]; then
  out=${SNACKLIST_ANDROID_RESULTS:-}
  if [[ -z $out ]]; then out=$(mktemp -d "$RUNNER_TEMP/snacklist-android.XXXXXXXX"); fi
  flutter build apk --debug --target=test_driver/update_gate_probe.dart \
    --dart-define=SUPABASE_URL=http://127.0.0.1:1
  "$REPO_ROOT/scripts/release/android-emulator.sh" "$out"
fi
