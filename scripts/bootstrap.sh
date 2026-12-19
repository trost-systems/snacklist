#!/usr/bin/env bash
# Installs the dev toolchain on a Debian/Ubuntu box. Idempotent: re-running skips what is present.
# Usage: scripts/bootstrap.sh [--android]
set -euo pipefail

REPO_ROOT="$(cd "$(dirname "$0")/.." && pwd)"
TOOLS_BIN="$HOME/.local/bin"
FLUTTER_DIR="${FLUTTER_DIR:-$HOME/flutter}"
ANDROID_SDK="${ANDROID_HOME:-$HOME/android-sdk}"
WITH_ANDROID=0
[[ "${1:-}" == "--android" ]] && WITH_ANDROID=1

mkdir -p "$TOOLS_BIN"
arch_go() { case "$(uname -m)" in x86_64) echo amd64 ;; aarch64|arm64) echo arm64 ;; *) uname -m ;; esac; }
latest_tag() { curl -fsSI "https://github.com/$1/releases/latest" | sed -n 's#^location: .*/tag/\(.*\)\r#\1#Ip'; }
log() { if [[ -t 1 ]]; then printf '\033[1;34m[bootstrap]\033[0m %s\n' "$*"; else printf '[bootstrap] %s\n' "$*"; fi; }

log "apt packages"
sudo apt-get update -qq || log "apt-get update failed (mirror?); continuing with cached package lists"
sudo apt-get install -y -qq curl git unzip xz-utils zip jq ca-certificates docker.io \
  shellcheck ruby ruby-dev build-essential ffmpeg >/dev/null  # ffmpeg: fg sync composite video (job 18)

log "pg_dump 17 and age (the db gate's backup restore drill)"
"$REPO_ROOT/scripts/backup/install-tools.sh" >/dev/null

log "docker"
# Containers (no systemd) need dockerd started directly; /var/run may be a 0700 dir rather than a symlink to /run.
if ! sudo docker info >/dev/null 2>&1; then
  sudo systemctl enable --now docker >/dev/null 2>&1 || sudo service docker start >/dev/null 2>&1 || true
  for _ in $(seq 30); do sudo docker info >/dev/null 2>&1 && break; sleep 1; done
fi
id -nG "$USER" | grep -qw docker || sudo usermod -aG docker "$USER"
[[ -L /var/run ]] || sudo chmod 755 /var/run
# The group change needs a new login; open the socket so this session and agents can use it now.
sudo chmod 666 /var/run/docker.sock
docker info >/dev/null

# Stale iptables-legacy rules from an earlier Docker on this image set FORWARD to DROP and
# silently block traffic between containers on user-defined bridges (Supabase's network).
if command -v iptables-legacy >/dev/null && sudo iptables-legacy -L DOCKER-USER -n >/dev/null 2>&1; then
  for dir in -i -o; do
    sudo iptables-legacy -C DOCKER-USER "$dir" br-+ -j ACCEPT 2>/dev/null \
      || sudo iptables-legacy -I DOCKER-USER "$dir" br-+ -j ACCEPT
  done
fi

log "supabase cli"
if ! command -v supabase >/dev/null; then
  tag="$(latest_tag supabase/cli)"
  tmp="$(mktemp -d)"
  curl -fsSL -o "$tmp/supabase.deb" "https://github.com/supabase/cli/releases/download/${tag}/supabase_${tag#v}_linux_$(arch_go).deb"
  sudo dpkg -i "$tmp/supabase.deb" >/dev/null
  rm -rf "$tmp"
fi
supabase --version

log "gitleaks"
if ! command -v gitleaks >/dev/null; then
  tag="$(latest_tag gitleaks/gitleaks)"
  arch="$(uname -m)"; [[ "$arch" == "aarch64" ]] && arch=arm64; [[ "$arch" == "x86_64" ]] && arch=x64
  curl -fsSL "https://github.com/gitleaks/gitleaks/releases/download/${tag}/gitleaks_${tag#v}_linux_${arch}.tar.gz" | tar -xz -C "$TOOLS_BIN" gitleaks
fi
"$TOOLS_BIN/gitleaks" version 2>/dev/null || gitleaks version

log "ast-grep and squawk (scripts/lint.sh), at the versions ci.yml pins"
pinned() { sed -n "s/^  $1_VERSION: //p" "$REPO_ROOT/.github/workflows/ci.yml"; }
version="$(pinned AST_GREP)"
if [[ "$(ast-grep --version 2>/dev/null)" != "ast-grep $version" ]]; then
  tmp="$(mktemp -d)"
  curl -fsSL -o "$tmp/ast-grep.zip" "https://github.com/ast-grep/ast-grep/releases/download/${version}/app-$(uname -m)-unknown-linux-gnu.zip"
  unzip -o -q "$tmp/ast-grep.zip" ast-grep -d "$TOOLS_BIN"
  rm -rf "$tmp"
fi
version="$(pinned SQUAWK)"
if [[ "$(squawk --version 2>/dev/null)" != "squawk $version" ]]; then
  arch="$(uname -m)"; [[ "$arch" == "aarch64" ]] && arch=arm64; [[ "$arch" == "x86_64" ]] && arch=x64
  curl -fsSL -o "$TOOLS_BIN/squawk" "https://github.com/sbdchd/squawk/releases/download/v${version}/squawk-linux-${arch}"
  chmod +x "$TOOLS_BIN/squawk"
fi
"$TOOLS_BIN/ast-grep" --version; "$TOOLS_BIN/squawk" --version

log "actionlint (lint gate)"
if ! command -v actionlint >/dev/null; then
  version="$(sed -n 's/^  ACTIONLINT_VERSION: //p' "$REPO_ROOT/.github/workflows/ci.yml")"
  curl -fsSL "https://github.com/rhysd/actionlint/releases/download/v${version}/actionlint_${version}_linux_$(arch_go).tar.gz" | tar -xz -C "$TOOLS_BIN" actionlint
fi
actionlint -version | head -1

log "bundler (fastlane gate)"
bundler_version="$(tail -n 1 "$REPO_ROOT/app/Gemfile.lock" | tr -d ' ')"
gem list -i bundler -v "$bundler_version" >/dev/null || gem install --user-install --no-document "bundler:$bundler_version" >/dev/null
# Gems go to the user's cache, not the system Ruby; CI's setup-ruby sets its own path per checkout.
"$(ruby -e 'print Gem.user_dir')/bin/bundle" config set --global path "$HOME/.cache/fg-bundle" >/dev/null

log "deno"
# Pinned in .dvmrc, like CI's lint job: tool/lint/ts/pack.ts lists every lint rule of that Deno.
# Only this user's ~/.deno/bin/deno is installed or replaced, never a Homebrew or distro deno; the
# PATH line printed at the end puts ~/.deno/bin first. On a host whose agents share ~/.deno (hz), a .dvmrc bump
# moves every lane's Deno on the next bootstrap run.
deno_version="$(tr -d '[:space:]' < "$REPO_ROOT/.dvmrc")"
deno_bin="$HOME/.deno/bin/deno"
if [[ ! -x "$deno_bin" || "$("$deno_bin" --version | awk 'NR==1 {print $2}')" != "$deno_version" ]]; then
  curl -fsSL https://deno.land/install.sh | DENO_INSTALL="$HOME/.deno" sh -s -- -y --no-modify-path "v$deno_version" >/dev/null
fi
on_path="$(command -v deno || true)"
if [[ -n "$on_path" && "$on_path" != "$deno_bin" ]]; then
  echo "bootstrap: PATH finds deno at $on_path; the repo's gates need $deno_bin ($deno_version), which the PATH line below puts first" >&2
fi
"$deno_bin" --version | head -1

flutter_version="$("$REPO_ROOT/scripts/flutter-version.sh")"
log "flutter $flutter_version (stable)"
if [[ ! -x "$FLUTTER_DIR/bin/flutter" ]]; then
  archive="$(curl -fsSL https://storage.googleapis.com/flutter_infra_release/releases/releases_linux.json \
    | jq -er --arg v "$flutter_version" 'first(.releases[] | select(.version == $v and .channel == "stable")) | .archive')"
  curl -fsSL "https://storage.googleapis.com/flutter_infra_release/releases/$archive" | tar -xJ -C "$(dirname "$FLUTTER_DIR")"
fi
git config --global --add safe.directory "$FLUTTER_DIR" 2>/dev/null || true
"$FLUTTER_DIR/bin/flutter" config --no-analytics --enable-web >/dev/null
"$FLUTTER_DIR/bin/flutter" --version | head -1

if [[ $WITH_ANDROID == 1 ]]; then
  log "android sdk (cmdline tools + platform + build tools)"
  sudo apt-get install -y -qq openjdk-21-jdk-headless >/dev/null
  if [[ ! -x "$ANDROID_SDK/cmdline-tools/latest/bin/sdkmanager" ]]; then
    tmp="$(mktemp -d)"
    curl -fsSL -o "$tmp/clt.zip" https://dl.google.com/android/repository/commandlinetools-linux-13114758_latest.zip
    mkdir -p "$ANDROID_SDK/cmdline-tools"
    unzip -q "$tmp/clt.zip" -d "$tmp" && mv "$tmp/cmdline-tools" "$ANDROID_SDK/cmdline-tools/latest"
    rm -rf "$tmp"
  fi
  yes | "$ANDROID_SDK/cmdline-tools/latest/bin/sdkmanager" --licenses >/dev/null || true
  "$ANDROID_SDK/cmdline-tools/latest/bin/sdkmanager" "platform-tools" "platforms;android-36" "build-tools;36.0.0" >/dev/null
  "$FLUTTER_DIR/bin/flutter" config --android-sdk "$ANDROID_SDK" >/dev/null
fi

log "playwright (e2e/)"
(cd "$REPO_ROOT/e2e" && npm ci --silent && npx playwright install --with-deps chromium webkit firefox >/dev/null)

log "git hooks"
git -C "$REPO_ROOT" config core.hooksPath .githooks

cat <<EOF

Done. Add to your shell profile if missing:
  export PATH="$FLUTTER_DIR/bin:\$HOME/.deno/bin:$TOOLS_BIN:\$PATH"
EOF
