#!/usr/bin/env bash
# Called in app/. Partition whole files so each test file compiles and
# executes once across the three workers. Git's byte ordering is identical
# on every checkout. Never turn a failed or empty enumeration into success.
set -euo pipefail
[[ $# == 1 && $1 =~ ^[123]$ ]] || exit 2
manifest="$(mktemp)"
trap 'rm -f "$manifest"' EXIT
git ls-files -z --cached --others --exclude-standard -- 'test/*_test.dart' > "$manifest"
index=0
while IFS= read -r -d '' file; do
  [[ -f $file && ! -L $file && $file == test/*_test.dart ]] || exit 1
  if (( index % 3 + 1 == $1 )); then printf '%s\0' "$file"; fi
  (( index += 1 ))
done < "$manifest"
(( index >= 3 ))
