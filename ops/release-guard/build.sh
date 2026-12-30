#!/usr/bin/env bash
# Vercel runs npm ci in the install step. Only public/ and the API functions ship.
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")"

sha="${VERCEL_GIT_COMMIT_SHA:-}"
if [[ ${VERCEL:-} == 1 ]]; then
  [[ ${VERCEL_ENV:-} == production && ${VERCEL_GIT_COMMIT_REF:-} == main && -n $sha ]] || {
    echo "Release Guard requires a production Git build from main." >&2
    exit 1
  }
fi
if [[ -n $sha && ! $sha =~ ^[0-9a-f]{40}$ ]]; then
  echo "Expected a full Git commit SHA." >&2
  exit 1
fi

# Start with clean sources. In particular, never follow a link when copying
# shared files or writing the gallery and revision into the static output.
inputs=(
  api lib public test package{,-lock}.json vercel.json
  ../../app/fastlane/{listing_package.rb,metadata} ../../marketing/store-listings
  ../../design/brand/market/lettering/symbol/avatar-512.png
  ../../site/public/{fonts,tokens.css} ../../app/web/icons
)
# Older revisions lack this helper. Still check a dangling symlink.
rehearsal=../../scripts/release/lead-rehearsal.mjs
if [[ -e $rehearsal || -L $rehearsal ]]; then
  inputs+=("$rehearsal")
fi
unexpected=$(find "${inputs[@]}" ! -type d ! -type f -print -quit)
if [[ -n $unexpected || -e public/assets || -e public/guard-revision.json ]]; then
  echo "Unexpected link or prebuilt Guard files in source." >&2
  exit 1
fi
if [[ -e ../../.git ]]; then
  untracked=$(git ls-files --others -- "${inputs[@]}")
  [[ -z $untracked ]] || { echo "Untracked Guard build input." >&2; exit 1; }
fi

npm audit --omit=dev --audit-level=high
# The tests supply their own credentials and must never inherit production ones.
env -i PATH="$PATH" HOME="$HOME" npm test

command -v ruby >/dev/null || dnf install -y -q ruby
if ! command -v ffmpeg >/dev/null; then
  # Amazon Linux 2023 has no ffmpeg RPM. Verify the pinned ffmpeg-static
  # release before unpacking it outside the deployment.
  case "$(uname -sm)" in
    "Linux x86_64") arch=x64; sha256=bfe8a8fc511530457b528c48d77b5737527b504a3797a9bc4866aeca69c2dffa ;;
    "Linux aarch64") arch=arm64; sha256=754a678672298bc68156adff58aa7385a592c2b30b1d0ae8750c45c915c4bac0 ;;
    *) echo "Install ffmpeg to build the Guard gallery on this platform." >&2; exit 1 ;;
  esac
  bin="$(mktemp -d)"
  trap 'rm -rf "$bin"' EXIT
  curl -fsSL "https://github.com/eugeneware/ffmpeg-static/releases/download/b6.1.1/ffmpeg-linux-$arch.gz" -o "$bin/ffmpeg.gz"
  echo "$sha256  $bin/ffmpeg.gz" | sha256sum -c -
  gzip -dc "$bin/ffmpeg.gz" > "$bin/ffmpeg"
  chmod +x "$bin/ffmpeg"
  export PATH="$bin:$PATH"
fi

ruby ../../app/fastlane/listing_package.rb gallery
cp ../../site/public/fonts/{*.woff2,OFL-*.txt} ../../app/web/icons/{apple-touch-icon,Icon-192,Icon-512}.png \
  ../../site/public/tokens.css public/assets/
if [[ -n $sha ]]; then
  printf '{"sha":"%s"}\n' "$sha" > public/guard-revision.json
fi

# Check the deployment inputs, including generated files, before Vercel serves them.
node --input-type=module <<'JS'
import { lstatSync, readdirSync } from 'node:fs';
const allowed = [
  /^api\/[a-z0-9-]+\.js$/,
  /^lib\/(?:[a-z0-9-]+\.mjs|store-listing\.json)$/,
  /^public\/(?:[a-z0-9-]+\.(?:html|css|js|webmanifest)|guard-revision\.json)$/,
  /^public\/assets\/[A-Za-z0-9-]+\.(?:woff2|txt|css|png)$/,
  /^public\/assets\/store\/[a-f0-9]{64}\/(?:index\.json|(?:Apple|Play)\/(?:de-DE|en-US)\/[A-Za-z0-9.-]+\/[a-z0-9-]+\.ON-HOLD\.(?:png|mp4(?:\.png)?))$/,
];
for (const dir of ['api', 'lib', 'public']) {
  for (const name of readdirSync(dir, { recursive: true })) {
    const path = dir + '/' + name;
    const stat = lstatSync(path);
    if (!stat.isDirectory() && (!stat.isFile() || !allowed.some(re => re.test(path)))) {
      throw new Error('Unlisted Guard file: ' + path);
    }
  }
}
JS
