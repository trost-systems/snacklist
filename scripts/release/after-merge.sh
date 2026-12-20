#!/usr/bin/env bash
# Only for a linked PR with unfinished work in this T3 checkout. Run
# the reviewed, installed helper, never the copy on the current branch.
set -euo pipefail
cd "$(dirname "$0")/../.."
helper="$HOME/Library/Application Support/SnacklistRelease/scripts/release/after-merge.mjs"
if [[ -n ${CI:-} || -z ${T3CODE_THREAD_ID:-} || ! -f $helper ]]; then
  echo "Follow-up unavailable. Use the paired Mac and a linked T3 checkout." >&2
  exit 1
fi
if [[ $# != 2 || ! $2 =~ ^[1-9][0-9]*$ ]]; then
  echo "Usage: scripts/release/after-merge.sh register|cancel <PR>" >&2
  exit 2
fi
case "$1" in
  register)
    head=$(git rev-parse --verify HEAD)
    node "$helper" register "$2" "$head"
    ;;
  cancel) node "$helper" cancel "$2" ;;
  *) exit 2 ;;
esac
