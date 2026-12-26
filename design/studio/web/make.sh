#!/usr/bin/env bash
# Standalone design studies. No development server or product session.
set -euo pipefail
cd "$(dirname "$0")/../../.."
studio=design/studio
node "$studio/type/build.mjs"
for name in pantry photo landing; do
  node "$studio/web/$name/build.mjs"
  node "$studio/web/$name/check.cjs"
done
node "$studio/web/pantry/export.cjs"
node "$studio/web/landing/deliver.mjs"
node "$studio/web/landing/controls-check.cjs"
