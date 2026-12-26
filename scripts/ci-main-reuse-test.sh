#!/usr/bin/env bash
# Tests scripts/ci-main-reuse.sh in a scratch repository, with a gh stub that answers only the
# API reads it must make (queue evidence, main's commit's PRs, the PR head, the head's ci-ok), each from the
# case's fixture, and fails any other request. Run by the lint gate.
set -euo pipefail
source "$(dirname "$0")/lib.sh"

tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
failures=0
fail() { echo "FAIL: $*" >&2; failures=$((failures + 1)); }

git init -q -b main "$tmp/repo"
cd "$tmp/repo"
c() { git -c user.name=t -c user.email=t@t commit -q --allow-empty "$@"; git rev-parse HEAD; }
base="$(c -m base)"
echo a >f && git add f
main="$(c -m 'the PR (#1)')"
tree="$(git rev-parse "$main^{tree}")"
head=1111111111111111111111111111111111111111

mkdir "$tmp/bin"
cat >"$tmp/bin/gh" <<STUB
#!/usr/bin/env bash
# gh api <path> --jq <filter>: the case's fixture for exactly that path through jq, else an error.
[[ \$1 == api && \$3 == --jq ]] || { echo "unexpected gh call: \$*" >&2; exit 2; }
case \$2 in
  'repos/o/r/actions/workflows/393139098/runs?event=merge_group&head_sha=$main&per_page=100') kind=groups ;;
  'repos/o/r/actions/runs/400/attempts/2/jobs?per_page=100') kind=jobs ;;
  repos/o/r/actions/runs/42) kind=source ;;
  repos/o/r/commits/$main/pulls) kind=pulls ;;
  repos/o/r/commits/$head) kind=commit ;;
  'repos/o/r/commits/$head/check-runs?check_name=ci-ok&filter=all&per_page=100') kind=checks ;;
  *) echo "HTTP 404: Not Found (\$2)" >&2; exit 1 ;;
esac
[[ -f \$FIXTURES/\$kind ]] || { echo "HTTP 502: Bad Gateway" >&2; exit 1; }
jq -r "\$4" "\$FIXTURES/\$kind"
STUB
chmod +x "$tmp/bin/gh"

# reuse() <want> <name> <pulls json> <head commit json> <check-runs json>; "-" leaves a fixture out.
reuse() {
  local want="$1" name="$2" got
  export FIXTURES="$tmp/fixtures/$name"
  mkdir -p "$FIXTURES"
  echo "${groups:-}" >"$FIXTURES/groups"
  echo "${jobs:-}" >"$FIXTURES/jobs"
  [[ $3 == - ]] || echo "$3" >"$FIXTURES/pulls"
  [[ $4 == - ]] || echo "$4" >"$FIXTURES/commit"
  [[ $5 == - ]] || echo "$5" >"$FIXTURES/checks"
  echo "{\"path\":\".github/workflows/${6:-ci}.yml\",\"event\":\"pull_request\",\"head_sha\":\"$head\",\"status\":\"completed\",\"conclusion\":\"success\"}" >"$FIXTURES/source"
  got="$(PATH="$tmp/bin:$PATH" GITHUB_REPOSITORY=o/r "$REPO_ROOT/scripts/ci-main-reuse.sh" "$main" 2>"$FIXTURES/err")" \
    || fail "$name: exit $?"
  [[ $got == "reuse=$want" ]] || fail "$name: '$got', want reuse=$want ($(cat "$FIXTURES/err"))"
}
pulls="[{\"number\": 1, \"merged_at\": \"2026-11-18T10:00:00Z\", \"base\": {\"ref\": \"main\"}, \"head\": {\"sha\": \"$head\"}}]"
same="{\"commit\": {\"tree\": {\"sha\": \"$tree\"}}, \"parents\": [{\"sha\": \"$base\"}]}"
run() { echo "{\"app\": {\"slug\": \"${3:-github-actions}\"}, \"status\": \"completed\", \"conclusion\": \"$1\", \"completed_at\": \"$2\", \"html_url\": \"https://github.com/o/r/actions/runs/42/job/15\"}"; }
checks() { local IFS=,; echo "{\"check_runs\": [$*]}"; }
green="$(checks "$(run success 2026-11-18T09:00:00Z)")"
groups='{"total_count":0,"workflow_runs":[]}'

reuse true same-tree-parent-green "$pulls" "$same" "$green"
reuse false unrelated-ci-ok "$pulls" "$same" "$green" another
reuse true green-rerun-after-red "$pulls" "$same" "$(checks "$(run failure 2026-11-18T08:00:00Z)" "$(run success 2026-11-18T09:00:00Z)")"
reuse false red-rerun-after-green "$pulls" "$same" "$(checks "$(run success 2026-11-18T08:00:00Z)" "$(run failure 2026-11-18T09:00:00Z)")"
reuse false no-ci-ok "$pulls" "$same" "$(checks)"
reuse false ci-ok-running "$pulls" "$same" '{"check_runs": [{"app": {"slug": "github-actions"}, "status": "in_progress", "conclusion": null, "completed_at": null}]}'
reuse false ci-ok-of-another-app "$pulls" "$same" "$(checks "$(run success 2026-11-18T09:00:00Z other)")"
reuse false other-tree "$pulls" "{\"commit\": {\"tree\": {\"sha\": \"$head\"}}, \"parents\": [{\"sha\": \"$base\"}]}" "$green"
reuse false other-parent "$pulls" "{\"commit\": {\"tree\": {\"sha\": \"$tree\"}}, \"parents\": [{\"sha\": \"$head\"}]}" "$green"
reuse false merge-commit-head "$pulls" "{\"commit\": {\"tree\": {\"sha\": \"$tree\"}}, \"parents\": [{\"sha\": \"$base\"}, {\"sha\": \"$head\"}]}" "$green"
reuse false no-pr '[]' "$same" "$green"
reuse false open-pr "[{\"number\": 1, \"merged_at\": null, \"base\": {\"ref\": \"main\"}, \"head\": {\"sha\": \"$head\"}}]" "$same" "$green"
reuse false pr-into-other-branch "[{\"number\": 1, \"merged_at\": \"2026-11-18T10:00:00Z\", \"base\": {\"ref\": \"release\"}, \"head\": {\"sha\": \"$head\"}}]" "$same" "$green"
reuse false pulls-api-error - "$same" "$green"
reuse false commit-api-error "$pulls" - "$green"
reuse false checks-api-error "$pulls" "$same" -

group="$(jq -cn --arg c "$main" --arg b "$base" '{total_count:1,workflow_runs:[
  {id:400,run_attempt:2,run_number:90,workflow_id:393139098,path:".github/workflows/ci.yml",
   event:"merge_group",repository:{id:1429864759},head_repository:{id:1429864759},
   head_sha:$c,head_branch:("gh-readonly-queue/main/pr-948-"+$b),status:"completed",conclusion:"success"}]}')"
jobs="$(jq -cn --arg c "$main" '{total_count:3,jobs:["ci-ok","lint","changes"]|map({name:.,head_sha:$c,conclusion:"success"})}')"
groups="$group" reuse true exact-queue-range - - -
case_number=0
for change in '.head_repository.id=2' '.head_sha="old"' '.head_branch="gh-readonly-queue/main/pr-1-old"' \
  '.event="push"' '.path=".github/workflows/other.yml"' '.status="in_progress"' '.conclusion="failure"'; do
  case_number=$((case_number + 1))
  groups="$(jq ".workflow_runs[0] |= ($change)" <<<"$group")" reuse false "wrong-group-$case_number" "$pulls" "$same" "$green"
done
groups="$(jq '.total_count=2 | .workflow_runs += [(.workflow_runs[0] | .run_number=91 | .conclusion="failure")]' <<<"$group")" \
  reuse false red-after-green-group "$pulls" "$same" "$green"
groups="$group" jobs="$(jq '.jobs[0].conclusion="skipped"' <<<"$jobs")" reuse false skipped-group - - -
groups="$group" jobs="$(jq '.total_count=4' <<<"$jobs")" reuse false incomplete-group - - -

[[ $failures == 0 ]] || { echo "ci-main-reuse-test: $failures failed" >&2; exit 1; }
echo "ci-main-reuse-test: ok"
