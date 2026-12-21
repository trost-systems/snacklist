#!/usr/bin/env bash
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd)
cd "$here/../../../../app"
export FRAMES="$here/../../out/strike/work"
mkdir -p "$FRAMES"
sdk="$(cd "$(dirname "$(command -v flutter)")"/.. && pwd)"
font="$sdk/engine/src/flutter/txt/third_party/fonts/NotoColorEmoji.ttf"
if [[ -f '/System/Library/Fonts/Apple Color Emoji.ttc' ]]; then
  font='/System/Library/Fonts/Apple Color Emoji.ttc'
fi
export EMOJI_FONT="${EMOJI_FONT:-$font}"
stage="test/design/strike_${RANDOM}_test.dart"
test ! -e "$stage"
trap 'rm -f -- "$stage"' EXIT
cp "$here/record.dart" "$stage"
flutter test --no-pub --reporter expanded "$stage"
