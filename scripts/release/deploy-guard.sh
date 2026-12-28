#!/usr/bin/env bash
# Owner workstation only. The public repo's GitHub Actions credentials cannot deploy the guard.
set -euo pipefail
cd "$(dirname "$0")/../../ops/release-guard"
[[ -z ${CI:-} && $# == 1 && $1 == --deploy ]] || { echo "Run locally with --deploy" >&2; exit 2; }
jq -e '.projectId == "prj_gHXc6MFAn3zUkXiyGJFj5Hrg4YiG" and .orgId == "team_IudIeLeFCx8U5zncDHnUOczr"' \
  .vercel/project.json >/dev/null
mkdir -p public/assets
ruby ../../app/fastlane/listing_package.rb gallery
cp ../../site/public/fonts/{*.woff2,OFL-*.txt} ../../app/web/icons/{apple-touch-icon,Icon-192,Icon-512}.png \
  ../../site/public/tokens.css public/assets/
npm ci --ignore-scripts --no-audit --no-fund
npm audit --omit=dev --audit-level=high
npm test
node test/ui.mjs
vercel deploy --prod --yes --scope peter-trost
curl --fail --silent --show-error https://snacklist-release-guard.vercel.app/api/health | jq -e '.ready == true'
