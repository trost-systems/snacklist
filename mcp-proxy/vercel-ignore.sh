#!/bin/sh
# Vercel skips on 0 and builds on 1 when the comparison is unavailable.
base=${VERCEL_GIT_PREVIOUS_SHA:-}
if [ -n "$base" ] && ! git cat-file -e "$base^{commit}" 2>/dev/null; then
  git fetch --quiet --no-tags --depth=1 origin "$base" || exit 1
fi
if [ -z "$base" ]; then
  # Only a first preview can use the fork point. A first production build always runs.
  [ "${VERCEL_GIT_COMMIT_REF:-main}" != main ] && [ "${VERCEL_ENV:-preview}" = preview ] || exit 1
  main=refs/remotes/origin/main
  if ! git show-ref --verify --quiet "$main"; then
    # A single-branch clone needs an explicit destination for the fetched ref.
    git fetch --quiet --no-tags --depth=50 origin "refs/heads/main:$main" || main=refs/heads/main
  fi
  if ! base=$(git merge-base HEAD "$main" 2>/dev/null); then
    # The preview side of the fork may itself be outside the shallow history.
    git show-ref --verify --quiet "$main" || exit 1
    git fetch --quiet --no-tags --deepen=50 origin "$(git rev-parse HEAD)" || exit 1
    base=$(git merge-base HEAD "$main") || exit 1
  fi
fi
git diff --quiet "$base" HEAD -- ':(top)mcp-proxy' || exit 1
