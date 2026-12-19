#!/usr/bin/env bash
# Vercel's install and build steps (vercel.json runs `scripts/vercel.sh install|build`).
# Vercel restores node_modules/ between builds, so the Flutter SDK and the pub cache live there.
#
#   scripts/vercel.sh install
#   SUPABASE_URL=https://<ref>.supabase.co SUPABASE_PUBLISHABLE_KEY=sb_publishable_... scripts/vercel.sh build
# Optional (job 19, docs/ANALYTICS.md): POSTHOG_PROJECT_API_KEY and POSTHOG_HOST turn analytics on;
# with POSTHOG_PERSONAL_API_KEY and POSTHOG_PROJECT_ID the source map goes to PostHog too.
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.."

FLUTTER_ROOT="$PWD/node_modules/.flutter"
export PUB_CACHE="$PWD/node_modules/.pub-cache"
if [[ ${VERCEL_ENV:-} != production ]]; then export PATH="$FLUTTER_ROOT/bin:$PATH"; fi
export CI=true

fail() { echo "vercel.sh: $*" >&2; exit 1; }
trap 'echo "vercel.sh: failed (exit $?) at line $LINENO: $BASH_COMMAND" >&2' ERR

# Only release commits have a production manifest. A privileged Vercel job
# must never rebuild an unapproved branch or restore its Flutter cache.
production_archive() { [[ ${VERCEL_ENV:-} == production && ${VERCEL_GIT_COMMIT_REF:-} == release ]]; }

install() {
  if [[ ${VERCEL_ENV:-} == production ]] && ! production_archive; then fail "production requires the release branch"; fi
  if production_archive; then
    command -v unzip >/dev/null || dnf install -y -q unzip
    command -v tar >/dev/null || dnf install -y -q tar
    command -v find >/dev/null || dnf install -y -q findutils
    return
  fi
  local missing=() tool version
  for tool in git curl unzip xz which tar find jq; do
    command -v "$tool" >/dev/null || missing+=("${tool/#find/findutils}")
  done
  if ((${#missing[@]})); then dnf install -y -q "${missing[@]}"; fi
  version="$(scripts/flutter-version.sh)"
  # shellcheck source=/dev/null
  echo "vercel.sh: Flutter $version, uid $(id -u), $(. /etc/os-release && echo "$PRETTY_NAME")"
  # The restored cache belongs to another uid; Flutter reads its version from git.
  git config --global --add safe.directory '*'

  if [[ "$(git -C "$FLUTTER_ROOT" describe --tags --exact-match 2>/dev/null)" != "$version" ]]; then
    rm -rf "$FLUTTER_ROOT"
    git clone --quiet --depth 1 --branch "$version" https://github.com/flutter/flutter.git "$FLUTTER_ROOT"
  fi
  flutter --disable-analytics >/dev/null
  flutter precache --web --no-android --no-ios --no-linux --no-macos --no-windows --no-fuchsia
  flutter --version
  (cd app && flutter pub get --enforce-lockfile)
}

build() {
  if production_archive; then
    node scripts/release/web.mjs install
    return
  fi
  [[ -n ${SUPABASE_URL:-} ]] || fail "set SUPABASE_URL (https://<ref>.supabase.co) in the Vercel project"
  [[ $SUPABASE_URL == https://*.supabase.co ]] || fail "SUPABASE_URL must be https://<ref>.supabase.co"
  [[ ${SUPABASE_PUBLISHABLE_KEY:-} == sb_publishable_* ]] \
    || fail "set SUPABASE_PUBLISHABLE_KEY to the project's publishable key (sb_publishable_...); never a secret key"
  # Analytics (job 19, docs/ANALYTICS.md): on only when the Vercel project sets the PostHog
  # project key and host; the app accepts only https://eu.i.posthog.com.
  local analytics=()
  local name
  for name in POSTHOG_PROJECT_API_KEY POSTHOG_HOST ANALYTICS_INTERNAL_HOUSEHOLDS; do
    if [[ -n ${!name:-} ]]; then analytics+=("--dart-define=$name=${!name}"); fi
  done
  # Preview deployments (main on preview.app.snacklist.app) are ours: every event internal.
  if [[ ${VERCEL_ENV:-} != production ]]; then analytics+=(--dart-define=ANALYTICS_INTERNAL_BUILD=true); fi
  echo "vercel.sh: analytics $([[ -n ${POSTHOG_PROJECT_API_KEY:-} ]] && echo on || echo off)"
  # Readable web stack traces need the source map in PostHog: only with a personal key (error
  # tracking write, Einkauf only) and the project id in the Vercel project.
  local maps=()
  if [[ -n ${POSTHOG_PROJECT_API_KEY:-} && -n ${POSTHOG_PERSONAL_API_KEY:-} && -n ${POSTHOG_PROJECT_ID:-} ]]; then
    maps=(--source-maps)
  fi
  cd app
  flutter build web --release --no-web-resources-cdn --wasm --base-href / \
    --dart-define=SUPABASE_URL="$SUPABASE_URL" \
    --dart-define=SUPABASE_PUBLISHABLE_KEY="$SUPABASE_PUBLISHABLE_KEY" \
    --dart-define-from-file=config/auth.json ${analytics[@]+"${analytics[@]}"} \
    ${maps[@]+"${maps[@]}"}
  ../scripts/join-config.sh build/web
  if ((${#maps[@]})); then publish_maps; fi
}

publish_maps() {
  if [[ -n ${POSTHOG_PERSONAL_API_KEY:-} && -n ${POSTHOG_PROJECT_ID:-} ]]; then
    # Local non-production builds still need both injection and upload.
    if ! ../scripts/release/sourcemaps.sh process build/web; then
      echo "vercel.sh: source map upload to PostHog failed; web stack traces stay minified" >&2
    fi
  fi
  find build/web -type f -name '*.map' -delete
}

case "${1:-}" in
  install | build) "$1" ;;
  *) fail "usage: scripts/vercel.sh install|build" ;;
esac
