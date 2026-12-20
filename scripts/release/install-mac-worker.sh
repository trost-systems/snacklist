#!/usr/bin/env bash
# Owner workstation only. The runtime has no access to the release checkout.
# Install from a reviewed copy, never directly from a PR or a CI job.
set -euo pipefail
umask 077
cd "$(dirname "$0")/../.."
[[ -z ${CI:-} && $(uname -s) == Darwin && $(id -u) != 0 && $# == 1 ]] || {
  echo "Use a signed-in Mac user and one of --prepare, --enable, --alerts, --status or --stop" >&2
  exit 2
}

root="$HOME/Library/Application Support/SnacklistRelease"
alerts="$HOME/Applications/Snacklist Releases.app"
helper="$alerts/Contents/MacOS/Alerts"
label=app.snacklist.release-worker
domain="gui/$(id -u)"
units="$HOME/Library/LaunchAgents"
unit="$units/$label.plist"
worker="$root/scripts/release/repair-worker.mjs"
handoff="$root/scripts/release/after-merge.mjs"
lib="$root/ops/release-guard/lib/repair.mjs"
node_bin=$(node -p 'process.execPath')
[[ -x $node_bin && $node_bin == /* && $("$node_bin" -p 'parseInt(process.versions.node)') -ge 24 ]]
[[ ! -L $root && ! -L $unit ]]
if [[ -f $unit ]] && [[ $(/usr/bin/plutil -extract ProgramArguments.1 raw "$unit") != "$worker" ]]; then
  echo "Another program owns the launch agent" >&2
  exit 1
fi

run_worker() {
  /usr/bin/env -i HOME="$HOME" LANG=en_US.UTF-8 PATH=/usr/bin:/bin:/usr/sbin:/sbin \
    "$node_bin" "$worker" "$1"
}

stop_worker() {
  if /bin/launchctl print "$domain/$label" >/dev/null 2>&1; then
    [[ -f $unit ]]
    /bin/launchctl bootout "$domain/$label"
  fi
}

case $1 in
  --prepare)
    mkdir -p "$root/scripts/release" "$root/ops/release-guard/lib" "$root/handoffs" "$units"
    chmod 700 "$root"
    [[ -x "$HOME/fvm/versions/$(scripts/flutter-version.sh)/bin/cache/dart-sdk/bin/dart" ]]
    /usr/bin/install -m 600 .fvmrc "$root/.fvmrc"
    /usr/bin/install -m 600 ops/release-guard/lib/repair.mjs "$lib"
    /usr/bin/install -m 600 scripts/release/after-merge.mjs "$handoff"
    /usr/bin/install -m 600 scripts/release/repair-worker.mjs "$worker"
    run_worker pair
    run_worker doctor
    ;;
  --alerts)
    # UserNotifications requires an application bundle. Sign this local
    # helper ad hoc. No distribution certificate or account is involved.
    if [[ -e $alerts ]]; then
      [[ ! -L $alerts && $(/usr/bin/plutil -extract CFBundleIdentifier raw "$alerts/Contents/Info.plist") == app.snacklist.releases ]]
    fi
    mkdir -p "$HOME/Applications"
    scratch=$(mktemp -d)
    trap 'rm -rf "$scratch"' EXIT
    contents="$scratch/Snacklist Releases.app/Contents"
    mkdir -p "$contents/MacOS" "$contents/Resources"
    /usr/bin/xcrun swiftc -parse-as-library -O -warnings-as-errors scripts/release/MacAlerts.swift -o "$contents/MacOS/Alerts"
    /usr/bin/sips -s format icns app/web/icons/Icon-512.png --out "$contents/Resources/Snacklist.icns" >/dev/null
    /usr/bin/python3 - "$contents/Info.plist" <<'PLIST'
import plistlib
import sys
with open(sys.argv[1], 'wb') as f:
    plistlib.dump({
        'CFBundleName': 'Snacklist Releases',
        'CFBundleDisplayName': 'Snacklist Releases',
        'CFBundleExecutable': 'Alerts',
        'CFBundleIdentifier': 'app.snacklist.releases',
        'CFBundleVersion': '1',
        'CFBundleShortVersionString': '1.0',
        'CFBundlePackageType': 'APPL',
        'CFBundleIconFile': 'Snacklist.icns',
        'LSUIElement': True,
    }, f)
PLIST
    /usr/bin/codesign --sign - --timestamp=none "$scratch/Snacklist Releases.app"
    if [[ -e $alerts ]]; then mv "$alerts" "$scratch/previous.app"; fi
    mv "$scratch/Snacklist Releases.app" "$alerts" || { mv "$scratch/previous.app" "$alerts"; exit 1; }
    /usr/bin/codesign --verify --strict "$alerts"
    # Launch Services registers the bundle identity for the permission
    # dialog. A direct command-line launch cannot request it initially.
    /usr/bin/open -n -W -g -j --stdout "$scratch/permission" "$alerts" --args authorize
    "$helper" status
    ;;
  --enable)
    cmp "$lib" ops/release-guard/lib/repair.mjs
    cmp "$handoff" scripts/release/after-merge.mjs
    cmp "$worker" scripts/release/repair-worker.mjs
    run_worker doctor
    run_worker ping
    stop_worker
    /usr/bin/python3 - "$unit" "$label" "$node_bin" "$worker" "$root" "$HOME" <<'PY'
import os
import plistlib
import sys
import tempfile

unit, label, node, worker, root, home = sys.argv[1:]
with tempfile.NamedTemporaryFile(dir=os.path.dirname(unit), delete=False) as f:
    plistlib.dump({
        'Label': label,
        'ProgramArguments': [node, worker, 'serve'],
        'WorkingDirectory': root,
        'RunAtLoad': True,
        'KeepAlive': True,
        'ThrottleInterval': 60,
        'ProcessType': 'Background',
        'Umask': 0o077,
        'EnvironmentVariables': {
            'HOME': home, 'PATH': '/usr/bin:/bin:/usr/sbin:/sbin', 'LANG': 'en_US.UTF-8',
        },
        'StandardOutPath': os.path.join(root, 'activity.log'),
        'StandardErrorPath': os.path.join(root, 'service.log'),
    }, f)
os.replace(f.name, unit)
PY
    /usr/bin/plutil -lint "$unit"
    /bin/launchctl bootstrap "$domain" "$unit"
    ;;
  --status)
    run_worker doctor
    run_worker ping
    if [[ -x $helper ]]; then "$helper" status; fi
    /bin/launchctl print "$domain/$label" | grep -E '^[[:space:]]+(state|runs|pid) = '
    ;;
  --stop)
    stop_worker
    if [[ -f $unit ]]; then mv "$unit" "$root/disabled.plist"; fi
    ;;
  *) exit 2 ;;
esac
