#!/usr/bin/env bash
# Package the checkout's committed Guard sources and public gallery in isolation.
# Never copy a workstation's .env, Vercel link, keys or dependency directories.
set -euo pipefail
cd "$(dirname "$0")/../.."
[[ $# == 1 && $1 == /* && ! -e $1 && ! -L $1 ]] || { echo 'Choose a new absolute output path.' >&2; exit 2; }
sha=$(git rev-parse --verify HEAD)
[[ $sha =~ ^[0-9a-f]{40}$ && $sha == "${GITHUB_SHA:-$sha}" ]]
stage=$(mktemp -d)
trap 'rm -rf "$stage"' EXIT
base=ops/release-guard
git archive --format=tar "$sha" -- "$base"/{api,lib,public,package.json,package-lock.json,vercel.json} \
  app/fastlane/{listing_package.rb,metadata} marketing/store-listings \
  design/brand/market/lettering/symbol/avatar-512.png \
  site/public/fonts site/public/tokens.css app/web/icons/{apple-touch-icon,Icon-192,Icon-512}.png |
  tar -xf - -C "$stage"
cd "$stage"
if [[ -n $(find . ! -type d ! -type f -print -quit) || -e $base/public/assets || -e $base/public/guard-revision.json ]]; then
  echo 'Unexpected link or prebuilt Guard files in source.' >&2
  exit 1
fi
ruby app/fastlane/listing_package.rb gallery
cp site/public/fonts/{*.woff2,OFL-*.txt} app/web/icons/{apple-touch-icon,Icon-192,Icon-512}.png \
  site/public/tokens.css "$base/public/assets/"
cd "$base"
printf '{"sha":"%s"}\n' "$sha" > public/guard-revision.json
# A positive inventory for the public artifact. Never upload an unchecked directory.
node --input-type=module <<'JS'
import { lstatSync, readdirSync } from 'node:fs';
const allowed = [
  /^(?:package(?:-lock)?|vercel)\.json$/,
  /^api\/[a-z0-9-]+\.js$/,
  /^lib\/(?:[a-z0-9-]+\.mjs|store-listing\.json)$/,
  /^public\/[a-z0-9-]+\.(?:html|css|js|webmanifest|json)$/,
  /^public\/assets\/[A-Za-z0-9-]+\.(?:woff2|txt|css|png)$/,
  /^public\/assets\/store\/[a-f0-9]{64}\/(?:index\.json|(?:Apple|Play)\/(?:de-DE|en-US)\/[A-Za-z0-9.-]+\/[a-z0-9-]+\.ON-HOLD\.(?:png|mp4(?:\.png)?))$/,
];
for (const path of readdirSync('.', { recursive: true })) {
  const stat = lstatSync(path);
  if (!stat.isDirectory() && (!stat.isFile() || !allowed.some(re => re.test(path)))) {
    throw new Error('Unlisted Guard package input: ' + path);
  }
}
JS
COPYFILE_DISABLE=1 tar -cf "$1" api lib public package.json package-lock.json vercel.json
