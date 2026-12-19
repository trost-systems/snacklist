#!/usr/bin/env bash
# Launch only the disposable AVD this process creates. Never discover and
# drive a connected phone. Both hosts exercise the exact same debug journey.
set -euo pipefail
cd "$(dirname "$0")/../.."
out=${1:?pass a fresh evidence directory}
[[ -d $out && -f app/build/app/outputs/flutter-apk/app-debug.apk ]]
sdk=${ANDROID_HOME:?Android SDK is required}
export ANDROID_SDK_ROOT="$sdk" PATH="$sdk/emulator:$sdk/cmdline-tools/latest/bin:$sdk/platform-tools:$PATH"
case "$(uname -sm)" in
  'Darwin arm64') abi=arm64-v8a ;;
  'Linux x86_64')
    abi=x86_64
    [[ -c /dev/kvm ]] || { echo "Android CI requires hardware acceleration" >&2; exit 1; }
    if [[ ! -w /dev/kvm && ${RUNNER_ENVIRONMENT:-} == github-hosted && ${GITHUB_ACTIONS:-} == true ]]; then
      # Only the ephemeral runner's login may use the device. Never change
      # KVM permissions on a developer machine or a self-hosted runner.
      sudo -n /usr/bin/chown "$(id -u)" /dev/kvm
    fi
    [[ -r /dev/kvm && -w /dev/kvm ]] || { echo "Runner cannot access KVM" >&2; exit 1; }
    ;;
  *) echo "Use an Apple Silicon Mac or a Linux x64 runner with KVM" >&2; exit 1 ;;
esac
image="system-images;android-34;google_apis;$abi"
if [[ ! -f $sdk/system-images/android-34/google_apis/$abi/system.img ]]; then
  if [[ ${GITHUB_ACTIONS:-} == true && ${RUNNER_ENVIRONMENT:-} == github-hosted ]]; then
    sdkmanager --install "$image" </dev/null
  else
    echo "Install $image with sdkmanager before running the native checks." >&2
    exit 1
  fi
fi
avd=$(mktemp -d "$out/avd.XXXXXXXX")
export ANDROID_AVD_HOME="$avd"
emu=
cleanup() {
  if [[ -n $emu ]]; then
    kill "$emu" >/dev/null 2>&1 || true
    wait "$emu" || true
  fi
  rm -rf "$avd"
}
trap cleanup EXIT
token="snacklist-${BASHPID}"
printf 'no\n' | avdmanager create avd --name "$token" --package "$image" --device pixel_6
port=$(python3 - "$avd/$token.avd/config.ini" <<'PY'
import pathlib
import re
import socket
import sys

# Configure the same compact 358 x 732 dp screen before boot. Reconfiguring
# a running launcher races the first activity, especially on software GPUs.
config = pathlib.Path(sys.argv[1])
text = config.read_text()
for key, value in [('hw.lcd.width', 716), ('hw.lcd.height', 1464), ('hw.lcd.density', 320)]:
    text = re.sub(r'(?m)^' + re.escape(key) + r'\s*=.*\n?', '', text)
    text = text.rstrip() + f'\n{key}={value}\n'
config.write_text(text)

for base in range(5580, 5680, 2):
    try:
        with socket.socket() as a, socket.socket() as b:
            a.bind(('127.0.0.1', base))
            b.bind(('127.0.0.1', base + 1))
            print(base)
            break
    except OSError:
        continue
else:
    raise SystemExit('No emulator port available')
PY
)
emulator -avd "$token" -port "$port" -accel on -no-window -no-audio -no-snapshot -no-boot-anim -gpu swiftshader_indirect \
  >"$out/emulator.log" 2>&1 &
emu=$!
python3 scripts/release/android-smoke.py "emulator-$port" "$out" "$token"
