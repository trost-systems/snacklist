#!/usr/bin/env bash
# Scan all committed inventories. OSV Scanner currently skips Deno lockfiles.
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
scratch=$(mktemp -d)
trap 'rm -rf "$scratch"' EXIT
if [[ -n ${GITHUB_ACTIONS:-} ]]; then
  scripts/ci/download.sh https://github.com/google/osv-scanner/releases/download/v2.8.0/osv-scanner_linux_amd64 "$scratch/osv"
  echo "8ef2f8645e489d8801cfa658c6e7baca2a51e8972170a09e80bedd4ccb768494  $scratch/osv" | sha256sum --check
  chmod 700 "$scratch/osv"
  scanner="$scratch/osv"
else
  scanner=osv-scanner
fi
git ls-files -z '*deno.lock' >"$scratch/deno"
xargs -0 -P4 -I{} node scripts/release/quality.mjs deno-audit {} <"$scratch/deno"
git ls-files -z '*package-lock.json' '*/pubspec.lock' '*Gemfile.lock' '*Package.resolved' >"$scratch/locks"
mapfile -d '' -t locks <"$scratch/locks"
# Exit code 1 also covers low and moderate findings. Any other error is fatal.
"$scanner" scan source --all-packages -f json --output-file "$scratch/report.json" "${locks[@]}" || [[ $? == 1 ]]
node scripts/release/quality.mjs dependencies "$scratch/report.json" "${locks[@]}"
