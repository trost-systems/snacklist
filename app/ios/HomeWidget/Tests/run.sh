#!/bin/sh
# Test payload compatibility without an iOS simulator or an Xcode build.
set -eu
here=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
tmp=$(mktemp -d "${TMPDIR:-/tmp}/snacklist-widget-tests.XXXXXXXX")
trap 'rm -rf "$tmp"' EXIT HUP INT TERM
xcrun swiftc -module-cache-path "$tmp/cache" "$here/../ListSnapshot.swift" \
  "$here/ListSnapshotTests.swift" -o "$tmp/tests"
"$tmp/tests"
