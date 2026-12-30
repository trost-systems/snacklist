#!/bin/sh
# Compare first previews with the fork point on main, later ones with the last deployment.
# Exit 1 builds if either comparison is unavailable.
base=${VERCEL_GIT_PREVIOUS_SHA:-}
if [ -n "$base" ] && ! git cat-file -e "$base^{commit}" 2>/dev/null; then
  git fetch --quiet --no-tags --depth=1 origin "$base" || exit 1
fi
if [ -z "$base" ]; then
  main=refs/remotes/origin/main
  if ! git show-ref --verify --quiet "$main"; then
    git fetch --quiet --no-tags --depth=50 origin "refs/heads/main:$main" || main=refs/heads/main
  fi
  if ! base=$(git merge-base HEAD "$main" 2>/dev/null); then
    # A shallow preview clone may not reach the fork yet.
    git show-ref --verify --quiet "$main" || exit 1
    git fetch --quiet --no-tags --deepen=50 origin "$(git rev-parse HEAD)" || exit 1
    base=$(git merge-base HEAD "$main") || exit 1
  fi
fi
git diff --quiet "$base" HEAD -- ':(top)prototypes' || exit 1
