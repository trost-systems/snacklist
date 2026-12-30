#!/usr/bin/env bash
# Real branches and atomic pushes to a disposable local remote. Replace only
# GitHub and the slow push checks. The guard tests exercise the merge API.
set -euo pipefail
source "$(dirname "$0")/lib.sh"
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
export FAKE_REMOTE="$tmp/remote" FAKE_STACK="$tmp" PATH="$tmp/bin:$PATH"
export GIT_AUTHOR_NAME=dev GIT_AUTHOR_EMAIL=dev@example.com GIT_COMMITTER_NAME=dev GIT_COMMITTER_EMAIL=dev@example.com
unset MODEL_CO_AUTHOR PUSH_PR_KEEP_DRAFT PUSH_PR_SKIP_CHECKS
git init -q --bare -b main "$tmp/remote"
git clone -q "$tmp/remote" "$tmp/work" 2>/dev/null
mkdir -p "$tmp/bin" "$tmp/work"/{scripts/release,ops/release-guard/lib,site,releases}
cp "$REPO_ROOT"/scripts/{lib,push-pr,merge-pr,stack-pr}.sh "$tmp/work/scripts/"
cp "$REPO_ROOT"/scripts/release/{changelog.mjs,plan.sh,stack.mjs} "$tmp/work/scripts/release/"
cp "$REPO_ROOT"/ops/release-guard/lib/{github,policy,queue-evidence,queue-ci,repair,ci,stack,stack-merge,protection}.mjs "$tmp/work/ops/release-guard/lib/"
cp "$REPO_ROOT/site/releases.mjs" "$tmp/work/site/"
cp "$REPO_ROOT/releases/flags.json" "$tmp/work/releases/"
cd "$tmp/work"
cat >scripts/push-checks.sh <<'CHECKS'
#!/usr/bin/env bash
echo "$1" >"$FAKE_STACK/checked"
CHECKS
cat >"$tmp/bin/gh" <<'GH'
#!/usr/bin/env bash
set -euo pipefail
remote() { git --git-dir="$FAKE_REMOTE" rev-parse "refs/heads/$1"; }
case "$1 $2" in
  'pr view')
    case "$*" in
      *number,title,state*) if [[ "$3" == offline ]]; then echo "12 Offline"; else echo "11 Grants"; fi ;;
      *--json\ body*) printf 'Independent layer\n\n## Changelog\nnone\n' ;;
      *isDraft*) echo true ;;
      *headRefOid*) remote "$(git branch --show-current)" ;;
      *labels*) exit 0 ;;
      *) exit 2 ;;
    esac ;;
  'pr ready') echo "$3" >>"$FAKE_STACK/ready" ;;
  'api repos/'*/actions/workflows/393139098/runs\?*)
    branch="$(git branch --show-current)"
    jq -nc --arg sha "$(remote "$branch")" --arg branch "$branch" '
      {workflow_runs:[{run_number:18,workflow_id:393139098,event:"pull_request",repository:{id:1429864759},
        head_branch:$branch,head_sha:$sha,pull_requests:[{number:(if $branch == "offline" then 12 else 11 end)}]}]}' ;;
  'stack view')
    jq -nc --arg name "$(git branch --show-current)" \
      --arg landed "$(test ! -f "$FAKE_STACK/partial" || echo yes)" '
      {currentBranch:$name,trunk:"main",branches:(
        (if $landed=="yes" then [{name:"schema",pr:{number:10},isMerged:true}] else [] end)
        + [{name:"grants",pr:{number:11}},{name:"offline",pr:{number:12}}])}' ;;
  'stack rebase')
    # --no-trunk alone starts at slot two, even when slot one merged.
    # Replaying the edited parent there would use this checkout's stale main.
    [[ "$(git branch --show-current)" == grants ]]
    if [[ -f $FAKE_STACK/partial && "$*" == "stack rebase --no-trunk" ]]; then
      echo 'Started a partial rebase at the wrong branch' >&2
      exit 1
    fi
    [[ "$*" == 'stack rebase --no-trunk --upstack -- offline' ]]
    git rebase -q --onto grants origin/grants offline
    if [[ -f $FAKE_STACK/drift ]]; then
      # git patch-id --stable would silently accept this indentation change.
      printf '  mixed\noffline\n' >app/test/offline_test.dart
      git commit -qam 'unexpected change'
    fi
    git switch -q grants ;;
  'stack init'|'stack add'|'stack checkout'|'stack submit'|'stack sync')
    printf '%s\n' "$*" >>"$FAKE_STACK/commands" ;;
  'api -H')
    [[ $# == 4 ]] # no merge writes, particularly no synchronous /merge
    jq -nc --arg path "$4" --arg main "$(remote main)" --arg bottom "$(remote grants)" \
      --argjson prefix "$(test -f "$FAKE_STACK/partial" && echo 1 || echo 0)" \
      --arg top "$(remote offline)" --arg standalone "$(test ! -f "$FAKE_STACK/unstacked" || echo yes)" '
      def branch($ref;$sha): {ref:$ref,sha:$sha,repo:{id:1429864759}};
      def layer($n;$base;$head): {number:$n,state:"open",draft:true,head:$head,base:$base,
        labels:[],merged_at:null,commits:1,changed_files:1,
        stack:(if $standalone == "yes" then null else {id:66,number:20,size:(2+$prefix),
          position:($n-10+$prefix),base:{ref:"main",sha:$main}} end)};
      branch("main";$main) as $m | branch("grants";$bottom) as $b | branch("offline";$top) as $o |
      if $path|endswith("/git/ref/heads/main") then {ref:"refs/heads/main",object:{type:"commit",sha:$main}}
      elif $path|endswith("/stacks/20") then {id:66,number:20,open:true,base:{ref:"main"},
        pull_requests:((if $prefix==1 then [layer(10;$m;branch("schema";"a"*40)) +
          {state:"closed",merged_at:"2026-12-19T00:00:00Z"}] else [] end)
          + [layer(11;$m;$b),layer(12;$b;$o)])}
      elif $path|endswith("/pulls/11") then layer(11;$m;$b)
      elif $path|endswith("/pulls/12") then layer(12;$b;$o)
      else error("unexpected API call " + $path) end' ;;
  *) echo "unexpected gh arguments $*" >&2; exit 1 ;;
esac
GH
chmod +x scripts/push-checks.sh "$tmp/bin/gh"
git commit --allow-empty -qm 'before schema'
git add scripts site releases ops
git commit -qm 'initial'
git push -q origin HEAD:main
trunk="$(git rev-parse HEAD)"
scripts/stack-pr.sh create grants
git switch -qc grants
mkdir -p supabase/deploy
echo 'exact grants' >supabase/deploy/preflight
git add supabase
git commit -qm preflight -m "Co-authored-by: Lower <lower@example.com>"
git push -qu origin HEAD
bottom="$(git rev-parse HEAD)"
scripts/stack-pr.sh add offline
git switch -qc offline
mkdir -p app/test
echo mixed >app/test/offline_test.dart
git add app
git commit -qm mixed
git push -qu origin HEAD
scripts/stack-pr.sh submit
scripts/stack-pr.sh checkout 20
scripts/stack-pr.sh rebase
diff -u - "$tmp/commands" <<'EXPECTED'
stack init --base main grants
stack add offline
stack submit --auto --remote origin
stack checkout 20
stack sync --remote origin
EXPECTED
if scripts/stack-pr.sh create release 2>/dev/null; then exit 1; fi
echo offline >>app/test/offline_test.dart
git commit -qam offline -m "Co-authored-by: Upper <upper@example.com>"
# A branch-on-branch PR without native stack membership must never be flattened.
touch "$tmp/unstacked"
before="$(git rev-parse HEAD)"
if scripts/push-pr.sh >"$tmp/out" 2>&1 || scripts/merge-pr.sh --dry-run 12 >"$tmp/out" 2>&1; then exit 1; fi
grep -q 'native GitHub stack' "$tmp/out"
[[ "$(git rev-parse HEAD)" == "$before" ]]
rm "$tmp/unstacked"
scripts/push-pr.sh
[[ "$(cat "$tmp/checked")" == "$bottom" && "$(git rev-parse origin/offline^)" == "$bottom" ]]
[[ "$(git diff --name-only origin/grants origin/offline)" == app/test/offline_test.dart ]]
[[ "$(git log -1 --format=%s origin/offline)" == 'Offline (#12)' ]]
[[ "$(git log -1 --format=%B origin/offline)" == *upper@example.com* ]]
[[ "$(git log -1 --format=%B origin/offline)" != *lower@example.com* ]]
old_top="$(git rev-parse origin/offline)"
git switch -q grants
touch "$tmp/partial"
git branch -f main "$trunk^"
echo permissions >>supabase/deploy/preflight
git commit -qam permissions
before="$(git rev-parse HEAD)"
touch untracked
if scripts/push-pr.sh >"$tmp/out" 2>&1; then exit 1; fi
grep -q 'untracked files' "$tmp/out"
[[ "$(git rev-parse HEAD)" == "$before" && "$(git rev-parse origin/offline)" == "$old_top" ]]
rm untracked
# gh stack sync can warn about a rejected atomic push and still exit zero.
if scripts/stack-pr.sh rebase >"$tmp/out" 2>&1; then
  echo 'Sync reported success with unpublished commits' >&2
  exit 1
fi
grep -q 'Unpublished stack branch' "$tmp/out"
scripts/push-pr.sh
[[ "$(git rev-parse main)" == "$(git rev-parse "$trunk^")" ]]
scripts/stack-pr.sh rebase
[[ "$(cat "$tmp/checked")" == "$trunk" && "$(git rev-parse origin/grants^)" == "$trunk" ]]
[[ "$(git rev-parse origin/offline^)" == "$(git rev-parse origin/grants)" ]]
[[ "$(git diff --name-only origin/main origin/grants)" == supabase/deploy/preflight ]]
[[ "$(git diff --name-only origin/grants origin/offline)" == app/test/offline_test.dart ]]
git diff --exit-code "$old_top" origin/offline -- app
[[ "$(git log -1 --format=%B origin/grants)" == *lower@example.com* ]]
[[ "$(cat "$tmp/ready")" == $'12\n11' ]]
# A rebase that also changed the child's patch must publish neither layer.
touch "$tmp/drift"
echo new >>supabase/deploy/preflight
git commit -qam update
if scripts/push-pr.sh >"$tmp/out" 2>&1; then exit 1; fi
grep -q 'Child diff changed' "$tmp/out"
for branch in grants offline main; do
  [[ "$(git --git-dir="$FAKE_REMOTE" rev-parse "refs/heads/$branch")" == "$(git rev-parse "origin/$branch")" ]]
done
[[ "$(git rev-parse origin/main)" == "$trunk" ]]
# Matching branch tips alone are insufficient when main advanced during sync.
git switch -q --detach
git branch -f grants origin/grants
git branch -f offline origin/offline
git switch -q grants
next="$(git --git-dir="$FAKE_REMOTE" commit-tree -m next "$trunk^{tree}" -p "$trunk")"
git --git-dir="$FAKE_REMOTE" update-ref refs/heads/main "$next" "$trunk"
git fetch -q origin main
if scripts/stack-pr.sh rebase >"$tmp/out" 2>&1; then exit 1; fi
grep -q 'Stack parent moved' "$tmp/out"
log 'stack-pr.sh: native stack creation, per-layer pushes and rebase checks passed'
