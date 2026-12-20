#!/usr/bin/env bash
# Called under the e2e lock. Build the public household client in an empty
# scratch directory. Never switch this checkout or run a release workflow.
set -euo pipefail
source "$(dirname "$0")/../lib.sh"
cd "$REPO_ROOT"
scratch="${1:?expected a fresh scratch directory}"
[[ -d $scratch && ! -e $scratch/app && $SUPABASE_URL =~ ^http://127\.0\.0\.1:[0-9]+$ ]] ||
  { echo 'Expected a fresh directory and the local test stack.' >&2; exit 1; }
# The last public release before independent lists. Follow-up releases
# must not silently change which queue format this regression test reads.
sha=9db6e1d273e35c5b8a78bc6ae8eaa878c4a420b4
jq -e --arg sha "$sha" 'any(.releases[]; .sha==$sha and .channel=="public" and .version=="1.0.3")' \
  releases/releases.json >/dev/null
if ! git cat-file -e "$sha^{commit}" 2>/dev/null; then
  git fetch --no-tags --depth=1 origin "$sha"
fi
log "building the household client from 1.0.3 ($sha)"
git archive "$sha" app | tar -xf - -C "$scratch"
cd "$scratch/app"
flutter pub get --enforce-lockfile >/dev/null
# shellcheck disable=SC2046 # flutter_defines prints both local stack arguments.
flutter build web --release --no-web-resources-cdn --wasm $(flutter_defines) --dart-define-from-file=config/e2e.json
"$REPO_ROOT/scripts/join-config.sh" build/web
jq -e '.version=="1.0.3"' build/web/version.json >/dev/null
