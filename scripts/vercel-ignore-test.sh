#!/usr/bin/env bash
# Tests the app, Guard, MCP and prototype ignore commands in a Vercel-like clone: depth 10, so
# an older VERCEL_GIT_PREVIOUS_SHA is missing, as on the release pushes of 2026-11-10 that ended in
# ERROR (job 180). Exit 0 skips the build, 1 builds; any other code fails the deployment. Run by the
# lint gate.
set -euo pipefail
source "$(dirname "$0")/lib.sh"
export VERCEL_GIT_REPO_OWNER=trost-systems VERCEL_GIT_REPO_SLUG=snacklist

tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
failures=0
fail() { echo "FAIL: $*" >&2; failures=$((failures + 1)); }

git init -q -b release "$tmp/origin"
commit() {
  local dir="${3:-$tmp/origin}"
  mkdir -p "$dir/$(dirname "$1")"
  echo "$2" >>"$dir/$1"
  # Stage only the fixture path, leaving the copied ignore scripts out of the diff.
  git -C "$dir" add -- "$1"
  git -C "$dir" -c user.name=t -c user.email=t@t commit -q -m "$1"
  git -C "$dir" rev-parse HEAD
}
outside="$(commit app/lib/main.dart 1)"
for i in $(seq 1 10); do before_app="$(commit "docs/$i.md" "$i")"; done
before_test="$(commit app/lib/main.dart 2)"
before_docs="$(commit app/test/main_test.dart 1)"
commit docs/after.md 1 >/dev/null
git clone -q --depth 10 --branch release "file://$tmp/origin" "$tmp/clone"
git -C "$tmp/clone" cat-file -e "$outside^{commit}" 2>/dev/null && fail "the clone should not hold $outside"
guard=ops/release-guard
mkdir -p "$tmp/clone/scripts" "$tmp/clone/$guard" "$tmp/clone/mcp-proxy" "$tmp/clone/prototypes"
cp "$REPO_ROOT/scripts/vercel-ignore.sh" "$tmp/clone/scripts/"
cp "$REPO_ROOT/$guard/vercel-ignore.sh" "$tmp/clone/$guard/"
cp "$REPO_ROOT/mcp-proxy/vercel-ignore.sh" "$tmp/clone/mcp-proxy/"
cp "$REPO_ROOT/prototypes/vercel-ignore.sh" "$tmp/clone/prototypes/"

expect() {
  local want="$1" ref="$2" prev="$3" why="$4" project="${5:-.}" checkout="${6:-$tmp/clone}" got=0 command
  command="$(jq -er .ignoreCommand "$REPO_ROOT/$project/vercel.json")"
  (cd "$checkout/$project" && VERCEL_GIT_COMMIT_REF="$ref" VERCEL_GIT_PREVIOUS_SHA="$prev" sh -c "$command" >/dev/null 2>&1) || got=$?
  [[ $got == "$want" ]] || fail "$project: $why: exit $got, want $want"
}
expect 0 main "$before_docs" "a main push skips"
expect 0 job/1-x "" "a branch push skips"
expect 1 release "" "release without a previous deployment builds"
expect 1 "" "" "missing ref and previous SHA build"
expect 1 release "$outside" "release builds when the previous commit is outside the clone"
expect 1 release 0123456789abcdef0123456789abcdef01234567 "release builds when the previous commit is unknown"
expect 1 release "$before_app" "release builds when app/ changed"
expect 0 release "$before_test" "release skips when only app/test changed"
expect 0 release "$before_docs" "release skips a docs-only push"
VERCEL_ENV=production expect 1 release "$before_docs" "production always verifies the approved archive"
for path in .fvmrc scripts/flutter-version.sh vercel.json scripts/vercel.sh scripts/join-config.sh scripts/vercel-ignore.sh; do
  base="$(git -C "$tmp/clone" rev-parse HEAD)"
  commit "$path" "# $path" "$tmp/clone" >/dev/null
  expect 1 release "$base" "release builds when $path changed"
done

jq -e '.git.deploymentEnabled == {"**": false, "main": true}' \
  "$REPO_ROOT/$guard/vercel.json" >/dev/null || fail "only main should deploy Guard"
expect 0 "" "" "missing ref skips" "$guard"
expect 0 job/test "" "first preview skips" "$guard"
expect 1 main "" "first deployment builds" "$guard"
expect 1 main 0123456789abcdef0123456789abcdef01234567 "unknown previous commit builds" "$guard"
before_guard="$(git -C "$tmp/clone" rev-parse HEAD)"
for path in "$guard"/{api/tick.js,vercel.json,test/stack.test.mjs} \
  app/fastlane/listing_package.rb app/fastlane/metadata/de-DE/name.txt marketing/store-listings/alt.json \
  design/brand/market/lettering/symbol/avatar-512.png site/public/fonts/{test.woff2,OFL-test.txt} \
  site/public/tokens.css app/web/icons/{apple-touch-icon,Icon-192,Icon-512}.png \
  scripts/release/{after-merge,lead-rehearsal,prove-repair,repair-worker,stack}.mjs .fvmrc \
  .github/workflows/{ci,review-gate,rollout-gate}.yml; do
  base="$(git -C "$tmp/clone" rev-parse HEAD)"
  commit "$path" change "$tmp/clone" >/dev/null
  expect 1 main "$base" "builds when $path alone changed" "$guard"
done
rehearsal=scripts/release/lead-rehearsal.mjs
base="$(git -C "$tmp/clone" rev-parse HEAD)"
changed="$(commit "$rehearsal" change "$tmp/clone")"
expect 1 main "$base" "builds when $rehearsal is modified" "$guard"
git -C "$tmp/clone" rm -q -- "$rehearsal"
git -C "$tmp/clone" -c user.name=t -c user.email=t@t commit -q -m "remove $rehearsal"
expect 1 main "$changed" "builds when $rehearsal is removed" "$guard"
expect 0 release "$before_guard" "Guard changes on release skip" "$guard"
expect 0 job/test "$before_guard" "Guard changes on a preview branch skip" "$guard"

expect 1 main "" "first deployment builds" mcp-proxy
expect 0 main "$outside" "fetches an unchanged previous commit outside the clone" mcp-proxy
expect 1 main 0123456789abcdef0123456789abcdef01234567 "unknown previous commit builds" mcp-proxy
expect 0 main "$before_docs" "unrelated changes skip" mcp-proxy
before_proxy="$(git -C "$tmp/clone" rev-parse HEAD)"
expect 1 job/test "" "first proxy preview builds if fetching main fails" mcp-proxy
expect 1 prototype/demo "" "first prototype preview builds if fetching main fails" prototypes
git -C "$tmp/clone" update-ref refs/remotes/origin/main "$before_proxy"
expect 0 job/test "" "first proxy preview skips unrelated changes against local main" mcp-proxy
expect 0 prototype/demo "" "first prototype preview skips unrelated changes against local main" prototypes
expect 1 main "" "first production deployment builds even with main available" mcp-proxy
proxy="$(commit mcp-proxy/public/en.html change "$tmp/clone")"
after_proxy="$(commit docs/after.md change "$tmp/clone")"
expect 1 main "$before_guard" "Guard input changed before HEAD" "$guard"
expect 0 main "$before_proxy" "proxy and docs alone skip" "$guard"
expect 0 main "$proxy" "docs alone skip" mcp-proxy
expect 1 main "$before_proxy" "proxy changed before HEAD" mcp-proxy
expect 1 job/test "" "first proxy preview builds for a change before HEAD" mcp-proxy
expect 1 job/test "$before_proxy" "proxy preview builds" mcp-proxy
expect 0 job/test "$proxy" "unchanged proxy skips on a preview branch" mcp-proxy
main_tip="$(commit mcp-proxy/vercel.json change "$tmp/clone")"
expect 1 main "$after_proxy" "a proxy config change alone builds" mcp-proxy
git -C "$tmp/clone" update-ref refs/remotes/origin/main "$main_tip"
git -C "$tmp/clone" switch -q -c job/test "$after_proxy"
commit docs/preview.md change "$tmp/clone" >/dev/null
VERCEL_ENV=preview expect 0 job/test "" "proxy changes only on main do not trigger a first preview" mcp-proxy
expect 1 job/test "$outside" "proxy preview builds when the fetched previous tree differs" mcp-proxy
VERCEL_ENV=production expect 1 job/test "" "production never falls back to main" mcp-proxy

jq -e '.git.deploymentEnabled == {"main": false, "**": false, "prototype/*": true}' \
  "$REPO_ROOT/prototypes/vercel.json" >/dev/null || fail "only prototype/* branches should deploy"
expect 0 prototype/demo "" "first prototype preview skips when prototypes match origin/main" prototypes
expect 0 prototype/demo "$outside" "unchanged previous tree skips" prototypes
expect 1 prototype/demo 0123456789abcdef0123456789abcdef01234567 "unknown previous commit builds" prototypes
expect 0 prototype/demo "$before_proxy" "unrelated changes skip" prototypes
before_prototype="$(git -C "$tmp/clone" rev-parse HEAD)"
prototype="$(commit prototypes/index.html change "$tmp/clone")"
commit docs/preview.md more "$tmp/clone" >/dev/null
expect 1 prototype/demo "" "first prototype preview builds when prototypes differ from main" prototypes
expect 1 prototype/demo "$before_prototype" "prototype changed before HEAD" prototypes
expect 0 prototype/demo "$prototype" "docs alone skip" prototypes

# Like a first Vercel preview, each single-branch clone lacks both main refs.
git -C "$tmp/origin" switch -q -c main "$before_docs"
commit mcp-proxy/vercel.json main-only >/dev/null
commit prototypes/index.html main-only >/dev/null
for project in mcp-proxy prototypes; do
  git clone -q --depth 1 --branch release "file://$tmp/origin" "$tmp/$project"
  mkdir -p "$tmp/$project/$project"
  cp "$REPO_ROOT/$project/vercel-ignore.sh" "$tmp/$project/$project/"
  VERCEL_ENV=preview expect 0 prototype/demo "" "first preview fetches main and ignores changes only on main since the fork" "$project" "$tmp/$project"
  commit "$project/index.html" change "$tmp/$project" >/dev/null
  VERCEL_ENV=preview expect 1 prototype/demo "" "first preview builds a change since the fork" "$project" "$tmp/$project"
done

# Vercel may omit origin. Redirect the public URL to the local fixture, without network access.
for project in mcp-proxy prototypes; do
  checkout="$tmp/no-origin-$project"
  git clone -q --depth 1 --branch release "file://$tmp/origin" "$checkout"
  git -C "$checkout" remote remove origin
  git -C "$checkout" config url."file://$tmp/origin".insteadOf https://github.com/trost-systems/snacklist.git
  mkdir -p "$checkout/$project"
  cp "$REPO_ROOT/$project/vercel-ignore.sh" "$checkout/$project/"
  VERCEL_ENV=preview expect 0 prototype/demo "" "first preview fetches main without origin" "$project" "$checkout"
  commit "$project/change.txt" change "$checkout" >/dev/null
  VERCEL_ENV=preview expect 1 prototype/demo "" "changed first preview builds without origin" "$project" "$checkout"
done

for project in mcp-proxy prototypes "$guard"; do
  checkout="$tmp/no-origin-fetch-$project"
  git clone -q --depth 1 --branch release "file://$tmp/origin" "$checkout"
  git -C "$checkout" remote remove origin
  git -C "$checkout" config url."file://$tmp/origin".insteadOf https://github.com/trost-systems/snacklist.git
  mkdir -p "$checkout/$project"
  cp "$REPO_ROOT/$project/vercel-ignore.sh" "$checkout/$project/"
  ref=prototype/demo
  if [[ $project == "$guard" ]]; then ref=main; fi
  expect 0 "$ref" "$outside" "fetches missing previous commit without origin" "$project" "$checkout"
  git -C "$checkout" cat-file -e "$outside^{commit}" || fail "$project: previous commit was not fetched without origin"
  git -C "$checkout" config url."file://$tmp/origin".insteadOf https://example.invalid/unused
  git -C "$checkout" config url."file://$tmp/missing".insteadOf https://github.com/trost-systems/snacklist.git
  expect 1 "$ref" 0123456789abcdef0123456789abcdef01234567 "fetch failure builds without origin" "$project" "$checkout"
done

# Each project must fetch its own missing previous commit, including for changed trees.
for project in mcp-proxy prototypes "$guard"; do
  ref=prototype/demo
  if [[ $project == "$guard" ]]; then ref=main; fi
  git clone -q --depth 1 --branch release "file://$tmp/origin" "$tmp/fetch-$project"
  mkdir -p "$tmp/fetch-$project/$project"
  cp "$REPO_ROOT/$project/vercel-ignore.sh" "$tmp/fetch-$project/$project/"
  git -C "$tmp/fetch-$project" cat-file -e "$outside^{commit}" 2>/dev/null && fail "$project: previous commit should be missing"
  expect 0 "$ref" "$outside" "fetches an unchanged previous tree" "$project" "$tmp/fetch-$project"
  git -C "$tmp/fetch-$project" cat-file -e "$outside^{commit}" || fail "$project: previous commit was not fetched"
  git clone -q --depth 1 --branch release "file://$tmp/origin" "$tmp/changed-$project"
  mkdir -p "$tmp/changed-$project/$project"
  cp "$REPO_ROOT/$project/vercel-ignore.sh" "$tmp/changed-$project/$project/"
  commit "$project/change.txt" change "$tmp/changed-$project" >/dev/null
  expect 1 "$ref" "$outside" "fetched previous tree differs" "$project" "$tmp/changed-$project"
  git -C "$tmp/changed-$project" cat-file -e "$outside^{commit}" || fail "$project: previous commit was not fetched"
done

((failures == 0)) || exit 1
echo "vercel-ignore-test: ok"
