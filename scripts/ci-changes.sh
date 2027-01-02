#!/usr/bin/env bash
# Which CI gates a change needs, as key=value lines for $GITHUB_OUTPUT:
#   heavy     Deno (functions, nexus, fg-cli). Narrow exceptions are listed below.
#   stack     e2e, the gates on the local Supabase stack: off when every file is
#             documentation or off the app (the public site, the ops dashboard, marketing,
#             research, the MCP proxy's Vercel project, the hotspot and hill-climb tools)
#   db        same as stack, plus database-test-only changes
#   app       flutter and web-prod, which build and test app/: off, in addition, when the rest is
#             the server or the e2e suite (supabase/, alexa/, e2e/); on for the server files,
#             docs and guides the Flutter tests read (ci-changes-test.sh finds those in app/)
#   native    android, ios and ios-storekit; only when the native projects or pubspec, these
#             gates, their iOS build (scripts/ios/build-for-testing.sh), the checks the ios gate runs on the
#             built app, or the Android gate's Maven Central mirror and its repository check
#             (scripts/ci/gradle-maven-mirror.sh and scripts/ci/maven-central-mirror.*.gradle) change. They compile the
#             app's Swift and Kotlin and the plugin registrant from pubspec, and android runs
#             the Kotlin's JVM unit tests plus the update recovery flow. The probe,
#             update gate and emulator scripts also select native. Other Dart in app/lib
#             is compiled by the flutter, web-prod and e2e gates already.
#   fastlane  also covers the reviewed listing inputs and Play icon
#   emails    only when the mails' sources or outputs change: emails/, supabase/templates/,
#             supabase/config.toml, the design tokens, the Market foundations, the mail assets in
#             site/public/email/ or its gate
# Without a range (nightly, manual and Release runs) and when the CI definition itself changes
# (this script, ci.yml, .fvmrc, the composite actions, lib.sh, the SDK reader, the e2e summary), everything
# runs. A gate's own script is code: it runs the heavy gates, and its own gate where that has a
# switch (job 221: of 136 merged PRs, 10 ran android and ios only for another gate's script).
# The on-demand e2e (e2e.yml, scripts/ci-e2e.sh, job 27) is not part of ci.yml:
# alone it needs only the lint gate (actionlint, shellcheck, check-gates), which always runs.
# --main-push can replay a historical range. The push workflow itself runs only guards.
# releases/flags.json is code, except where a change touches only holds.* and none of APP_HOLDS
# (job 475): the site alone reads those holds (and the changelog gate, in the lint job), so the
# change counts like a site file. A flags.* edit, a hold added or removed, or invalid JSON stays code.
# Usage: scripts/ci-changes.sh [<base> <head> | --main-push <before>]
set -euo pipefail

all() { printf 'heavy=true\nstack=true\napp=true\nnative=true\nfastlane=true\nemails=true\ndb=true\n'; exit 0; }
[[ $# == 2 ]] || all
if [[ $1 == --main-push ]]; then
  # A stack lands in one push. The normal depth-two checkout only sees
  # its top layer. Deepen once at the exact tip, never at a moving branch.
  before=$2
  [[ $before =~ ^[0-9a-f]{40}$ && $before != 0000000000000000000000000000000000000000 ]] || all
  tip="$(git rev-parse --verify HEAD)" || all
  [[ $before != "$tip" ]] || all
  if [[ "$(git rev-parse --is-shallow-repository)" == true ]] && ! git merge-base --is-ancestor "$before" "$tip" 2>/dev/null; then
    git fetch -q --no-tags --no-recurse-submodules --depth=33 origin "$tip" || all
  fi
  git merge-base --is-ancestor "$before" "$tip" 2>/dev/null || all
  [[ "$(git rev-list --count --merges "$before..$tip")" == 0 ]] || all
  set -- "$before" "$tip"
fi
# --no-renames: a file moved out of app/ios/ is a change there, and git would name only where it went.
# core.quotePath=false: git would quote a non-ASCII name ("app/ios/\303\244.swift"), which no rule matches.
files="$(git -c core.quotePath=false diff --name-only --no-renames "$1" "$2")"
[[ -n $files ]] || all
grep -qE '^(\.fvmrc$|scripts/flutter-version\.sh$|\.github/workflows/ci\.yml|\.github/actions/|scripts/ci-changes\.sh|scripts/ci/impact\.|scripts/lib\.sh|scripts/e2e-summary\.sh)' <<<"$files" && all
# The holds of releases/flags.json read outside site/ and the lint job: the Fastfile's NATIVE_SIRI_LIVE
# define and the store metadata check. ci-changes-test.sh fails when another file starts reading one.
APP_HOLDS='native-siri integration-lock'
# Whether releases/flags.json differs between $1 and $2 only in holds the app does not read.
site_holds_only() {
  local base head
  base="$(git show "$1:releases/flags.json" 2>/dev/null)" && head="$(git show "$2:releases/flags.json" 2>/dev/null)" || return 1
  BASE="$base" HEAD="$head" node -e '
    const [base, head] = [process.env.BASE, process.env.HEAD].map((text) => JSON.parse(text));
    const holds = (json) => json.holds !== null && typeof json.holds === "object" && !Array.isArray(json.holds) ? json.holds : process.exit(1);
    const rest = (json) => JSON.stringify({ ...json, holds: null });
    const [was, is] = [holds(base), holds(head)];
    const keys = (h) => JSON.stringify(Object.keys(h).sort());
    if (rest(base) !== rest(head) || keys(was) !== keys(is)) process.exit(1);
    const changed = Object.keys(is).filter((key) => JSON.stringify(was[key]) !== JSON.stringify(is[key]));
    process.exit(changed.some((key) => process.argv[1].split(" ").includes(key)) ? 1 : 0);
  ' "$APP_HOLDS" 2>/dev/null
}
site_holds=false
if grep -qx 'releases/flags.json' <<<"$files" && site_holds_only "$1" "$2"; then
  site_holds=true
  files="$(grep -vx 'releases/flags.json' <<<"$files" || true)"
fi

# What the Flutter tests read outside app/ (job 309): parity tables and sources shared with the
# server, the analytics catalog, release runbook and consent texts, the guides, the site's app-association files (job 462),
# docs/store/BRAND_LIVE.md, which gates the in-app assistants line, and the Claude listing
# migration. access_screen_test.dart starts from that file and reads every migration in the
# same directory, so the last statement that sets claude_listing cannot turn the switch on
# (PR869-O1). This file is the one that turns app on; a later migration alone still runs the
# db gate, whose claude_listing test also requires the seed to stay off. The site build reads
# BRAND_LIVE.md too; the site job runs on every
# change, so this mapping turns on app. Documentation or not, it is the app's. The migration is
# under supabase/, so it keeps stack on as well.
app_reads='^supabase/(classifier/|tests/[^/]*\.(tsv|json)$|migrations/20261216120000_claude_listing_switch\.sql$|functions/_shared/(consent_version|http)\.ts$)|^docs/(ANALYTICS\.md$|RELEASE\.md$|consent/|store/BRAND_LIVE\.md$)|^site/content/guides/|^site/public/\.well-known/'
# Documentation the nexus tests read (the hill-climb docs on main).
gate_reads='^docs/hillclimb/'
# Skill files can be CLI inputs. Treat only proven feature map edits as prose.
code="$( (grep -vE '^docs/' <<<"$files" | grep -vE '^[^.].*\.md$|^\.github/.*\.md$' \
  | grep -vxE '\.github/workflows/e2e\.yml|scripts/ci-e2e\.sh'; grep -E "$app_reads|$gate_reads" <<<"$files") | sort -u || true)"
feature_notes=false
if grep -q '^\.cursor/skills/verify-snacklist/features/' <<<"$code" &&
  [[ "$(node "$(dirname "$0")/ci/impact.mjs" "$1" "$2" --feature-notes || printf 'full')" == feature-notes ]]; then
  feature_notes=true
  code="$(sed '\|^\.cursor/skills/verify-snacklist/features/|d' <<<"$code")"
fi
# Documentation that counts as code here (the two lists above) is off the stack too.
# The price and store review readers, incident reporter and quality checks run
# only under lint and Deno. Keep product definitions and deploy code on
# the full path. In particular app tests read scripts/iap/apple_product.ts.
checks_only='^(\.github/workflows/price-drift\.yml|scripts/iap/((price_drift|review_watch)(_test)?\.ts|price-alert(-test)?\.sh)|scripts/release/quality(\.test)?\.mjs)$'
# Lint always runs the guard and landing tests. Keep release policy,
# deployment and repair.mjs (read by the Flutter gate) on the full path.
inbox_api='api/(inbox|worker)\.js|lib/(http|notify|progress|pulls|worker)\.mjs'
inbox_ui='public/(inbox\.(js|css)|index\.html|manifest\.webmanifest|review-link\.js|store-preview\.js|sw\.js)'
guard_tests='test/(ui|github-settings|[a-z-]+\.test)\.mjs'
mac_worker='MacAlerts\.swift|(repair-worker|after-merge)\.mjs|(after-merge|install-mac-worker)\.sh'
guard_tools="^(ops/release-guard/($inbox_api|$inbox_ui|$guard_tests|lib/store-listing\.json)|scripts/release/($mac_worker))$"
off_app="^(site|nexus|marketing|research|mcp-proxy|docs)/|^tool/(hotspots|hillclimb)/|$checks_only|$guard_tools"
stack_only='^(supabase|alexa|e2e)/'
heavy=$site_holds stack=false app=false native=false fastlane=false emails=false
if [[ -n $code ]]; then
  heavy=true
  grep -qvE "$off_app" <<<"$code" && stack=true
  grep -qvE "$off_app|$stack_only" <<<"$code" && stack=true app=true
  grep -qE "$app_reads" <<<"$code" && app=true
fi
grep -qE '^app/(ios|android)/|^app/pubspec\.(yaml|lock)$|^scripts/gates/(android|ios|ios-storekit)\.sh$|^scripts/ios/build-for-testing\.sh$|^scripts/(siri-vocabulary|app-shortcuts-bundle)\.py$|^scripts/release/(android-emulator\.sh|android-smoke\.py|ios-simulator\.sh|ios-smoke\.(rb|swift)|qualify-mac\.sh)$|^app/test_driver/update_gate_probe\.dart$|^app/lib/(more/store_updates|shell/update_gate)\.dart$|^scripts/ci/mac/|^scripts/ci/gradle-maven-mirror\.sh$|^scripts/ci/maven-central-mirror\.(init|test)\.gradle$' <<<"$files" && native=true
grep -qE '^app/(fastlane/|Gemfile)|^scripts/gates/fastlane\.sh$|^\.github/workflows/play-listing\.yml$' <<<"$files" && fastlane=true
grep -qE '^marketing/store-listings/|^design/brand/market/lettering/symbol/avatar-512\.png$|^ops/release-guard/lib/store-listing\.json$' <<<"$files" && fastlane=true
grep -qE '^(emails/|supabase/templates/|supabase/config\.toml$|design/tokens/|design/brand/market/foundations/|site/public/email/|scripts/gates/emails\.sh$)' <<<"$files" && emails=true
# Only narrow a complete, known set of paths. A mixed diff keeps the union of the original
# gates, and --no-renames above keeps a deletion from hiding a move out of production code.
db=$stack
if [[ -n $code && $site_holds == false ]] && ! grep -qvE '^(supabase/tests/[[:alnum:]_./-]+\.test\.sql|app/test/[^[:cntrl:]]+|app/fastlane/metadata/[[:alnum:]_./-]+\.txt|scripts/store-brands\.baseline\.json)$' <<<"$code"; then
  stack=false db=false app=false heavy=false
  grep -q '^supabase/tests/' <<<"$code" && db=true
  grep -q '^app/test/' <<<"$code" && app=true
fi
# Compare complete blobs at immutable commits. Flutter still checks copy
# changes. A validated public record keeps the site, lint and Deno readers.
if [[ $stack == true && $native == false && $site_holds == false ]] &&
  grep -qE '^app/(lib/|l10n/)|^releases/releases\.json$' <<<"$files"; then
  reason=$(node "$(dirname "$0")/ci/impact.mjs" "$1" "$2" || printf 'full')
  case $reason in
    public-record)
      echo "ci-changes: public release record only, retaining the site, lint and Deno gates" >&2
      stack=false db=false app=false ;;
    copy|documentation|local-rename)
      echo "ci-changes: $reason only, retaining the Flutter and production web gates" >&2
      stack=false db=false heavy=false app=true ;;
  esac
fi
# Keep the Deno and fixture CLI tests for all feature map edits.
[[ $feature_notes == true ]] && heavy=true
printf 'heavy=%s\nstack=%s\napp=%s\nnative=%s\nfastlane=%s\nemails=%s\ndb=%s\n' "$heavy" "$stack" "$app" "$native" "$fastlane" "$emails" "$db"
