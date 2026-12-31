#!/usr/bin/env bash
# Playwright drives the release web build against the local stack. Arguments go to
# `playwright test` (a file or -g to run a subset), with or without a leading `--` as verify.sh
# takes them: playwright itself ignores everything after a `--` and runs the whole suite.
#
# One e2e run at a time on the box: two overlapping runs (stack, web build, browsers) froze it
# (COORDINATION.md, Memory). The lock is box-wide, not per checkout, and the kernel drops it
# when the holder exits, however it exits.
set -euo pipefail
source "$(dirname "$0")/../lib.sh"
require_ci_flutter
no_posthog_in_ci
if [[ ${1:-} == -- ]]; then shift; fi
# The regular suite covers today's compatibility picker. The focused run
# additionally compiles the actual household-era app under the same lock.
unset FG_LIST_RELEASE_WEB
legacy=
if [[ ${1:-} == --list-upgrade ]]; then
  shift
  legacy=1
  set -- tests/independent-lists.spec.ts "$@"
fi

case "${FG_SYNC_SMOKE:-auto}" in
  1) sync_smoke=1 ;;
  0) sync_smoke=0 ;;
  auto) if [[ $# -eq 0 || "$*" == --shard=1/* ]]; then sync_smoke=1; else sync_smoke=0; fi ;;
  *) echo "FG_SYNC_SMOKE is '$FG_SYNC_SMOKE'; use 1, 0 or auto" >&2; exit 2 ;;
esac

LOCK="${FG_E2E_LOCK:-/tmp/fg-e2e.lock}"
exec 9>>"$LOCK"
if ! flock -n 9; then
  log "waiting for the box-wide e2e lock $LOCK; last recorded holder (a plain 'flock $LOCK <cmd>' records nothing): $(grep . "$LOCK" || echo none recorded)"
  flock 9
  log "got the e2e lock: waited $SECONDS s for the lock"
fi
holder="$REPO_ROOT (pid $$, since $(date '+%H:%M:%S'))"
echo "$holder" >"$LOCK"
# Clear the record on the way out, so the next waiter isn't told about a run that has ended.
legacy_root=
cleanup_e2e() {
  if [[ -n $legacy_root ]]; then rm -rf "$legacy_root"; fi
  if [[ "$(cat "$LOCK" 2>/dev/null)" == "$holder" ]]; then : >"$LOCK"; fi
}
trap cleanup_e2e EXIT

supabase_up
# Job 219: a stack this run did not start can be behind the checkout (it ran through a rebase, or
# came back from its volume after one), and the suite then fails as if the app were broken (job
# 168c repeated a run over it). CI's stack is always new, so the local one has to match the files.
stale="$(stack_migrations_diff)" || {
  log "cannot read which migrations the stack's database has applied (docker exec supabase_db_$(project_id) psql)"
  exit 1
}
if [[ -n $stale ]]; then
  log "the running stack's migrations are not this checkout's ($(paste -sd, <<<"$stale" | sed 's/,/, /g')): resetting its database, as the db gate does"
  db_reset
fi
log "web build against the local stack"
cd "$REPO_ROOT/app"
flutter pub get --enforce-lockfile >/dev/null
# shellcheck disable=SC2046 # flutter_defines prints several arguments
flutter build web --release --no-web-resources-cdn --wasm $(flutter_defines) --dart-define-from-file=config/e2e.json
"$REPO_ROOT/scripts/join-config.sh" build/web
if [[ -n $legacy ]]; then
  legacy_root="$(mktemp -d)"
  "$REPO_ROOT/scripts/lists/legacy-web.sh" "$legacy_root"
  export FG_LIST_RELEASE_WEB="$legacy_root/app/build/web"
fi

log "playwright"
cd "$REPO_ROOT/e2e"
[[ -d node_modules ]] || npm ci
# Job 201: headless Firefox has no WebGL, so no skwasm, and would run the JS app. On a display it
# runs the wasm app like any Firefox; playwright.config.ts runs it headed when DISPLAY is set.
display=()
if [[ -z ${DISPLAY:-} ]] && command -v xvfb-run >/dev/null; then display=(xvfb-run -a); fi
# Job 50: integration-lock.spec.ts turns the server's integration_lock switch on, which every Siri,
# Alexa and MCP spec relies on being off, so it runs alone after the suite: on a full run (CI's
# first shard, or locally without a subset), or with the arguments when they name it (name it on
# its own: in that run only it can match). Its reports get their own names.
case " $* " in
  *integration-lock*)
    log "playwright: integration-lock.spec.ts alone, with the arguments"
    FG_E2E_INTEGRATION_LOCK=1 ${display[@]+"${display[@]}"} npx playwright test "$@"
    ;;
  *)
    # Job 304: a CI shard runs its part of a split by measured time (e2e/shards.mjs), not
    # Playwright's equal test count; any other arguments go to Playwright as they are.
    planned=0
    if [[ $# -eq 1 && $1 =~ ^--shard=([0-9]+/[0-9]+)$ ]]; then
      node shards.mjs list "${BASH_REMATCH[1]}" shard-tests.txt || planned=$?
      [[ $planned == 0 || $planned == 3 ]] || exit "$planned"
    else
      planned=3
    fi
    if [[ $planned == 0 ]]; then
      ${display[@]+"${display[@]}"} npx playwright test --test-list shard-tests.txt
    else
      ${display[@]+"${display[@]}"} npx playwright test "$@"
    fi
    # Measure on nightly and release runs after this shard's browsers stop.
    # The second shard has no integration lock.
    if [[ ( ${GITHUB_EVENT_NAME:-} == schedule || ${FG_RELEASE_VERIFY:-} == true ) && $# -eq 1 && $1 == --shard=2/* ]]; then
      log "playwright: signed-in list performance in Chromium"
      FG_E2E_LIST_BUDGET=1 npx playwright test tests/perf.spec.ts --project=chromium --workers=1
    fi
    if [[ $# -eq 0 || "$*" == --shard=1/* ]]; then
      log "playwright: integration-lock.spec.ts alone"
      FG_E2E_INTEGRATION_LOCK=1 npx playwright test tests/integration-lock.spec.ts
    fi
    ;;
esac

# Job 18: a two-client fg sync smoke test on the web build above (one add, one tick, the artifacts
# and the index), once per full run: on CI's first shard, or locally without a subset. It reuses
# this gate's e2e lock (fg sync sees that a parent holds it). FG_SYNC_SMOKE=1 or 0 overrides that
# rule (the on-demand e2e.yml's sync_smoke input, job 27); it is read up front, so a bad value
# fails before the stack starts.
if [[ $sync_smoke == 1 ]]; then
  log "fg sync smoke test"
  fg_on_repo_stack
  export FG_EVIDENCE_DIR="$REPO_ROOT/e2e/sync-evidence"
  "$REPO_ROOT/e2e/sync-smoke.sh" --web-build "$REPO_ROOT/app/build/web"
fi
