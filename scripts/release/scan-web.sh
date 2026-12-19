#!/usr/bin/env bash
# GitHub readers can download artifacts, including the web source maps.
# Scan the assembled bundle with no deployment keys in this step.
set -euo pipefail
cd "$(dirname "$0")/../.."
[[ $# == 1 && -d $1 && -s $1/release.json ]] || exit 2
scratch=$(mktemp -d)
trap 'rm -rf "$scratch"' EXIT
if [[ -n ${GITHUB_ACTIONS:-} ]]; then
  scripts/ci/download.sh https://github.com/gitleaks/gitleaks/releases/download/v8.30.1/gitleaks_8.30.1_linux_x64.tar.gz "$scratch/tool.tgz"
  echo "551f6fc83ea457d62a0d98237cbad105af8d557003051f41f3e7ca7b3f2470eb  $scratch/tool.tgz" | sha256sum --check
  tar -xzf "$scratch/tool.tgz" -C "$scratch" gitleaks
  scanner="$scratch/gitleaks"
else
  scanner=gitleaks
fi
node --input-type=module - "$1" "$scratch/files" <<'NODE'
import { copyFileSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
const [source, target] = process.argv.slice(2);
for (const entry of readdirSync(source, { recursive: true, withFileTypes: true })) {
  if (entry.isDirectory()) continue;
  if (!entry.isFile()) throw new Error('Unsupported asset');
  const from = join(entry.parentPath, entry.name);
  const to = join(target, relative(source, from));
  mkdirSync(dirname(to), { recursive: true });
  if (entry.name.endsWith('.wasm')) {
    // Gitleaks skips binary files. Recover printable strings in both
    // Dart representations, including UTF-16 at either byte alignment.
    const binary = readFileSync(from);
    const strings = bytes => bytes.match(/[\x20-\x7e]{8,}/g) || [];
    const values = [strings(binary.toString('latin1')), strings(binary.toString('utf16le')),
      strings(binary.subarray(1).toString('utf16le'))];
    writeFileSync(to + '.strings.txt', values.flat().join('\n// symbol //\n'));
    continue;
  }
  if (!entry.name.endsWith('.map')) {
    copyFileSync(from, to);
    continue;
  }
  // Scan every symbol, separated from its neighbors. The generated pair
  // "Record_0_key_requestId","NextSymbol" otherwise resembles an API key.
  const map = JSON.parse(readFileSync(from, 'utf8'));
  const names = map.names || [];
  if (!Array.isArray(names) || names.some(n => typeof n !== 'string')) throw new Error('Invalid map');
  writeFileSync(to, JSON.stringify({ ...map, names: [] }) + '\n' + names.join('\n// symbol //\n'));
}
NODE
# Only the public project token belongs in a client. Keep these extra
# rules local to generated assets, separate from intentionally fake keys in tests.
cp .gitleaks.toml "$scratch/client.toml"
cat >> "$scratch/client.toml" <<'CONFIG'

[[rules]]
id = "client-posthog-personal-key"
description = "PostHog personal key in a client artifact"
regex = 'phx_[a-zA-Z0-9_-]{20,}'
keywords = ["phx_"]
CONFIG
"$scanner" dir --config "$scratch/client.toml" --ignore-gitleaks-allow --gitleaks-ignore-path "$scratch" \
  --redact=100 --no-banner "$scratch/files"
