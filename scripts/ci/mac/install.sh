#!/bin/bash
# Manual operator installation only. No auto-update from the repository.
set -euo pipefail
umask 077
cd "$(dirname "$0")"
[[ -z ${CI:-} && $(uname -s) == Darwin && $(id -u) != 0 ]] || exit 1
[[ $# == 1 || ( $# == 2 && $1 == --rehearse && $2 =~ ^[123]$ ) ]] || exit 1
root="$HOME/Library/Application Support/SnacklistNativeCI"
label=app.snacklist.native-ci
domain="gui/$(id -u)"
unit="$HOME/Library/LaunchAgents/$label.plist"
worker="$root/lib/service.mjs"
node_bin=$(node -p 'process.execPath')
files=(receipt.mjs service.mjs trust.mjs ../retry-native.mjs)
slots=(1 2 3)
[[ -x $node_bin && $node_bin == /* && $("$node_bin" -p 'parseInt(process.versions.node)') -ge 24 ]] || exit 1
[[ ! -L $root && ! -L $unit && ! -L $root/lib && ! -L $root/logs && ! -L $root/home ]] || exit 1
if [[ -f $unit ]]; then
  [[ $(/usr/bin/plutil -extract ProgramArguments.1 raw "$unit") == "$worker" ]] || exit 1
fi

run() {
  /usr/bin/env -i HOME="$HOME" LANG=en_US.UTF-8 PATH=/usr/bin:/bin:/usr/sbin:/sbin \
    "$node_bin" "$worker" "$@"
}

check_files() {
  local f suffix helper socket
  local lock=/private/var/snacklist-ci/simulator.lock
  [[ -f $lock && ! -L $lock && $(/usr/bin/stat -f '%u:%Lp' "$lock") == "0:644" ]] || exit 1
  for f in "${files[@]}"; do cmp "$f" "$root/lib/$f"; done
  for suffix in '' 2 3; do
    helper="/private/var/snacklist-ci$suffix"
    socket="/private/var/run/app.snacklist.native-helper$suffix.sock"
    for f in helper.py native.sh drivers.sha256; do
      [[ -f $helper/$f && ! -L $helper/$f && $(/usr/bin/stat -f '%u:%Lp' "$helper/$f") == "0:644" ]] || exit 1
      if [[ $f != drivers.sha256 ]]; then cmp "$f" "$helper/$f"; fi
    done
    (cd ../../.. && /usr/bin/shasum -a 256 -c -s "$helper/drivers.sha256")
    [[ -S $socket && ! -L $socket && $(/usr/bin/stat -f '%u:%Lp' "$socket") == "$(id -u):600" ]] || exit 1
  done
}

active() {
  local status
  if /bin/launchctl print "$domain/$label" >/dev/null 2>&1; then
    return 0
  else
    status=$?
  fi
  # launchctl's "Could not find specified service" is the only negative
  # result. Callers use this in if/while, where errexit does not apply.
  if (( status == 113 )); then return 1; fi
  echo "launchctl print $domain/$label failed (exit $status). Service state unknown." >&2
  exit 1
}
idle() { if active; then echo 'Stop the installed service first.' >&2; exit 1; fi; }

case $1 in
  --install)
    idle
    mkdir -p "$root"/{lib,logs,home} "$HOME/Library/LaunchAgents"
    chmod 700 "$root" "$root"/{lib,logs,home}
    for f in "${files[@]}"; do
      [[ -f $f && ! -L $f && ! -L $root/lib/$f ]] || exit 1
      /usr/bin/install -m 600 "$f" "$root/lib/$f"
    done
    # Optional, read-only acceleration for public trees already on disk.
    # Never point the controller at a working directory or a Git config.
    [[ ! -L $root/objects.path && ! -d $root/objects.path ]] || exit 1
    objects=$(/usr/bin/git rev-parse --path-format=absolute --git-common-dir)/objects
    [[ -d $objects && ! -L $objects && $objects == /* ]] || exit 1
    cache_path=$(mktemp "$root/objects.XXXXXXXX")
    printf '%s\n' "$objects" > "$cache_path"
    mv "$cache_path" "$root/objects.path"
    check_files
    for n in "${slots[@]}"; do
      if [[ -f $root/rehearsed-$n ]]; then mv "$root/rehearsed-$n" "$root/previous-rehearsal-$n"; fi
    done
    run pair
    run doctor
    ;;
  --rehearse)
    idle
    check_files
    # Use the approved #975 base with the local simulator fixes. Never
    # include unrelated working files or use the operator's Git index.
    (
      cd ../../..
      work=$(mktemp -d "$root/rehearse.XXXXXXXX")
      trap 'rm -f "$work/index"; rmdir "$work"' EXIT
      export GIT_INDEX_FILE="$work/index"
      git read-tree 263791a2f52e0eea043cac98ad4c9b816ef6da0e
      git add -- scripts/release/qualify-mac.sh scripts/ios/build-for-testing.sh \
        app/ios/{Runner.xcodeproj/project.xcworkspace,Runner.xcworkspace}/xcshareddata/swiftpm/Package.resolved
      [[ $(git write-tree) == 5a1c0f909d6bd6882e4c6e4046adb72630c7cd69 ]]
    )
    if [[ $# == 2 ]]; then slots=("$2"); fi
    for n in "${slots[@]}"; do run rehearse "$n"; done
    ;;
  --enable)
    idle
    check_files
    run doctor
    for n in "${slots[@]}"; do
      [[ -s $root/rehearsed-$n && ! -L $root/rehearsed-$n ]] || exit 1
    done
    /usr/bin/python3 -I - "$unit" "$label" "$node_bin" "$worker" "$root" "$HOME" <<'PY'
import os
import plistlib
import sys
import tempfile

unit, label, node, worker, root, home = sys.argv[1:]
with tempfile.NamedTemporaryFile(dir=os.path.dirname(unit), delete=False) as f:
    plistlib.dump({
        'Label': label,
        'ProgramArguments': [node, worker, 'once'],
        'WorkingDirectory': root,
        'RunAtLoad': True,
        'StartInterval': 20,
        'ProcessType': 'Background',
        'Umask': 0o077,
        'ExitTimeOut': 75,
        'EnvironmentVariables': {
            'HOME': home, 'PATH': '/usr/bin:/bin:/usr/sbin:/sbin', 'LANG': 'en_US.UTF-8',
        },
    }, f)
os.replace(f.name, unit)
PY
    /usr/bin/plutil -lint "$unit"
    /bin/launchctl bootstrap "$domain" "$unit"
    ;;
  --status)
    check_files
    run doctor
    if active; then
      /bin/launchctl print "$domain/$label" | grep -E '^[[:space:]]+(state|runs|pid|last exit code) = '
    else
      echo 'Service disabled'
    fi
    ;;
  --stop)
    if active; then
      [[ -f $unit ]] || exit 1
      if ! /bin/launchctl bootout "$domain/$label" && active; then exit 1; fi
      # bootout can return before launchd removes the service. Allow for
      # ExitTimeOut (75 s) before a following --install checks the label.
      remaining=90
      while active; do
        if (( remaining == 0 )); then
          echo "Timed out waiting for launchd to unload $label" >&2
          exit 1
        fi
        sleep 1
        remaining=$((remaining - 1))
      done
    fi
    if [[ -f $unit ]]; then mv "$unit" "$root/disabled.plist"; fi
    ;;
  *) echo "Use --install, --rehearse, --enable, --status or --stop" >&2; exit 2 ;;
esac
