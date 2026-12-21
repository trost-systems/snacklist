#!/usr/bin/env bash
# Run in app/. Only the encrypted file crosses the Actions artifact boundary.
set -euo pipefail
umask 077
bundle=build/app/outputs/bundle/release/app-release.aab
transfer="${RUNNER_TEMP:?}/snacklist-bundle"
archive="$transfer/app-release.aab.age"
fail() { echo "::error::$1" >&2; exit 1; }

[[ ${AAB_RECIPIENT:-} =~ ^age1[a-z0-9]{58}$ ]] || fail "Expected one internal AAB recipient."
case "${1:-}" in
  encrypt)
    [[ -s $bundle && ! -L $bundle ]] || fail "Missing signed Android bundle."
    mkdir "$transfer"
    age --encrypt --recipient "$AAB_RECIPIENT" --output "$archive" "$bundle"
    [[ "$(head -c 21 "$archive")" == age-encryption.org/v1 ]] || fail "Missing age header."
    ;;
  decrypt)
    # A single private line on stdin. Keep it out of arguments, child environments and files.
    identity="${AAB_IDENTITY:-}"
    unset AAB_IDENTITY
    [[ $identity =~ ^AGE-SECRET-KEY-1[A-Z0-9]{58}$ ]] || fail "Expected one internal AAB identity."
    [[ "$(printf '%s\n' "$identity" | age-keygen -y 2>/dev/null)" == "$AAB_RECIPIENT" ]] ||
      fail "The internal AAB identity and recipient do not match."
    [[ -s $archive && ! -L $archive && ! -e $bundle && ! -L $bundle ]] || fail "Invalid Android handoff."
    mkdir -p "$(dirname "$bundle")"
    # age can emit plaintext before detecting a truncated final chunk.
    partial="$(mktemp "$bundle.XXXXXXXX")"
    trap 'rm -f "$partial"' EXIT
    printf '%s\n' "$identity" | age --decrypt --identity - "$archive" >"$partial" 2>/dev/null ||
      fail "Could not decrypt the Android bundle."
    [[ -s $partial ]] || fail "Empty Android bundle."
    mv "$partial" "$bundle"
    ;;
  *) fail "Use encrypt or decrypt." ;;
esac
