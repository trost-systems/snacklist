#!/usr/bin/env bash
# Local review only. No account, external media service or production build.
set -euo pipefail
if [[ $# -gt 1 || ( $# -eq 1 && "${1:-}" != --versioned ) ]]; then
  echo "Usage: bash design/studio/review/make.sh [--versioned]" >&2
  exit 2
fi
cd "$(dirname "$0")/../../.."
studio=design/studio
out="$PWD/$studio/out"
export PATH="$PWD/.fvm/flutter_sdk/bin:$PATH"
export TYPE_OUT="$out/type-frames"
export SELECTION_OUT="$out/selection-frames"
mkdir -p "$TYPE_OUT" "$SELECTION_OUT"

node "$studio/type/build.mjs"
(
  cd app/widgetbook
  flutter analyze --no-pub
  flutter test --no-pub --reporter expanded test/selection_test.dart test/type_study_test.dart
)
node "$studio/lettering/build.mjs"
node "$studio/lettering/check.cjs" --frames
node "$studio/lettering/film.cjs" --export --all
node "$studio/colour/build.mjs"
node "$studio/colour/check.cjs" --engines --frames
node "$studio/selection/build.cjs"
node "$studio/selection/check.cjs" --all
node "$studio/type/check.cjs" --all
build_campaign() {
  node "$studio/campaign/build.mjs" "$@"
  node "$studio/campaign/check.cjs" --export "$@"
  node "$studio/campaign/check.cjs" --webkit "$@"
  node "$studio/campaign/check.cjs" --firefox "$@"
}
build_campaign
build_campaign --sprig
node "$studio/campaign/film/build.mjs"
node "$studio/campaign/film/check.cjs" --all --frames
node "$studio/campaign/film/export.cjs"
node "$studio/review/build.mjs"
node "$studio/review/library.mjs"
node "$studio/review/check.cjs" --all --frames
node "$studio/review/library-check.cjs" --all --frames
node "$studio/review/package.mjs" "$@"
