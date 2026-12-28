#!/usr/bin/env bash
# The Play and App Store screenshots, the Play feature graphic and icon, from the real Snacklist
# web build against this checkout's local stack with the demo household „Unser Haushalt“
# (docs/STORE_SCREENSHOTS.md). Nothing is uploaded anywhere.
#
#   scripts/store-screenshots.sh [--locale de-DE|en-US|all] [--store play|appstore|all]
#                                [--premium-label]
#                                [--compose-only] [--videos] [--keep]
#   scripts/store-screenshots.sh --market [--locale ...] [--store ...] [--compose-only]
#     --locale         default all
#     --store          default all
#     --premium-label  „Mit Snacklist Premium“ on the assist shot, for once AI assistants are paid
#                      (Apple 2.3.2, Legal N-193); off until then
#     --compose-only   frame the captures of the last run in out/raw again (another label), without stack, build or browser capture
#     --videos         then re-film the site demo loops add-tick and household-sync (marketing/videos)
#     --keep           leave the stack, the web servers and the seeded runs up afterwards
#     --market         the Market listing, both stores and all five device sets, with real
#                      Flutter frames and local fictional data. Writes a held package in
#                      out/market/. No account, Supabase or web server.
#
# Writes marketing/store-screenshots/out/ (git-ignored): <locale>/<set>/<n>-<shot>.png,
# <locale>/play/feature-graphic.png and icon-512.png, <locale>/contact-sheet.png, manifest.json,
# summary.md. Exits non-zero when a check fails.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
# CI runs on the canonical 543xx ports; locally a job uses its own block (COORDINATION.md).
[[ -n ${CI:-} ]] && export VH_ALLOW_543=1
source "$here/../.claude/skills/verify-snacklist/helpers/env.sh"

usage="store-screenshots.sh [--locale de-DE|en-US|all] [--store play|appstore|all] [--premium-label] [--compose-only] [--videos] [--keep] [--market]"
locales=all stores=all videos=0 keep=0 premium=0 compose_only=0 market=0
while [[ $# -gt 0 ]]; do
  case "$1" in
    --locale) locales="${2:?$usage}"; shift 2 ;;
    --store) stores="${2:?$usage}"; shift 2 ;;
    --premium-label) premium=1; shift ;;
    --compose-only) compose_only=1; shift ;;
    --videos) videos=1; shift ;;
    --keep) keep=1; shift ;;
    --market) market=1; shift ;;
    *) echo "unknown argument $1 ($usage)" >&2; exit 64 ;;
  esac
done
[[ $locales == all ]] && locales=de-DE,en-US
[[ $stores == all ]] && stores=play,appstore
for l in ${locales//,/ }; do [[ $l == de-DE || $l == en-US ]] || { echo "unknown locale $l ($usage)" >&2; exit 64; }; done
for s in ${stores//,/ }; do [[ $s == play || $s == appstore ]] || { echo "unknown store $s ($usage)" >&2; exit 64; }; done
[[ $market == 0 || $premium$videos$keep == 000 ]] || { echo "--market takes no --premium-label, --videos or --keep ($usage)" >&2; exit 64; }

shots="$REPO_ROOT/marketing/store-screenshots"
started=$SECONDS
args=(--locales "$locales" --stores "$stores")
[[ $premium == 1 ]] && args+=(--premium-label)
if [[ $market == 1 ]]; then
  # Stage a complete replacement so a partial run never leaves a mixture
  # of languages or two files with the same position in a set.
  output="${STORE_SHOTS_OUT:-$shots/out}"
  mkdir -p "$output"
  output="$(cd "$output" && pwd)"
  stage="$(mktemp -d "$output/.market.XXXXXXXX")"
  frames="$stage/market/raw"
  mkdir -p "$frames"
  [[ -d $REPO_ROOT/e2e/node_modules ]] || (cd "$REPO_ROOT/e2e" && npm ci --no-audit --no-fund >/dev/null)
  (cd "$shots" && { [[ -d node_modules ]] || npm ci --no-audit --no-fund >/dev/null; })
  if [[ $compose_only == 0 ]]; then
    require_ci_flutter
    node "$shots/market/source.mjs" "$frames"
    log "capture the Market list, switcher, suggestions and editor in the Flutter shell"
    (
      cd "$REPO_ROOT/app"
      flutter pub get --enforce-lockfile &&
        SCREENSHOT_DIR="$frames" flutter test --no-pub -j 1 --update-goldens --reporter expanded \
          test/household/market_listing_test.dart
    ) >"$frames/flutter-test.log" 2>&1 ||
      { tail -40 "$frames/flutter-test.log" >&2; echo "Market capture failed: $frames/flutter-test.log" >&2; exit 1; }
  else
    [[ -f $output/market/raw/source.json ]] || { echo "run --market without --compose-only first" >&2; exit 1; }
    cp -R "$output/market/raw/." "$frames/"
  fi
  log "check the listing copy and compose the Market package"
  node "$REPO_ROOT/app/fastlane/metadata/check.mjs" >"$frames/metadata-check.log"
  (cd "$shots" && STORE_SHOTS_OUT="$stage" node compose.mjs --market "${args[@]}")
  node "$shots/market/check.mjs" "$stage/market" --selected
  if [[ -d $output/market ]]; then
    [[ -f $output/market/manifest.json ]] || { echo "unrecognized output: $output/market" >&2; exit 1; }
    jq -e '.market == true' "$output/market/manifest.json" >/dev/null || { echo "expected a generated Market run" >&2; exit 1; }
    mv "$output/market" "$stage/previous"
  fi
  mv "$stage/market" "$output/market"
  rm -rf "$stage"
  log "done in $((SECONDS - started)) s: $output/market/index.html"
  exit 0
fi
# The listing shows the launch build (marketing/capture-flags.mjs).
source "$REPO_ROOT/marketing/capture-web.sh"
if [[ $compose_only == 1 ]]; then
  [[ -d $shots/out/raw ]] || { echo "no captures in $shots/out/raw: run without --compose-only first" >&2; exit 1; }
  log "compose and check ($([[ $premium == 1 ]] && echo 'premium label' || echo 'no label')) from out/raw"
  (cd "$shots" && node compose.mjs "${args[@]}")
  log "done in $((SECONDS - started)) s: $shots/out ($(cd "$shots/out" && echo */contact-sheet.png))"
  exit 0
fi

cleanup() {
  [[ $keep == 1 ]] && return
  (cd "$shots" && node teardown.mjs) || true
  "$VH_HELPERS/cleanup.sh" >/dev/null || true
}
trap cleanup EXIT

log "stack, web build and server (verify-snacklist launch.sh)"
first="${locales%%,*}"
scenario=store-screenshots
[[ $first == en-US ]] && scenario=store-screenshots-en
# -o: the web server launch.sh leaves running must not inherit the e2e lock (job 73).
flock -o /tmp/fg-e2e.lock "$VH_HELPERS/launch.sh" --scenario "$scenario" --fresh | tail -1
capture_check_web_build


(cd "$shots" && { [[ -d node_modules ]] || npm ci --no-audit --no-fund >/dev/null; })
# Runs a killed capture left behind are listed in out/runs.txt: remove them before out/ goes.
(cd "$shots" && node teardown.mjs)
rm -rf "$shots/out"
log "capture ($locales; $stores), compose and check, Chromium under /tmp/fg-e2e.lock"
(cd "$shots" && flock /tmp/fg-e2e.lock bash -c 'node capture.mjs "$@" && node compose.mjs "$@"' _ "${args[@]}")

if [[ $videos == 1 ]]; then
  log "demo videos (marketing/videos/remake.sh add-tick household-sync)"
  "$REPO_ROOT/marketing/videos/remake.sh" add-tick household-sync
fi
log "done in $((SECONDS - started)) s: $shots/out ($(cd "$shots/out" && echo */contact-sheet.png))"
