#!/usr/bin/env bash
# Keep one daily price incident. Only a change to the set of failures warrants
# another comment. Never put provider text, price logs or credentials in the issue.
set -euo pipefail

repo=trost-systems/snacklist
[[ $GITHUB_REPOSITORY == "$repo" && $GITHUB_RUN_ID =~ ^[1-9][0-9]*$ ]] || exit 2
run="https://github.com/$repo/actions/runs/$GITHUB_RUN_ID"
export ISSUE_TITLE='Store prices drifted from scripts/iap/product.ts'
issues=$(gh issue list --repo "$repo" --author 'github-actions[bot]' --state open --limit 500 \
  --json number,title,body --jq 'map(select(.title == env.ISSUE_TITLE))')

if [[ $1 == close ]]; then
  while read -r n; do
    [[ $n =~ ^[1-9][0-9]*$ ]] || continue
    gh issue close "$n" --repo "$repo" --comment "Run $run found no drift."
  done < <(jq -r '.[].number' <<< "$issues")
  exit 0
fi
[[ $1 == report && -r $2 ]] || exit 2
digest=$(LC_ALL=C awk '/^(FAIL: |Google Play Lifetime )/' "$2" | LC_ALL=C sort -u | sha256sum | cut -d' ' -f1)
marker="<!-- snacklist-store-report $digest -->"
message="Run $run found an unexpected price, an availability change or a store API failure. Review the FAIL lines in the run log. Store-managed price differences alone are informational.

$marker"
open=$(jq -r '.[0].number // empty' <<< "$issues")
if [[ -z $open ]]; then
  gh issue create --repo "$repo" --title "$ISSUE_TITLE" --body "$message"
  exit 0
fi
[[ $open =~ ^[1-9][0-9]*$ ]] || exit 2
# Only a receipt from the original bot counts. Human comments must neither
# suppress a new incident nor cause a repeat notification.
last=$(
  {
    jq -r '.[0].body' <<< "$issues"
    gh api "repos/$repo/issues/$open/comments?per_page=100" --paginate \
      --jq '.[] | select(.user.id == 41898282) | .body'
  } | tr -d '\r' | awk '/^<!-- snacklist-store-report [a-f0-9]+ -->$/ { marker=$0 } END { print marker }'
)
if [[ $last == "$marker" ]]; then
  echo "Unchanged price incident #$open. No repeat notification."
else
  gh issue comment "$open" --repo "$repo" --body "$message"
fi
