#!/usr/bin/env bash
# Build the public web candidate once, alongside the mobile pair.
set -euo pipefail
cd "$(dirname "$0")/../../app"
[[ $RELEASE_VERSION =~ ^[0-9]+\.[0-9]+\.[0-9]+$ && $BUILD_NUMBER =~ ^[1-9][0-9]*$ ]]
[[ $CANDIDATE_SHA =~ ^[0-9a-f]{40}$ && $CANDIDATE_SHA == "$(git rev-parse HEAD)" ]]
flutter pub get --enforce-lockfile
# Both Flutter and web/join/config.js use the production URL and publishable
# key as defaults. The key is public. Never put a server key in this process.
defines=()
for name in POSTHOG_PROJECT_API_KEY POSTHOG_HOST ANALYTICS_INTERNAL_HOUSEHOLDS; do
  if [[ -n ${!name:-} ]]; then defines+=("--dart-define=$name=${!name}"); fi
done
flutter build web --release --no-web-resources-cdn --wasm --source-maps --base-href / \
  --build-name="$RELEASE_VERSION" --build-number="$BUILD_NUMBER" \
  --dart-define-from-file=config/auth.json "${defines[@]}"
out=build/web
../scripts/release/sourcemaps.sh inject "$out"
node ../scripts/release/web.mjs seal "$out" "$CANDIDATE_SHA" "$RELEASE_VERSION" "$BUILD_NUMBER"
echo "startup=$(node -p "require('./$out/release.json').startup")" >> "$GITHUB_OUTPUT"
tar -C "$out" -czf "$RUNNER_TEMP/web.tar.gz" .
echo "digest=$(shasum -a 256 "$RUNNER_TEMP/web.tar.gz" | cut -d' ' -f1)" >> "$GITHUB_OUTPUT"
