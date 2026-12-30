#!/usr/bin/env bash
# Dispatch only. The workstation never builds a live deployment or needs a Vercel token.
set -euo pipefail
cd "$(dirname "$0")/../.."
repo=trost-systems/snacklist
case ${1:-} in
  --rehearse) mode=rehearse ;;
  --deploy) mode=deploy ;;
  *) echo 'Use --rehearse or --deploy from the exact reviewed main checkout.' >&2; exit 2 ;;
esac
changes=$(git status --porcelain)
[[ -z ${CI:-} && $# == 1 && -z $changes ]] || {
  echo 'Use a clean operator checkout outside CI.' >&2
  exit 2
}
sha=$(git rev-parse --verify HEAD)
[[ $sha =~ ^[0-9a-f]{40}$ && $(gh api user --jq '.id') == 17020705 &&
   $(gh api "repos/$repo/branches/main" --jq 'select(.protected == true) | .commit.sha') == "$sha" ]] || {
  echo 'Only the owner can request the current protected main revision.' >&2
  exit 1
}
gh workflow run deploy-guard.yml --repo "$repo" --ref main -f "revision=$sha" -f "operation=$mode"
