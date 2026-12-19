#!/usr/bin/env bash
# The exact stable SDK for local gates, bootstrap and Vercel. Reject channel names and
# ranges before using the value in a directory name, release lookup or git checkout.
set -euo pipefail
file="$(dirname "$0")/../.fvmrc"
jq -ers '
  select(length == 1) | .[0].flutter | strings
  | select(test("^[0-9]+[.][0-9]+[.][0-9]+\\z"))
' "$file" || {
  echo 'Expected an exact Flutter version (x.y.z) in the "flutter" field of .fvmrc' >&2
  exit 1
}
