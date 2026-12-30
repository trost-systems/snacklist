#!/usr/bin/env bash
# Vercel skips on 0 and builds on 1. Never fall back to a preview.
set -uo pipefail
[[ ${VERCEL_GIT_COMMIT_REF:-} == main ]] || exit 0
cd "$(dirname "${BASH_SOURCE[0]}")/../.." || exit 1

# Vercel checkouts may not have a configured remote.
remote=origin
if ! git remote get-url origin >/dev/null 2>&1; then
  remote="https://github.com/${VERCEL_GIT_REPO_OWNER:-trost-systems}/${VERCEL_GIT_REPO_SLUG:-snacklist}.git"
fi
previous="${VERCEL_GIT_PREVIOUS_SHA:-}"
[[ $previous =~ ^[0-9a-f]{40}$ ]] || exit 1
if ! git cat-file -e "$previous^{commit}" 2>/dev/null; then
  git fetch --quiet --no-tags --depth=1 "$remote" "$previous" || exit 1
fi

# The unit tests also load release helpers, the SDK pin and workflow fixtures.
git diff --quiet "$previous" HEAD -- ops/release-guard \
  app/fastlane/listing_package.rb app/fastlane/metadata marketing/store-listings \
  design/brand/market/lettering/symbol/avatar-512.png site/public/fonts site/public/tokens.css app/web/icons \
  scripts/release/{after-merge,lead-rehearsal,prove-repair,repair-worker,stack}.mjs .fvmrc \
  .github/workflows/{ci,review-gate,rollout-gate}.yml || exit 1
