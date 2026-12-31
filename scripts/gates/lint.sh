#!/usr/bin/env bash
# Workflows (actionlint), shell scripts (shellcheck), the e2e TypeScript (tsc), the TypeScript lint
# pack (tool/lint/ts), the gate wiring, the CI change filter, landing, push checks, append-log merge driver, e2e gate, verify.sh, Flutter SDK, Vercel ignore step, CI download, stack logs and release scripts' tests, the
# e2e request deadline's test (e2e/deadline.test.mjs), the e2e budget (e2e/budget.mjs), the structural lints in scripts/lint.sh, and
# the generated files against their source: the design tokens (design/tokens/build.mjs) and the
# app icon and splash screens (design/app-icon/build.mjs), the widgets' default palette
# (design/widget/build.mjs) and the item icon table with its samples (tool/item_icons/build.mjs, its
# test build.test.mjs).
set -euo pipefail
source "$(dirname "$0")/../lib.sh"
cd "$REPO_ROOT"
actionlint
if [[ ${1:-} == --push-guards ]]; then
  scripts/check-gates.sh
  deno run --frozen --allow-read --config scripts/deno.json scripts/workflow-hardening.ts
  exit 0
fi
mapfile -t shell_files < <(shell_scripts)
shellcheck "${shell_files[@]}" scripts/ci/mac/*.sh
(cd e2e && { [[ -d node_modules ]] || npm ci; } && npx tsc --noEmit -p .)
# emails/ is a tsc project of the TypeScript pack below; its tsc needs the package installed.
(cd emails && { [[ -d node_modules ]] || npm ci --no-audit --no-fund; })
# The TypeScript pack (tool/lint/ts/pack.ts, job 101): its own fmt and lint, then every `error` rule.
(cd tool/lint/ts && deno fmt --check && deno lint)
deno run --allow-all tool/lint/ts/strict.ts
scripts/check-gates.sh
python3 -B .cursor/skills/verify-snacklist/helpers/test_verify_coverage.py
scripts/ci-changes-test.sh
scripts/ios/build-for-testing-test.sh
node --test scripts/ci/impact.test.mjs scripts/ci/retry-native.test.mjs scripts/ci/queue-reuse.test.mjs
node --test scripts/ci/mac/*.test.mjs
python3 -B scripts/ci/mac/helper_test.py
scripts/ci-main-reuse-test.sh
scripts/landing-test.sh
scripts/stack-pr-test.sh
scripts/hold-flip-draft-test.sh
scripts/push-checks-test.sh
scripts/merge-append-log-test.sh
scripts/e2e-gate-test.sh
scripts/verify-test.sh
scripts/supabase-start-test.sh
scripts/flutter-sdk-test.sh
scripts/vercel-ignore-test.sh
scripts/ci/download-test.sh
scripts/ci/stack-logs-test.sh
scripts/iap/price-alert-test.sh
# The Legal classifier loads the site’s pinned YAML parser for workflow edits.
(cd site && npm ci --ignore-scripts --no-audit --no-fund)
scripts/release/test.sh
(cd ops/release-guard && npm ci --ignore-scripts --no-audit --no-fund && npm test)
# Node 22 before 22.18 strips the types of e2e/tests/deadline.ts only with the flag; later
# versions take the flag too.
node --experimental-strip-types --test e2e/deadline.test.mjs e2e/list-performance.test.mjs
node --test e2e/shards.test.mjs
node --test e2e/budget.test.mjs
# Job 309: the e2e suite's size against e2e/budget.json (docs/CI.md, The e2e budget).
node e2e/budget.mjs
scripts/lint.sh
node design/tokens/build.mjs --check
# The app and Widgetbook share Market colours and type with the web kit.
node design/studio/type/build.mjs --check
python3 design/brand/market/check.py
node design/app-icon/build.mjs --check
node design/widget/build.mjs --check
# Market product names, drawings, generated Flutter assets and film receipts.
node design/studio/products/build.mjs --check
node --test design/studio/products/products.test.mjs
node --test tool/item_icons/build.test.mjs
# CI checks out depth 1 without origin/main; the REVISION rule compares the table with main's.
git rev-parse --verify --quiet 'origin/main^{commit}' >/dev/null ||
  git fetch --quiet --no-tags --depth=1 origin +refs/heads/main:refs/remotes/origin/main
node tool/item_icons/build.mjs --check
