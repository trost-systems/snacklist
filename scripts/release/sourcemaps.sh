#!/usr/bin/env bash
# Inject chunk IDs before the staging tests. Upload already tagged maps
# on Vercel. Never run npm lifecycle scripts with a personal credential.
set -euo pipefail
[[ $# == 2 && -d $2 ]] || exit 2
mode=$1
target=$(cd "$2" && pwd)
root=$(cd "$(dirname "$0")/../.." && pwd)
case $(uname -sm) in
  'Linux x86_64') platform=x86_64-unknown-linux-gnu; digest=6d753ad8eafef0c2a4cf3d64d59dca7ad8236688a812f58c4496cc482016d6b3 ;;
  'Linux aarch64') platform=aarch64-unknown-linux-gnu; digest=13a986a164b3ec8f093ef7f2a9cd1360ba2f9748deab1e8e4a471fbec85bb46c ;;
  'Darwin arm64') platform=aarch64-apple-darwin; digest=2254c197b7c8f1dd793a05208b4eb1c6d58a3fa95864649adfe3f5f3833e9257 ;;
  *) echo "Unsupported build host" >&2; exit 2 ;;
esac
scratch=$(mktemp -d)
trap 'rm -rf "$scratch"' EXIT
cd "$scratch"
archive="posthog-cli-$platform.tar.gz"
FG_DOWNLOAD_RETRIES=2 "$root/scripts/ci/download.sh" \
  "https://github.com/PostHog/posthog/releases/download/posthog-cli/v0.19.0/$archive" "$archive"
if command -v sha256sum >/dev/null; then
  echo "$digest  $archive" | sha256sum --check
else
  echo "$digest  $archive" | shasum -a 256 -c
fi
tar -xzf "$archive" --strip-components=1 "posthog-cli-$platform/posthog-cli"
case $mode in
  inject)
    # This pinned CLI parses credentials even in offline symbol-set mode.
    # A dummy value, a closed loopback port and an empty HOME keep this
    # step independent of any account or production credential.
    env -i HOME="$scratch" PATH=/usr/bin:/bin POSTHOG_CLI_API_KEY=phx_offline POSTHOG_CLI_PROJECT_ID=0 \
      ./posthog-cli --host http://127.0.0.1:1 sourcemap inject --release-mode symbol-set --directory "$target"
    ;;
  upload|process)
    # No --delete-after. That option also modifies the application code.
    POSTHOG_CLI_API_KEY="$POSTHOG_PERSONAL_API_KEY" POSTHOG_CLI_PROJECT_ID="$POSTHOG_PROJECT_ID" \
      ./posthog-cli --host https://eu.posthog.com sourcemap "$mode" --directory "$target" \
      --release-mode symbol-set --release-name snacklist-web --release-version "${VERCEL_GIT_COMMIT_SHA:-local}"
    ;;
  *) exit 2 ;;
esac
