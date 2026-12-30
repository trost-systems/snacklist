#!/usr/bin/env bash
# Tests which gates scripts/ci-changes.sh asks for, per changed path, in a scratch repository;
# that a change to a gate's own script, or to a script it runs as "$REPO_ROOT/scripts/...",
# turns on the switch of the ci.yml job that runs that gate; and that every file outside app/
# the Flutter tests read turns on the app switch (job 309); and that a releases/flags.json change to
# holds only the site reads runs no app or stack gate, with APP_HOLDS what the app reads (job 475).
# Run by the lint gate.
set -euo pipefail
source "$(dirname "$0")/lib.sh"

tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
failures=0
fail() { echo "FAIL: $*" >&2; failures=$((failures + 1)); }

git init -q -b main "$tmp/repo"
cd "$tmp/repo"
git -c user.name=t -c user.email=t@t commit -q --allow-empty -m base
base="$(git rev-parse HEAD)"

# ci-changes.sh's answer for a commit that changes these paths, as "heavy=true stack=false ...".
changed() {
  git checkout -q --detach "$base"
  local path
  for path in "$@"; do
    mkdir -p "$(dirname "$path")"
    echo x >"$path"
  done
  git add -A
  git -c user.name=t -c user.email=t@t commit -q -m change
  "$REPO_ROOT/scripts/ci-changes.sh" "$base" HEAD | tr '\n' ' ' | sed 's/ $//'
}
# The switches that are on, in the order heavy stack app native fastlane emails: "heavy stack", or "none".
expect() {
  local want="$1" got on
  shift
  got="$(changed "$@")"
  on="$(tr ' ' '\n' <<<"$got" | sed -n 's/=true$//p' | tr '\n' ' ' | sed 's/ $//')"
  if [[ " $want " == *" stack "* && " $want " != *" db "* ]]; then want="$want db"; fi
  [[ ${on:-none} == "$want" ]] || fail "$* turns on '${on:-none}', want '$want' ($got)"
}
# The same for a script a gate runs: these switches at least.
expect_at_least() {
  local want="$1" got switch
  shift
  got="$(changed "$@")"
  for switch in $want; do
    [[ " $got " == *" $switch=true "* ]] || fail "$* does not turn on '$switch' ($got)"
  done
}
everything="heavy stack app native fastlane emails db"
all_on="heavy=true stack=true app=true native=true fastlane=true emails=true db=true "

[[ "$("$REPO_ROOT/scripts/ci-changes.sh" | tr '\n' ' ')" == "$all_on" ]] || fail "without a range everything runs"
[[ "$("$REPO_ROOT/scripts/ci-changes.sh" "$base" "$base" | tr '\n' ' ')" == "$all_on" ]] || fail "an empty range runs everything"

# Main gets a shallow checkout. Include the bottom of a stack even when
# the last commit only edits the docs. Never accept a missing or foreign base.
push_gates() { "$REPO_ROOT/scripts/ci-changes.sh" --main-push "$1" | tr '\n' ' '; }
git config user.name t
git config user.email t@t
mkdir -p scripts/iap
echo x >scripts/iap/review_watch.ts
git add scripts && git commit -qm reader
reader="$(git rev-parse HEAD)"
echo x >README.md
git add README.md && git commit -qm docs
expected="$("$REPO_ROOT/scripts/ci-changes.sh" "$base" HEAD | tr '\n' ' ')"
git clone -q --depth=2 "file://$tmp/repo" "$tmp/push"
# Exercise the exact workflow step. A green top PR cannot cover a batch.
# The batch verifier must independently confirm coverage on the final SHA.
ci="$REPO_ROOT/.github/workflows/ci.yml"
push_step="$(awk '/^            push\)$/ {show=1; next} show && /^              ;;$/ {exit} show' "$ci")"
cp "$REPO_ROOT/scripts/ci-changes.sh" "$tmp/push/scripts/"
mkdir -p "$tmp/push/scripts/ci"
batch_script="$tmp/push/scripts/ci/queue-reuse.mjs"
echo 'process.exit(1)' > "$batch_script"
printf '%s\n' '#!/bin/sh' 'echo reuse=true' > "$tmp/push/scripts/ci-main-reuse.sh"
chmod +x "$tmp/push/scripts/ci-main-reuse.sh"
push_step_output() {
  BEFORE="$1" GITHUB_SHA="$(git rev-parse HEAD)" GITHUB_OUTPUT=/dev/null bash -euo pipefail -c "$push_step" | tr '\n' ' '
}
(
  cd "$tmp/push" &&
  [[ "$(push_step_output "$reader")" == "reuse=true "* ]] &&
  [[ "$(git rev-parse --is-shallow-repository)" == true ]] &&
  [[ "$(push_step_output "$base")" == "reuse=false $expected" && $expected != "$all_on" ]] &&
  printf 'process.exit(process.argv[2] === "--main-batch" && process.env.BEFORE === "%s" ? 0 : 1)\n' "$base" > "$batch_script" &&
  [[ "$(push_step_output "$base")" == "reuse=true ${all_on//true/false}" ]]
) || fail "a shallow main push must select the whole stack"

# Run the workflow's actual PR and queue branches. A lookup error must
# leave the original range intact. Queue reuse never sets main's reuse=true.
pr_step="$(awk '/^            pull_request\)$/ {show=1; next} show && /^              ;;$/ {exit} show' "$ci")"
queue_step="$(awk '/^            merge_group\)$/ {show=1; next} show && /^              ;;$/ {exit} show' "$ci")"
queue_output() {
  GROUP_BASE="$1" GITHUB_OUTPUT="$tmp/queue-results" bash -euo pipefail -c "$queue_step" >/dev/null
  tr '\n' ' ' <"$tmp/queue-results"
}
(
  cd "$tmp/push" &&
  tip="$(git rev-parse HEAD)" &&
  tree="$(git rev-parse 'HEAD^{tree}')" &&
  merge="$(git -c user.name=t -c user.email=t@t commit-tree "$tree" -p "$base" -p "$tip" -m pr)" &&
  git checkout -q --detach "$merge" &&
  GITHUB_OUTPUT="$tmp/pr-results" bash -euo pipefail -c "$pr_step" >/dev/null &&
  grep -qxF "range=$base $tip $tree" "$tmp/pr-results" &&
  git checkout -q --detach "$tip" &&
  mkdir -p scripts/ci &&
  echo 'process.exit(1)' >scripts/ci/queue-reuse.mjs &&
  [[ "$(queue_output "$base")" == "$expected" ]] &&
  : >"$tmp/queue-results" &&
  echo 'console.log("pr")' >scripts/ci/queue-reuse.mjs &&
  [[ "$(queue_output "$base")" == "${all_on//true/false}" ]] &&
  for passed in ios ios-storekit none; do
    : >"$tmp/queue-results"
    echo "console.log('123:$passed')" >scripts/ci/queue-reuse.mjs
    off="${all_on//true/false}"
    [[ "$(queue_output "$base")" == "${off/native=false/native=true}android_from=123 reused_ios=$passed " ]] || exit 1
  done &&
  for response in 'console.log("123:other")' 'console.log("123:ios"); process.exit(1)' ''; do
    : >"$tmp/queue-results"
    echo "$response" >scripts/ci/queue-reuse.mjs
    [[ "$(queue_output "$base")" == "$expected" ]] || exit 1
  done &&
  : >"$tmp/queue-results" &&
  [[ "$(queue_output '')" == "$all_on" ]]
) || fail "queue reuse must preserve PR range, group fallback, lint and site"

git clone -q --depth=2 "file://$tmp/repo" "$tmp/offline"
git -C "$tmp/offline" remote remove origin
[[ "$(cd "$tmp/offline" && push_gates "$base" 2>/dev/null)" == "$all_on" ]] || fail "unavailable push history"
for before in '' HEAD 0000000000000000000000000000000000000000 "$(git rev-parse HEAD)"; do
  [[ "$(push_gates "$before")" == "$all_on" ]] || fail "invalid push base '$before'"
done
mkdir -p app/ios
echo x >app/ios/Info.plist
git add app && git commit -qm native
echo y >>README.md
git commit -qam docs
[[ "$(push_gates "$base")" == *'native=true fastlane=false emails=false'* ]] || fail "native layer below docs"
git switch -qc side "$base"
git commit -qm side --allow-empty
side="$(git rev-parse HEAD)"
git switch -q main
[[ "$(push_gates "$side")" == "$all_on" ]] || fail "unrelated main push base"
git merge -q --no-ff -m merge side
[[ "$(push_gates "$base")" == "$all_on" ]] || fail "nonlinear main push"

expect db supabase/tests/shopping_reminders.test.sql
expect app app/test/list/view_test.dart
expect "app db" app/test/list/view_test.dart supabase/tests/rls.test.sql
expect "heavy stack" supabase/tests/rls.test.sql supabase/migrations/20260101_role.sql
expect "heavy stack app" app/test/list/views.dart app/lib/list/view.dart
expect fastlane app/fastlane/metadata/de-DE/description.txt scripts/store-brands.baseline.json docs/store/LISTING.md
expect "heavy fastlane" marketing/store-listings/Apple/de-DE/iPad-13/1-drop.ON-HOLD.png ops/release-guard/lib/store-listing.json
expect "heavy stack app fastlane" app/fastlane/metadata/check.mjs
expect none docs/CI.md
expect none README.md site/content/guide.md .github/pull_request_template.md
expect none .github/workflows/e2e.yml scripts/ci-e2e.sh
# New files still run every app gate. impact.test.mjs checks in-place edits.
expect "heavy stack app" .cursor/skills/verify-snacklist/features/list.md
expect "heavy stack app" app/lib/main.dart
expect "heavy stack app" docs/CI.md scripts/fg
# Off the app (job 309): the site, the ops dashboard, marketing, research, the MCP proxy, the
# measuring tools run neither the stack nor the app's gates.
expect heavy site/build.mjs
expect heavy nexus/web/main.ts marketing/videos/README.txt research/x.json mcp-proxy/vercel.json
expect heavy tool/hotspots/history.py tool/hillclimb/hc-tests/measure.sh docs/CI.md
# These are standalone checks. Keep lint and the Deno job and take the
# union with the gates for any app, server, or unknown file in the PR.
expect heavy .github/workflows/price-drift.yml scripts/iap/price_drift.ts scripts/iap/price_drift_test.ts
expect heavy scripts/iap/price-alert.sh scripts/iap/price-alert-test.sh docs/RELEASE_AUTOMATION.md
expect heavy scripts/iap/review_watch.ts scripts/iap/review_watch_test.ts docs/RELEASE_AUTOMATION.md
expect heavy scripts/iap/review_watch_test.ts
expect 'heavy stack app' scripts/iap/review_watch_extra.ts
expect 'heavy stack app' scripts/iap/review_watch.ts scripts/iap/google_product.ts
expect 'heavy stack app' scripts/iap/review_watch.ts .github/workflows/production.yml
expect 'heavy stack app' scripts/iap/review_watch_test.ts app/lib/list/model.dart
expect 'heavy stack' scripts/iap/review_watch.ts supabase/migrations/20260101_role.sql
expect heavy scripts/release/quality.mjs scripts/release/quality.test.mjs docs/PURCHASES.md
expect 'heavy stack app' scripts/iap/price_drift.ts app/lib/list/model.dart
expect 'heavy stack' scripts/iap/price_drift.ts supabase/migrations/20260101_role.sql
expect 'heavy stack app' scripts/iap/price_drift.ts scripts/iap/product.ts
expect 'heavy stack app' scripts/iap/price_drift.ts scripts/iap/price_drift_other.ts
expect 'heavy stack app' scripts/release/quality.mjs .github/workflows/production.yml
# Release inbox and Mac helper changes keep the guard and landing tests in lint.
expect heavy ops/release-guard/{api/inbox.js,lib/http.mjs,lib/notify.mjs,lib/progress.mjs,lib/pulls.mjs,lib/worker.mjs}
expect heavy ops/release-guard/public/{inbox.js,inbox.css,index.html,manifest.webmanifest,review-link.js,sw.js}
expect heavy scripts/release/{repair-worker.mjs,MacAlerts.swift,after-merge.sh,after-merge.mjs,install-mac-worker.sh}
expect heavy ops/release-guard/{api/worker.js,test/after-merge.test.mjs,test/ui.mjs,test/github-settings.mjs} docs/RELEASE_AUTOMATION.md
expect 'heavy stack app' ops/release-guard/lib/worker.mjs ops/release-guard/lib/policy.mjs
expect 'heavy stack app' ops/release-guard/lib/repair.mjs
expect 'heavy stack app' ops/release-guard/api/publication.js
expect 'heavy stack app' ops/release-guard/lib/extra.mjs
expect 'heavy stack app' ops/release-guard/public/unknown.js
expect 'heavy stack app' ops/release-guard/test/unknown.mjs
expect 'heavy stack app' scripts/release/after-merge.sh.bak
expect 'heavy stack app' ops/release-guard/public/inbox.js scripts/release/deploy-guard.sh
expect 'heavy stack app' ops/release-guard/test/worker.test.mjs app/lib/list/model.dart
expect 'heavy stack' ops/release-guard/public/inbox.css supabase/migrations/20260101_role.sql
# The server and the e2e suite run db and e2e, not flutter and web-prod.
expect "heavy stack" supabase/migrations/20261114000000_x.sql
expect "heavy stack" docs/CI.md supabase/migrations/20261114000000_x.sql
expect "heavy stack" supabase/functions/voice/parse.ts alexa/skill-package/skill.json
expect "heavy stack" e2e/tests/list.spec.ts site/build.mjs
# Off the app next to the app is the app.
expect "heavy stack app" site/build.mjs app/lib/main.dart
expect "heavy stack app" supabase/functions/voice/parse.ts tool/item_icons/build.mjs
# What the Flutter tests read outside app/, also when it is documentation.
expect "heavy stack app" supabase/tests/suggest_parity.json
expect "heavy stack app" supabase/classifier/synonyms.tsv
expect "heavy app" docs/RELEASE.md
expect "heavy app" docs/store/BRAND_LIVE.md
expect "heavy app" site/content/guides/de/siri-kurzbefehl.md
# Documentation a gate reads: the nexus tests read the hill-climb docs.
expect heavy docs/hillclimb/hc-tests.md
# A non-ASCII name, which git quotes unless told not to, still matches its rule.
expect "heavy stack app native" "app/ios/Runner/Ä.swift"
expect "heavy stack app native" app/ios/Runner/AppDelegate.swift
expect "heavy stack app native" app/android/app/build.gradle.kts
for mirror in scripts/ci/gradle-maven-mirror.sh scripts/ci/maven-central-mirror.{init,test}.gradle; do
  expect "heavy stack app native" "$mirror"
done
for proof in scripts/release/{android-emulator.sh,android-smoke.py,ios-simulator.sh,ios-smoke.rb,ios-smoke.swift,qualify-mac.sh} \
  app/test_driver/update_gate_probe.dart app/lib/{more/store_updates,shell/update_gate}.dart; do
  expect "heavy stack app native" "$proof"
done
expect "heavy stack app native" app/pubspec.yaml
expect "heavy stack app native" app/pubspec.lock
expect "heavy stack app native" scripts/ci/mac/receipt.mjs
expect "heavy stack app native" scripts/ci/mac/trust.mjs
expect "heavy stack app native" scripts/siri-vocabulary.py
expect "heavy stack app native" scripts/app-shortcuts-bundle.py
expect "heavy stack app fastlane" app/fastlane/Fastfile
expect "heavy stack app fastlane" app/Gemfile.lock
expect "heavy stack app fastlane" .github/workflows/play-listing.yml
expect "heavy stack app emails" emails/src/welcome.tsx
expect "heavy stack emails" supabase/templates/invite.html
expect "heavy stack emails" supabase/config.toml
expect "heavy stack app emails" design/tokens/tokens.json
expect "heavy stack app emails" design/brand/market/foundations/market.tokens.json
expect "heavy emails" site/public/email/logo.png
expect "heavy stack app native emails" app/ios/Podfile emails/package.json

# Every file outside app/ that a Flutter test reads (a '../' path literal in single or double
# quotes, resolved from its package) turns the app switch on; a $variable stands for any file in
# its directory. A path built otherwise (a variable root, join()) is not seen: write it as one literal.
resolve_path=realpath
# macOS ships a realpath without -m or --relative-to. Homebrew provides grealpath.
if [[ $OSTYPE == darwin* ]] && command -v grealpath >/dev/null; then resolve_path=grealpath; fi
while IFS=$'\t' read -r test literal; do
  package="$(dirname "$test")"
  while [[ ! -f $REPO_ROOT/$package/pubspec.yaml ]]; do package="$(dirname "$package")"; done
  literal="${literal//[\'\"]/}"
  [[ $literal == *'$'* ]] && literal="${literal%%\$*}x"
  path="$("$resolve_path" -m --relative-to="$REPO_ROOT" "$REPO_ROOT/$package/$literal")"
  # The scratch repository here tests additions. An existing feature
  # note can skip Flutter, so catch any new reader of it directly.
  if [[ $path == .cursor/skills/verify-snacklist/features/* ]]; then
    fail "$test reads $path. Keep Flutter for edits to that feature note."
  fi
  [[ $path == app/* ]] || expect_at_least app "$path"
done < <(cd "$REPO_ROOT" && git grep -n -E "['\"]\.\./[^'\"]*['\"]" -- 'app/*test/*.dart' 'app/*/test/*.dart' \
  | grep -vE '^[^:]+:[0-9]+:\s*(import|export|part) ' | sed -E "s/^([^:]+):[0-9]+:.*/\1/" | sort -u \
  | while read -r test; do grep -oE "['\"]\.\./[^'\"]*['\"]" "$REPO_ROOT/$test" | sed "s|^|$test\t|"; done)

# The CI definition runs everything.
for path in .fvmrc scripts/flutter-version.sh .github/workflows/ci.yml .github/actions/deno/action.yml \
  scripts/ci-changes.sh scripts/ci/impact.mjs scripts/lib.sh scripts/e2e-summary.sh; do
  expect "$everything" "$path"
  expect "$everything" docs/CI.md "$path"
done

# The lines of a job in ci.yml that decide whether it runs for a change, or could: every line
# that says `needs` (the key, since a job that needs a skipped job is skipped, and the context),
# a YAML merge, and an `if:` whose condition is an alias or sits on the lines after it. A comment
# does not end the job. The Flutter matrix chooses how to partition a
# selected gate. check-gates.sh separately checks its exact expression.
asks_of() {
  awk -v job="  $1:" '
    $0 == job { on = 1; next }
    on && /^ {0,2}[^ #]/ { exit }
    on && job == "  flutter:" && /^        part: / { next }
    # release/workflow_test.ts pins the Android reuse step, the Mac
    # routing and the exact per-job exceptions on verified requeues.
    on && job == "  android:" && /^      ANDROID_FROM: / { next }
    on && (job == "  ios:" || job == "  ios-storekit:") {
      if ($0 == "    needs: [changes, mac]") { print "    needs: changes"; next }
      if (/^    runs-on: / || /^          MAC_CI_PROOF: /) next
      sub(/ && needs\.changes\.outputs\.reused_ios != .ios(-storekit)?.$/, "")
    }
    on
  ' "$ci" \
    | grep -vE '^ *#' | grep -iE 'needs|<<:|^ *(- )?if:[[:space:]]*([|>*&].*)?$' || true
}
# The switches the jobs read are the filter's, each under its own name.
for switch in $everything; do
  grep -qxF "      $switch: \${{ steps.filter.outputs.$switch }}" "$ci" \
    || fail "ci.yml's changes job no longer hands on the filter's '$switch' as its output '$switch'"
done
grep -qxF "      reuse: \${{ steps.filter.outputs.reuse }}" "$ci" \
  || fail "ci.yml's changes job no longer hands on scripts/ci-main-reuse.sh's 'reuse' as its output 'reuse'"
# Job 308: a reused main push turns every switch off.
# shellcheck disable=SC2086 # one word per switch
all_off="$(printf '%s=false\\n' $everything)"
grep -qF "printf '$all_off'" "$ci" || fail "ci.yml's reused main push does not print every switch ($everything) as false"
# The ci.yml job that runs a gate's script (check-gates.sh: exactly one).
job_of() {
  awk -v gate="$1" '/^  [a-zA-Z0-9_-]+:$/ { job = substr($1, 1, length($1) - 1) }
    $0 ~ "^ *(- )?run: scripts/gates/" gate "\\.sh( |$)" { print job; exit }' "$ci"
}
# A gate's script is code outside app/ and the stack's paths, so it runs every gate the switches
# heavy, stack and app turn on, and its job's own switch where that is another.
for file in "$REPO_ROOT"/scripts/gates/*.sh; do
  gate="$(basename "$file" .sh)"
  job="$(job_of "$gate")"
  [[ -n $job ]] || { fail "no ci.yml job runs scripts/gates/$gate.sh"; continue; }
  asks="$(asks_of "$job")"
  want=""
  [[ -z $asks ]] && want="heavy stack app" # the job does not ask the filter
  # Job 308: runs for every change, but not on a push to main that reuses its PR's run: lint, site.
  [[ $asks == "    needs: changes"$'\n'"    if: needs.changes.outputs.reuse != 'true'" ]] && want="heavy stack app"
  for switch in $everything; do
    [[ $asks == "    needs: changes"$'\n'"    if: needs.changes.outputs.$switch == 'true'" ]] || continue
    want="heavy stack app"
    [[ " $want " == *" $switch "* ]] || want="$want $switch"
  done
  if [[ -z $want ]]; then
    fail "ci.yml job '$job' asks the filter in a way this test cannot read. It reads two lines, the job's own \"    needs: changes\" and \"    if: needs.changes.outputs.<switch> == 'true'\", and found: $asks"
    continue
  fi
  expect "$want" "scripts/gates/$gate.sh"
  # What a gate runs from scripts/ must turn its switch on too (the ios gate's two Python
  # checks ran no build until job 221).
  while read -r path; do
    [[ -z $path ]] || expect_at_least "$want" "$path"
  done < <(grep -vE '^ *#' "$file" | grep -oE 'REPO_ROOT/scripts/[A-Za-z0-9_./-]+' | sed 's|^REPO_ROOT/||' | sort -u)
done
# Each job runs on the switch whose paths its gates read (docs/CI.md, Jobs and gates); "reuse"
# runs for every change but a reused main push (job 308). Moving db and e2e to app would skip them
# for a migration-only PR.
job_switches="lint reuse
site reuse
deno heavy
db db
e2e stack
flutter app
web-prod app
emails emails
fastlane fastlane
android native
ios native
ios-storekit native"
while read -r job switch; do
  want="    needs: changes"$'\n'"    if: needs.changes.outputs.$switch == 'true'"
  [[ $switch == reuse ]] && want="    needs: changes"$'\n'"    if: needs.changes.outputs.reuse != 'true'"
  [[ "$(asks_of "$job")" == "$want" ]] || fail "the $job job no longer runs on '$switch', it asks: $(asks_of "$job")"
done <<<"$job_switches"
for file in "$REPO_ROOT"/scripts/gates/*.sh; do
  job="$(job_of "$(basename "$file" .sh)")"
  [[ -z $job ]] || grep -q "^$job " <<<"$job_switches" || fail "the $job job runs a gate but has no switch in this test's job_switches"
done

# Job 475: a releases/flags.json change that touches only holds the app does not read counts like a
# site file. The edit is JavaScript on `json`, the repo's real file (or sets `text`), next to these paths.
expect_flags() {
  local want="$1" edit="$2" from got on
  shift 2
  git checkout -q --detach "$base"
  mkdir -p releases
  cp "$REPO_ROOT/releases/flags.json" releases/flags.json
  git add -A
  git -c user.name=t -c user.email=t@t commit -q -m flags
  from="$(git rev-parse HEAD)"
  EDIT="$edit" node -e 'const fs = require("fs"); const json = JSON.parse(fs.readFileSync("releases/flags.json", "utf8")); let text;
    eval(process.env.EDIT); fs.writeFileSync("releases/flags.json", text ?? JSON.stringify(json, null, 2) + "\n");'
  for path in "$@"; do
    mkdir -p "$(dirname "$path")"
    echo x >"$path"
  done
  git add -A
  git -c user.name=t -c user.email=t@t commit -q -m change
  got="$("$REPO_ROOT/scripts/ci-changes.sh" "$from" HEAD | tr '\n' ' ' | sed 's/ $//')"
  on="$(tr ' ' '\n' <<<"$got" | sed -n 's/=true$//p' | tr '\n' ' ' | sed 's/ $//')"
  if [[ " $want " == *" stack "* && " $want " != *" db "* ]]; then want="$want db"; fi
  [[ ${on:-none} == "$want" ]] || fail "flags.json edit '$edit' with ${*:-no other file} turns on '${on:-none}', want '$want' ($got)"
}
flip='json.holds["push-notifications"].released = !json.holds["push-notifications"].released'
expect_flags heavy "$flip"
expect_flags heavy 'json.holds["push-notifications"].note += " (moved)"'
expect_flags heavy 'text = JSON.stringify(json)'
expect_flags heavy "$flip" site/content/legal/privacy.md site/content/legal/datenschutz.md docs/PUSH.md site/test/gates.test.mjs
expect_flags "heavy stack app" "$flip" app/l10n/app_de.arb
expect_flags "heavy stack app" "$flip" app/lib/main.dart
expect_flags "heavy stack app native" "$flip" app/pubspec.yaml
expect_flags "heavy stack app fastlane" "$flip" app/fastlane/Fastfile
expect_flags "heavy stack app" "$flip; json.flags[Object.keys(json.flags)[0]].rollout = \"partial\""
expect_flags "heavy stack app" "json.flags[Object.keys(json.flags)[0]].note = \"changed\""
expect_flags "heavy stack app" 'json.holds["native-siri"].released = !json.holds["native-siri"].released'
expect_flags "heavy stack app" 'json.holds["integration-lock"].released = !json.holds["integration-lock"].released'
expect_flags "heavy stack app" 'json.holds["integration-lock"].note += " (moved)"'
expect_flags "heavy stack app" 'json.holds["a-new-hold"] = { released: false, note: "new" }'
expect_flags "heavy stack app" 'delete json.holds["push-notifications"]'
expect_flags "heavy stack app" 'text = "{ not json"'
expect_flags "heavy stack app" 'text = "[]"'
expect_flags "heavy stack app" 'json.holds = []'
# APP_HOLDS is exactly the holds read where a flip needs more than the site and the lint job: a quoted
# hold key in a file under app/, scripts/, e2e/, supabase/, alexa/ or .github/ that reads flags.json's
# holds. Left out: scripts/release/, the changelog gate and its tests, which run in the lint job, and
# scripts/hold-flip-draft.sh, which runs after a merge on main; its test runs in the lint job too.
app_holds="$(sed -n "s/^APP_HOLDS='\(.*\)'$/\1/p" "$REPO_ROOT/scripts/ci-changes.sh" | tr ' ' '\n' | sort)"
[[ -n $app_holds ]] || fail "scripts/ci-changes.sh has no APP_HOLDS='...' line"
# The hold keys the tracked files under $1 read, one per line; none when no file matches.
holds_read() {
  (cd "$1" \
    && git grep -lE 'flags\.json|FLAGS_JSON' -- app/ scripts/ e2e/ supabase/ alexa/ .github/ ':!scripts/release/' ':!scripts/hold-flip-draft.sh' ':!scripts/hold-flip-draft-test.sh' ':!scripts/ci-changes*' \
    | xargs -r grep -lE "holds[\"'\]]|\.holds\b|[\"']holds[\"']" \
    | xargs -r grep -ohE "[\"']($(node -e 'console.log(Object.keys(require(process.argv[1]).holds).join("|"))' "$REPO_ROOT/releases/flags.json"))[\"']" \
    | tr -d "\"'" | sort -u) || true
}
read_holds="$(holds_read "$REPO_ROOT")"
[[ $read_holds == "$app_holds" ]] || fail "the holds read outside the site and the lint job are '$(tr '\n' ' ' <<<"$read_holds")', scripts/ci-changes.sh's APP_HOLDS says '$(tr '\n' ' ' <<<"$app_holds")': set APP_HOLDS to what the app reads"

# The scan still finds a new reader outside the exclusions.
git checkout -q --detach "$base"
mkdir -p scripts
cp "$REPO_ROOT"/scripts/hold-flip-draft.sh "$REPO_ROOT"/scripts/hold-flip-draft-test.sh scripts/
printf '%s\n' "import flags from '../releases/flags.json' with { type: 'json' };" \
  "console.log(flags.holds['push-notifications'].released);" >scripts/new-reader.mjs
git add -A
git -c user.name=t -c user.email=t@t commit -q -m readers
got="$(holds_read . | tr '\n' ' ')"
[[ $got == "push-notifications " ]] || fail "the scan over hold-flip-draft and a new reader of push-notifications finds '$got'"

# A file moved out of a native path is a change there.
git checkout -q --detach "$base"
mkdir -p app/ios/Runner docs
printf 'one\ntwo\nthree\n' >app/ios/Runner/Notes.swift
git add -A
git -c user.name=t -c user.email=t@t commit -q -m before
before="$(git rev-parse HEAD)"
git mv app/ios/Runner/Notes.swift docs/notes.md
git -c user.name=t -c user.email=t@t commit -q -m moved
got="$("$REPO_ROOT/scripts/ci-changes.sh" "$before" HEAD | tr '\n' ' ')"
[[ $got == "heavy=true stack=true app=true native=true fastlane=false emails=false db=true " ]] || fail "a file moved from app/ios/ to docs/ gives '$got'"

# Exercise the exact schedule repair step against a fake API. A merge to
# main must never override a manual signing and publication hold.
workflow="$REPO_ROOT/.github/workflows/ci.yml"
repair="$(sed -n '/^          state=.*actions\/workflows\/release.yml/,/^          fi$/p' "$workflow")"
[[ "$(grep -c 'gh workflow enable release.yml' "$workflow")" == 1 ]] || fail 'unexpected release enablement'
cat >"$tmp/gh" <<'GH'
#!/usr/bin/env bash
case "$*" in
  "api repos/fixture/repo/actions/workflows/release.yml --jq .state") echo "$ANSWER" ;;
  "workflow enable release.yml --repo fixture/repo") echo enabled ;;
  *) exit 99 ;;
esac
GH
chmod +x "$tmp/gh"
for answer in active disabled_manually disabled_inactivity unknown; do
  expected=''
  if [[ "$answer" == disabled_inactivity ]]; then expected=enabled; fi
  result="$(GITHUB_REPOSITORY=fixture/repo ANSWER="$answer" PATH="$tmp:$PATH" bash -euc "$repair")"
  [[ "$result" == "$expected" ]] || fail "unexpected release workflow repair for $answer"
done

((failures == 0)) || { echo "ci-changes-test: $failures failed" >&2; exit 1; }
log "ci-changes.sh asks for the gates each path needs: all cases pass"
