#!/usr/bin/env bash
# Build the local snapshot and static site into nexus/.vercel/output (Build Output API v3).
# Usage: publish.sh. Env: NEXUS_OPS_DIR (default ~/groceries-ops).
set -euo pipefail
case "$#:${1:-}" in
  0:) ;;
  1:--deploy)
    echo "Direct deployment is disabled. Nexus stays dormant." >&2
    exit 2
    ;;
  *) echo "usage: publish.sh" >&2; exit 64 ;;
esac
NEXUS="$(cd "$(dirname "$0")/.." && pwd)"
REPO="$(cd "$NEXUS/.." && pwd)"
OPS="${NEXUS_OPS_DIR:-$HOME/groceries-ops}"
OUT="$NEXUS/.vercel/output"
STATIC="$OUT/static"

rm -rf "$OUT"
mkdir -p "$STATIC/data" "$STATIC/fonts"
cd "$NEXUS"
deno run --allow-all pipeline/main.ts --ops "$OPS" --repo "$REPO" --out "$STATIC/data/snapshot.json"
deno bundle --quiet --platform browser --minify -o "$STATIC/app.js" web/main.ts
deno run --allow-read --allow-write scripts/theme.ts "$REPO/site/public/tokens.css" "$STATIC/theme.css"
deno run --allow-write scripts/vercel-config.ts "$OUT/config.json"
cp web/index.html web/styles.css "$STATIC/"
cp "$REPO/site/public/favicon.svg" "$STATIC/"
cp "$REPO/site/public/fonts/inter-latin-wght-normal.woff2" \
  "$REPO/site/public/fonts/bricolage-grotesque-latin-standard-normal.woff2" "$STATIC/fonts/"
echo "nexus: built $OUT"
