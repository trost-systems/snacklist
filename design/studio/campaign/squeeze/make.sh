#!/usr/bin/env bash
# Regenerate the story and verify its closing frames against Dewdrop.
set -euo pipefail
cd "$(dirname "$0")/../../../.."
studio=design/studio
study="$studio/campaign/squeeze"
recording="$PWD/$studio/out/squeeze/frames"
export PATH="$PWD/.fvm/flutter_sdk/bin:$PATH"
mkdir -p "$recording"
(
  cd app
  SCREENSHOT_DIR="$recording" MARKET_FILM=squeeze \
    flutter test --no-pub --update-goldens --reporter expanded test/list/market_history_test.dart
)
node "$studio/type/build.mjs"
node "$studio/lettering/build.mjs"
node "$studio/lettering/film.cjs" --export --all
node "$study/build.mjs" "$recording"
node "$study/check.cjs"
node "$study/export.cjs" --all-frames
node "$study/deliver.mjs"
