#!/usr/bin/env bash
# The public issue can have arbitrary replies. Run the exact reporter with
# a fake GitHub CLI and no network, store credentials or personal token.
set -euo pipefail
export TEST_STATE GITHUB_RUN_ID=123 GITHUB_REPOSITORY=trost-systems/snacklist
TEST_STATE=$(mktemp -d)
trap 'rm -rf "$TEST_STATE"' EXIT
export GH_CONFIG_DIR="$TEST_STATE"
unset GH_TOKEN GITHUB_TOKEN
report=$(dirname "$0")/price-alert.sh
log=$TEST_STATE/check
echo '[]' > "$TEST_STATE/issues"
echo '[]' > "$TEST_STATE/comments"
gh() {
  local data="$TEST_STATE"
  case "$1 $2" in
    'issue list')
      [[ " $* " == *' --author github-actions[bot] '* ]] || return 1
      jq "${!#}" "$data/issues" ;;
    'issue create')
      [[ ${!#} == *'/runs/123'* && ${!#} != *'provider-details'* ]] || return 1
      jq -n --arg title "$ISSUE_TITLE" --arg body "${!#}" '[{number:461,title:$title,body:$body}]' > "$data/issues"
      echo create >> "$data/calls" ;;
    'api repos/trost-systems/snacklist/issues/461/comments?per_page=100')
      [[ " $* " == *' --paginate '* ]] || return 1
      jq -r "${!#}" "$data/comments" ;;
    'issue comment')
      [[ $3 == 461 ]] || return 1
      jq --arg body "${!#}" '. + [{user:{id:41898282},body:$body}]' "$data/comments" > "$data/next"
      mv "$data/next" "$data/comments"
      echo comment >> "$data/calls" ;;
    'issue close') [[ $3 == 461 ]] || return 1
      echo close >> "$data/calls" ;;
    *) echo 'Unexpected gh command' >&2; return 1 ;;
  esac
}
export -f gh
printf 'FAIL: provider-details\nFAIL: annual\nnote: local price 1\n' > "$log"
"$report" report "$log"
export GITHUB_RUN_ID=124
printf 'note: local price 2\nFAIL: annual\nFAIL: provider-details\n' > "$log"
"$report" report "$log"
printf 'FAIL: unavailable\n' > "$log"
"$report" report "$log"
# A reply by another user copies the marker from the first incident.
jq '[{user:{id:1},body:.[0].body}]' "$TEST_STATE/issues" > "$TEST_STATE/other"
jq -s 'add' "$TEST_STATE/comments" "$TEST_STATE/other" > "$TEST_STATE/next"
mv "$TEST_STATE/next" "$TEST_STATE/comments"
"$report" report "$log"
printf 'FAIL: annual\nFAIL: provider-details\n' > "$log"
"$report" report "$log"
"$report" close
diff -u <(printf 'create\ncomment\ncomment\nclose\n') "$TEST_STATE/calls"
echo 'Store alert tests passed.'
