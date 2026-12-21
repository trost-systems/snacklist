#!/usr/bin/env bash
# Native stack lifecycle. A submission opens drafts. Publish revisions with
# push-pr.sh, then land a verified prefix with merge-pr.sh <top-PR-number>.
set -euo pipefail
source "$(dirname "$0")/lib.sh"
cd "$REPO_ROOT"
unset GH_STACK_NO_ATOMIC
usage() {
  echo "usage: scripts/stack-pr.sh create <branch>... | add <branch> | submit | checkout <number> | rebase" >&2
  exit 2
}
[[ $# -ge 1 ]] || usage
operation="$1"
shift
if [[ -n $(git status --porcelain --untracked-files=no) ]]; then
  echo 'Commit or stash your changes before changing a native stack.' >&2
  exit 1
fi
valid_branch() {
  [[ "$1" != main && "$1" != release && "$1" != -* ]] || usage
  git check-ref-format "refs/heads/$1" || usage
}
check_stack() {
  gh stack view --json | jq -e '
    .trunk == "main" and (.branches | length > 0) and
    all(.branches[]; .name != "main" and .name != "release" and .isQueued != true)' >/dev/null ||
    { echo 'Expected a local GitHub stack on main with no queued branches.' >&2; exit 1; }
}
case "$operation" in
  create)
    [[ $# -ge 1 ]] || usage
    for branch in "$@"; do valid_branch "$branch"; done
    gh stack init --base main "$@"
    ;;
  add)
    [[ $# == 1 ]] || usage
    valid_branch "$1"
    check_stack
    gh stack add "$1"
    ;;
  checkout)
    [[ $# == 1 && "$1" =~ ^[1-9][0-9]*$ ]] || usage
    gh stack checkout "$1"
    check_stack
    ;;
  submit)
    [[ $# == 0 ]] || usage
    check_stack
    # --auto creates drafts. Never infer approval from a local stack.
    gh stack submit --auto --remote origin
    ;;
  rebase)
    [[ $# == 0 ]] || usage
    check_stack
    # Refresh the active prefix after partial merges, rebase dependents,
    # and publish with the extension's atomic per-branch leases.
    GH_PROMPT_DISABLED=1 gh stack sync --remote origin
    node scripts/release/stack.mjs verify-sync
    ;;
  *) usage ;;
esac
