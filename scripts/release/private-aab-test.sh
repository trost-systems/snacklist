#!/usr/bin/env bash
# No signing or Play account. The uploader starts with the artifact alone.
set -euo pipefail
umask 077
here="$(cd "$(dirname "$0")" && pwd)"
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
cd "$tmp"
key_options=()
if [[ "$(age-keygen -help 2>&1 || true)" == *-pq=false* ]]; then key_options=(-pq=false); fi
for name in first other; do
  age-keygen "${key_options[@]}" -o "$name" 2>/dev/null
done
recipient="$(age-keygen -y first)"
identity="$(grep -v '^#' first)"
other="$(grep -v '^#' other)"
bundle=build/app/outputs/bundle/release/app-release.aab
mkdir -p "builder/$(dirname "$bundle")" uploader
# More than one authenticated chunk so truncation exercises partial-output cleanup.
dd if=/dev/zero of="builder/$bundle" bs=65536 count=2 2>/dev/null
echo 'private bundle fixture' >>"builder/$bundle"

reject() {
  if "$@" >"$tmp/error" 2>&1; then echo 'Unexpectedly accepted Android handoff' >&2; exit 1; fi
  if grep -q 'AGE-SECRET-KEY-' "$tmp/error"; then echo 'Identity in error output' >&2; exit 1; fi
}
for mode in false true; do
  export RELEASE_UPLOAD="$mode" RUNNER_TEMP="$tmp/$mode" AAB_RECIPIENT="$recipient"
  mkdir "$RUNNER_TEMP"
  archive="$RUNNER_TEMP/snacklist-bundle/app-release.aab.age"
  cd "$tmp/builder"
  reject env AAB_RECIPIENT= "$here/private-aab.sh" encrypt
  "$here/private-aab.sh" encrypt
  [[ -s $archive && "$(find "$RUNNER_TEMP" -type f | wc -l)" -eq 1 ]]
  if grep -aq 'private bundle fixture' "$archive"; then echo 'Plaintext in archive' >&2; exit 1; fi
  cd "$tmp/uploader"
  AAB_IDENTITY='' reject "$here/private-aab.sh" decrypt
  AAB_IDENTITY="$other" reject "$here/private-aab.sh" decrypt
  AAB_RECIPIENT="$(age-keygen -y "$tmp/other")" AAB_IDENTITY="$other" reject "$here/private-aab.sh" decrypt
  mv "$archive" "$tmp/intact"
  head -c 70000 "$tmp/intact" >"$archive"
  AAB_IDENTITY="$identity" reject "$here/private-aab.sh" decrypt
  [[ ! -e $bundle && -z "$(find . -type f -print -quit)" ]]
  mv "$tmp/intact" "$archive"
  AAB_IDENTITY="$identity" "$here/private-aab.sh" decrypt
  cmp "$tmp/builder/$bundle" "$bundle"
  rm "$bundle"
done
echo 'AAB encryption, authenticated handoff and failed decryption cleanup passed in both modes.'
