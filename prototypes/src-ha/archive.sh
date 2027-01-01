#!/bin/sh
# Rebuild the six hosted rounds from PR 939. Run from prototypes/src-ha
# after git fetch origin refs/pull/939/head and npm ci.
set -eu
rev=441a9cc4012a445418d977fd64d23b800892bf97
dir=$(mktemp -d ./archive.XXXXXX)
trap 'rm -rf "$dir"' EXIT
git -C ../.. archive "$rev:docs/design/rounds" src index.html public/synced/hex | tar -x -C "$dir"
node --input-type=module - "$dir" <<'JS'
import {build} from 'vite'
await build({root:process.argv[2], esbuild:{jsx:'automatic'},build:{rollupOptions:{output:{entryFileNames:'assets/archive.js',assetFileNames:'assets/archive.[ext]'}}}})
JS
cp -R "$dir/dist/assets" "$dir/dist/synced" ../
for round in access/ak add/dm add/ae focus/fh reminders/sr onboarding/t; do
  mkdir -p "../$round"
  cp "$dir/dist/index.html" "../$round/"
done
