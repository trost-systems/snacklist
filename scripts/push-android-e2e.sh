#!/usr/bin/env bash
# Android push evidence on two AVDs (docs/PUSH.md, Legal's device list).
# The operator signs in and sends. This script never signs in and never prints a token.
#
# Required environment (nothing else is read from the command line):
#   PUSH_APK                     debug APK path
#   PUSH_AVD_API34               AVD name, API 34 google_apis (Android 13+)
#   PUSH_AVD_API30               AVD name, API 30 google_apis (Android 12 or lower)
#   SUPABASE_URL                 https origin of the project the APK talks to
#   SUPABASE_PUBLISHABLE_KEY     public apikey; not printed
#   PUSH_TOKEN_FILE              path of a file that holds one access token; not printed
#   PUSH_KEYWORD_FILE            operator appends one keyword per line, after the script asks:
#                                  signed-in, sent, signed-in-again, signed-in-refuse
# Optional:
#   PUSH_FORBIDDEN_FILE          item names, one per line, checked and never printed
#   PUSH_EVIDENCE_OUT            markdown table path (default push-android-evidence.md)
#   PUSH_WAIT_SECONDS            how long to wait for a keyword (default 1800)
#
# Each step prints PASS or FAIL and one scrubbed evidence line (counts and names only).
# Rows the device cannot prove, (c) (e) (f), are manual commands in the markdown.
set -euo pipefail

PKG=com.snacklist.app
ADB_SERIAL="${ADB_SERIAL:-emulator-5554}"

# --- parsers (no device, no network) ---------------------------------------

# granted, denied, or absent. Absent means the permission is not in the dump.
push_android_permission_state() {
  local dump=$1 line
  line=$(grep 'android.permission.POST_NOTIFICATIONS' <<<"$dump" | head -n1 || true)
  if [[ $line =~ granted=(true|false) ]]; then
    if [[ ${BASH_REMATCH[1]} == true ]]; then
      echo granted
    else
      echo denied
    fi
    return 0
  fi
  echo absent
}

# 13+ (API 33 and later) asks; 12- does not. unknown when the value is not an integer.
push_android_sdk_class() {
  local sdk=$1
  if [[ $sdk =~ ^[0-9]+$ ]] && ((sdk >= 33)); then
    echo '13+'
  elif [[ $sdk =~ ^[0-9]+$ ]]; then
    echo '12-'
  else
    echo unknown
  fi
}

# The integer in a PostgREST Content-Range, from "0-0/1" or "*/0".
push_android_content_range_count() {
  local line=$1
  line=${line,,}
  line=${line#content-range:}
  line=${line// /}
  line=${line//$'\r'/}
  if [[ $line =~ ^\*/([0-9]+)$ ]]; then
    echo "${BASH_REMATCH[1]}"
    return 0
  fi
  if [[ $line =~ ^[0-9]+-[0-9]+/([0-9]+)$ ]]; then
    echo "${BASH_REMATCH[1]}"
    return 0
  fi
  return 1
}

# HTTP status from one status line, empty when it is not a status line.
push_android_http_status() {
  local line=$1
  if [[ $line =~ HTTP/[0-9.]+[[:space:]]+([0-9]{3}) ]]; then
    echo "${BASH_REMATCH[1]}"
    return 0
  fi
  return 1
}

# 0 when the JSON is exactly one android platform and nothing else.
push_android_platform_android() {
  local body=$1
  body=${body//$'\n'/}
  body=${body//$'\r'/}
  body=${body// /}
  [[ $body == '[{"platform":"android"}]' ]]
}

# run_as, persisted and messaging_prefs from a run-as name listing (never file contents).
push_android_fcm_summary() {
  local listing=$1 persisted=0 messaging=0 run_as=ok
  if [[ $listing == *RUN_AS_FAILED* ]]; then
    run_as=fail
  fi
  if grep -q 'PersistedInstallation' <<<"$listing"; then
    persisted=1
  fi
  if grep -Eq 'firebase\.messaging|gms\.appid' <<<"$listing"; then
    messaging=1
  fi
  echo "run_as=$run_as persisted=$persisted messaging_prefs=$messaging"
}

# 0 when run-as worked and neither an installation file nor an FCM token pref is named.
push_android_fcm_clear() {
  local listing=$1
  if [[ $listing == *RUN_AS_FAILED* ]]; then
    return 1
  fi
  if grep -q 'PersistedInstallation' <<<"$listing"; then
    return 1
  fi
  if grep -Eq 'firebase\.messaging|gms\.appid' <<<"$listing"; then
    return 1
  fi
  return 0
}

# optedIn, tokenLeft, off, or absent. The value is a state name, never a token.
push_android_device_pref() {
  local text=$1
  local tagged='flutter\.push\.device"?>(optedIn|tokenLeft|off)<'
  local named='name="flutter\.push\.device">([^<]+)'
  if [[ $text =~ $tagged ]]; then
    echo "${BASH_REMATCH[1]}"
    return 0
  fi
  if [[ $text =~ $named ]]; then
    echo "${BASH_REMATCH[1]}"
    return 0
  fi
  echo absent
}

# 0 when the dump is a notification permission dialog.
push_android_permission_dialog() {
  local xml=$1
  [[ $xml == *com.android.permissioncontroller* ]] &&
    [[ $xml == *permission_allow_button* || $xml == *permission_deny_button* ]]
}

# title and body of the first com.snacklist.app notification, TAB-separated.
push_android_notification_text() {
  local dump=$1 chunk title="" text=""
  chunk=$(printf '%s\n' "$dump" | awk '
    BEGIN { capture = 0 }
    {
      if (capture && $0 ~ /NotificationRecord/ && $0 !~ /pkg=com\.snacklist\.app/) exit
      if ($0 ~ /pkg=com\.snacklist\.app/) capture = 1
      if (capture) print
    }
  ')
  [[ -n $chunk ]] || return 1
  local title_re='android.title=String \(([^)]*)\)'
  local text_re='android.text=String \(([^)]*)\)'
  if [[ $chunk =~ $title_re ]]; then
    title=${BASH_REMATCH[1]}
  fi
  if [[ $chunk =~ $text_re ]]; then
    text=${BASH_REMATCH[1]}
  fi
  printf '%s\t%s\n' "$title" "$text"
}

# household, shopping, or other.
push_android_title_kind() {
  case $1 in
    Snacklist) echo household ;;
    'Morgen ist Einkaufstag' | 'Heute ist Einkaufstag' | \
      'Shopping day tomorrow' | 'Shopping day today')
      echo shopping
      ;;
    *) echo other ;;
  esac
}

# ok, count, item, or forbidden. The forbidden file's lines are not printed.
push_android_text_class() {
  local text=$1 file=${2:-} line word
  if [[ -n $file && -f $file ]]; then
    while IFS= read -r line || [[ -n $line ]]; do
      line=${line//$'\r'/}
      [[ -z $line || $line == \#* ]] && continue
      if [[ $text == *"$line"* ]]; then
        echo forbidden
        return 0
      fi
    done <"$file"
  fi
  if [[ $text =~ [0-9] ]]; then
    echo count
    return 0
  fi
  if [[ $text =~ hat[[:space:]]+([^[:space:]]+)[[:space:]]+hinzugefügt ]]; then
    if [[ ${BASH_REMATCH[1]} != etwas ]]; then
      echo item
      return 0
    fi
  fi
  if [[ $text =~ added[[:space:]]+([^[:space:]]+) ]]; then
    word=${BASH_REMATCH[1]}
    word=${word%,}
    word=${word%.}
    if [[ $word != something ]]; then
      echo item
      return 0
    fi
  fi
  echo ok
}

# ok, missing, shopping, other-title, count, item, or forbidden.
push_android_step5_result() {
  local dump=$1 file=${2:-} parsed title body kind class
  parsed=$(push_android_notification_text "$dump") || {
    echo missing
    return 0
  }
  title=${parsed%%$'\t'*}
  body=${parsed#*$'\t'}
  kind=$(push_android_title_kind "$title")
  class=$(push_android_text_class "$body" "$file")
  if [[ $kind == shopping ]]; then
    echo shopping
    return 0
  fi
  if [[ $kind != household ]]; then
    echo other-title
    return 0
  fi
  echo "$class"
}

# Drops bearer values, JWT-shaped strings and apikey values. Prints nothing else.
push_android_scrub() {
  PUSH_SCRUB=$1 python3 - <<'PY'
import os
import re
import sys

s = os.environ.get("PUSH_SCRUB", "")
s = re.sub(r"Bearer\s+\S+", "Bearer [redacted]", s, flags=re.I)
s = re.sub(r"eyJ[A-Za-z0-9_-]{8,}", "[redacted]", s)
s = re.sub(r"(?i)(apikey[\"'= ]+)(\S+)", r"\1[redacted]", s)
sys.stdout.write(s)
PY
}

# "x y" centre of the first or last node whose text, content-desc or resource-id
# equals the label. XML is the first argument; it is not printed.
push_android_bounds_center() {
  local xml=$1 label=$2 which=${3:-first}
  PUSH_UI_XML=$xml python3 - "$label" "$which" <<'PY'
import html
import os
import sys
from xml.etree import ElementTree as ET

label, which = sys.argv[1], sys.argv[2]
raw = os.environ.get("PUSH_UI_XML", "")
start = raw.find("<hierarchy")
if start < 0:
    sys.exit(1)
raw = raw[start:]
end = raw.rfind("</hierarchy>")
if end >= 0:
    raw = raw[: end + len("</hierarchy>")]
try:
    root = ET.fromstring(raw)
except ET.ParseError:
    sys.exit(1)
found = []
for node in root.iter("node"):
    values = [
        html.unescape(node.attrib.get("text", "")),
        html.unescape(node.attrib.get("content-desc", "")),
        node.attrib.get("resource-id", ""),
    ]
    # Flutter merges a tab's or button's semantics into one content-desc, label first
    # ("Mehr\nTab 5 von 5"); its first line counts as the label.
    values += [value.split("\n", 1)[0] for value in values]
    if label not in values:
        continue
    bounds = node.attrib.get("bounds", "")
    parts = bounds.replace("][", ",").replace("[", "").replace("]", "").split(",")
    nums = [int(part) for part in parts if part != ""]
    if len(nums) != 4:
        continue
    x1, y1, x2, y2 = nums
    found.append(f"{(x1 + x2) // 2} {(y1 + y2) // 2}")
if not found:
    sys.exit(1)
print(found[-1] if which == "last" else found[0])
PY
}

# install -r, never -g: a granted permission would hide the first prompt.
# No `--`: adb hands it on to pm, which then fails with "Can't open file: -S".
push_android_install_args() {
  printf '%s\n' -r "$1"
}

# 0 when `pm path` names an installed APK of the package.
push_android_package_installed() {
  grep -q '^package:' <<<"$1"
}

# --- evidence --------------------------------------------------------------

EV_A=""
EV_B=""
EV_D=""
RES_A="FAIL"
RES_B="FAIL"
RES_D="FAIL"
A34_LAUNCH=0
A34_BEFORE=0
A30_LAUNCH=0
A30_BEFORE=0
D34=0
D30=0

push_android_note() {
  local line
  line=$(push_android_scrub "$1")
  printf '%s\n' "$line"
}

push_android_manual() {
  cat <<'EOF'
## Manual (the script does not send, and does not change the clock or the network)

The commands read counts and names. Do not print the access token. Put it only in
`PUSH_TOKEN_FILE`. `PKG` is `com.snacklist.app`.

### (c) pushNameHidden shows „Jemand“ / "Someone"

On Benachrichtigungen, turn on „Meinen Namen in Mitteilungen weglassen“. That switch
does not ask for permission. Have the other member add one ordinary item during the
send window, with this app in the background. Then:

```
adb shell dumpsys notification --noredact | awk '
  /pkg=com.snacklist.app/ {capture=1}
  capture && /NotificationRecord/ && seen++ {exit}
  capture {print}
'
```

The title is Snacklist. The text is „Jemand hat etwas zur Liste hinzugefügt“ or
"Someone added something to the list", and it does not contain the member's name
or an item name.

### (e) shopping-reminder push at 19:00 shows the count only

Save one reminder for a time you can watch (the day before, or on the day). At that
local time, with the app in the background, run the same `dumpsys notification`
command. The title is „Morgen ist Einkaufstag“, „Heute ist Einkaufstag“,
"Shopping day tomorrow" or "Shopping day today". The text is the count sentence
(„1 Artikel steht auf der Liste. Schau kurz rein.“ / "1 item is on the list. Have
a look.", or the empty-list sentence) and names no item.

### (f) offline off-switch retry

With push on, drop the network, turn the last alert off, and read the device state.
The pref is a state name (`tokenLeft` or `off`), never a token.

```
adb shell svc wifi disable
adb shell svc data disable
```

Turn the alert off in the app, then:

```
adb shell run-as com.snacklist.app grep -h 'push.device\|push.pendingOff\|push.pendingShoppingDayClear' shared_prefs/*.xml
adb shell svc wifi enable
adb shell svc data enable
```

Bring the network back and leave the app open. The next start or sign-in sends the
off again. Count the rows with a head request; the count goes to 0. The token file
is not printed:

```
umask 077
cfg=$(mktemp)
{
  printf 'header = "Authorization: Bearer %s"\n' "$(tr -d ' \r\n' < "$PUSH_TOKEN_FILE")"
  printf 'header = "apikey: %s"\n' "$SUPABASE_PUBLISHABLE_KEY"
  printf 'header = "Prefer: count=exact"\n'
  printf 'header = "Range: 0-0"\n'
  printf 'head\n'
  printf 'silent\n'
  printf 'dump-header = -\n'
  printf 'output = "/dev/null"\n'
  printf 'url = "%s/rest/v1/push_tokens?select=platform"\n' "${SUPABASE_URL%/}"
} > "$cfg"
curl --config "$cfg"
rm -f "$cfg"
```

Read `content-range`. `*/0` is no row.
EOF
}

on_exit() {
  finish_rows
  write_evidence || true
}

write_evidence() {
  local out=${PUSH_EVIDENCE_OUT:-push-android-evidence.md}
  local manual
  manual=$(push_android_manual)
  {
    echo "# Android push device evidence"
    echo
    echo "Counts and names only. No token value is written here."
    echo
    echo "| | Check | Result | Evidence |"
    echo "| --- | --- | --- | --- |"
    echo "| (a) | No notification prompt at first launch | ${RES_A} | ${EV_A:-not run} |"
    echo "| (b) | Denial keeps push off | ${RES_B} | ${EV_B:-not run} |"
    echo "| (c) | pushNameHidden shows Jemand / Someone | manual | see Manual (c) |"
    echo "| (d) | Generic text, no item name and no count | ${RES_D} | ${EV_D:-not run} |"
    echo "| (e) | Shopping reminder at 19:00 shows the count only | manual | see Manual (e) |"
    echo "| (f) | Offline off-switch is retried | manual | see Manual (f) |"
    echo
    printf '%s\n' "$manual"
  } >"$out"
  echo "evidence file=$out"
}

# --- device ----------------------------------------------------------------

adb_s() {
  adb -s "$ADB_SERIAL" "$@"
}

ui_dump() {
  adb_s exec-out uiautomator dump /dev/tty 2>/dev/null || true
}

tap_exact() {
  local label=$1 which=${2:-first} i xml center x y
  for i in 1 2 3 4 5 6; do
    xml=$(ui_dump)
    if center=$(push_android_bounds_center "$xml" "$label" "$which"); then
      read -r x y <<<"$center"
      adb_s shell input tap "$x" "$y" >/dev/null
      return 0
    fi
    adb_s shell input swipe 540 1700 540 700 250 >/dev/null
    sleep 1
  done
  return 1
}

wait_ui() {
  local label=$1 tries=${2:-30} i
  for ((i = 0; i < tries; i++)); do
    if grep -Fq -- "$label" <<<"$(ui_dump)"; then
      return 0
    fi
    sleep 1
  done
  return 1
}

wait_keyword() {
  local word=$1 start=0 deadline
  if [[ -f ${PUSH_KEYWORD_FILE} ]]; then
    start=$(wc -c <"$PUSH_KEYWORD_FILE" | tr -d ' ')
  fi
  echo "waiting keyword=$word (append that line to the keyword file)"
  deadline=$((SECONDS + PUSH_WAIT_SECONDS))
  while ((SECONDS < deadline)); do
    if [[ -f ${PUSH_KEYWORD_FILE} ]]; then
      if tail -c "+$((start + 1))" "$PUSH_KEYWORD_FILE" | tr -d '\r' | grep -qx -- "$word"; then
        push_android_note "PASS keyword=$word"
        return 0
      fi
    fi
    sleep 2
  done
  push_android_note "FAIL keyword=$word timeout"
  return 1
}

package_dump() {
  adb_s shell dumpsys package "$PKG" | tr -d '\r'
}

fcm_listing() {
  local out
  out=$(adb_s shell run-as "$PKG" ls -R . 2>&1 | tr -d '\r' || true)
  if [[ $out == *'not debuggable'* || $out == *'run-as:'* ]]; then
    echo RUN_AS_FAILED
    return 0
  fi
  printf '%s\n' "$out"
}

pref_dump() {
  adb_s shell run-as "$PKG" grep -h 'flutter.push.device' shared_prefs/*.xml 2>/dev/null | tr -d '\r' || true
}

# Writes one curl config, runs it, prints "status<TAB>content-range" or "status<TAB>body".
# mode is head or body. The config is removed before this returns.
rest_call() {
  local mode=$1 cfg hdr body status_line status range
  cfg=$(mktemp)
  hdr=$(mktemp)
  body=$(mktemp)
  chmod 600 "$cfg" "$hdr" "$body"
  {
    printf 'header = "Authorization: Bearer %s"\n' "$(tr -d ' \r\n' <"$PUSH_TOKEN_FILE")"
    printf 'header = "apikey: %s"\n' "$SUPABASE_PUBLISHABLE_KEY"
    printf 'header = "Accept: application/json"\n'
    printf 'silent\n'
    printf 'show-error\n'
    printf 'dump-header = "%s"\n' "$hdr"
    printf 'output = "%s"\n' "$body"
    printf 'url = "%s/rest/v1/push_tokens?select=platform"\n' "${SUPABASE_URL%/}"
    if [[ $mode == head ]]; then
      printf 'header = "Prefer: count=exact"\n'
      printf 'header = "Range: 0-0"\n'
      printf 'head\n'
    fi
  } >"$cfg"
  curl --config "$cfg" || true
  rm -f "$cfg"
  status_line=$(grep -i '^HTTP/' "$hdr" | tail -n1 | tr -d '\r' || true)
  status=$(push_android_http_status "$status_line" || true)
  if [[ $mode == head ]]; then
    range=$(grep -i '^content-range:' "$hdr" | tail -n1 | tr -d '\r' || true)
    rm -f "$hdr" "$body"
    printf '%s\t%s\n' "${status:-0}" "$range"
    return 0
  fi
  rm -f "$hdr"
  printf '%s\t' "${status:-0}"
  head -c 200 "$body"
  rm -f "$body"
  printf '\n'
}

row_count() {
  local parsed status range count
  parsed=$(rest_call head)
  status=${parsed%%$'\t'*}
  range=${parsed#*$'\t'}
  if [[ $status != 200 && $status != 206 ]]; then
    echo "http=$status"
    return 1
  fi
  count=$(push_android_content_range_count "$range") || {
    echo "range=unreadable"
    return 1
  }
  echo "$count"
}

# Boot one AVD cold, without loading a quick-boot snapshot. Userdata stays, so a
# wizard already finished stays finished. The app is cleared separately.
boot_avd() {
  local name=$1 emu log
  emu=$(emulator_bin) || {
    push_android_note "FAIL emulator binary missing"
    return 1
  }
  adb start-server >/dev/null
  adb -s "$ADB_SERIAL" emu kill >/dev/null 2>&1 || true
  log="${PUSH_EVIDENCE_OUT:-push-android-evidence.md}.emulator.log"
  "$emu" -avd "$name" -port 5554 -no-window -no-audio -no-boot-anim \
    -no-snapshot-load -no-snapshot-save -gpu swiftshader_indirect \
    >"$log" 2>&1 &
  EMU_PID=$!
  local deadline=$((SECONDS + 240)) booted=""
  adb -s "$ADB_SERIAL" wait-for-device
  while ((SECONDS < deadline)); do
    booted=$(adb_s shell getprop sys.boot_completed 2>/dev/null | tr -d '\r' || true)
    [[ $booted == 1 ]] && return 0
    sleep 2
  done
  push_android_note "FAIL boot timeout avd=$name"
  return 1
}

stop_avd() {
  adb -s "$ADB_SERIAL" emu kill >/dev/null 2>&1 || true
  if [[ -n ${EMU_PID:-} ]]; then
    wait "$EMU_PID" 2>/dev/null || true
  fi
  EMU_PID=""
}

emulator_bin() {
  if command -v emulator >/dev/null 2>&1; then
    command -v emulator
    return 0
  fi
  local root=${ANDROID_HOME:-${ANDROID_SDK_ROOT:-}}
  if [[ -n $root && -x $root/emulator/emulator ]]; then
    echo "$root/emulator/emulator"
    return 0
  fi
  return 1
}

install_apk() {
  local arg args=()
  while IFS= read -r arg; do
    args+=("$arg")
  done < <(push_android_install_args "$PUSH_APK")
  adb_s install "${args[@]}" >/dev/null
}

launch_app() {
  adb_s shell am start -n "$PKG/.MainActivity" >/dev/null
}

open_notifications() {
  tap_exact 'Mehr' || return 1
  sleep 1
  tap_exact 'Benachrichtigungen & Erinnerungen' || tap_exact 'Benachrichtigungen'
}

# Speichern on the reminder sheet when that row is on the page; otherwise the
# household-add switch, otherwise the Monday chip. Prints which control it used.
tap_save() {
  local xml
  xml=$(ui_dump)
  if grep -Fq 'Erinnerung hinzufügen' <<<"$xml"; then
    tap_exact 'Erinnerung hinzufügen' || return 1
    sleep 1
    tap_exact 'Montag' || tap_exact 'Mo' || return 1
    sleep 1
    tap_exact 'Speichern' last || return 1
    echo reminder-save
    return 0
  fi
  if grep -Fq 'Wenn jemand etwas hinzufügt' <<<"$xml"; then
    tap_exact 'Wenn jemand etwas hinzufügt' || return 1
    echo household-switch
    return 0
  fi
  if grep -Fq 'Montag' <<<"$xml"; then
    tap_exact 'Montag' || return 1
    echo weekday-chip
    return 0
  fi
  return 1
}

grant_or_expect_quiet() {
  local class=$1 xml
  if [[ $class == '13+' ]]; then
    local i
    for ((i = 0; i < 30; i++)); do
      xml=$(ui_dump)
      if push_android_permission_dialog "$xml"; then
        tap_exact 'com.android.permissioncontroller:id/permission_allow_button' ||
          tap_exact 'Allow' || tap_exact 'Zulassen' || return 1
        push_android_note "PASS permission dialog granted class=$class"
        return 0
      fi
      sleep 1
    done
    push_android_note "FAIL permission dialog missing class=$class"
    return 1
  fi
  sleep 3
  xml=$(ui_dump)
  if push_android_permission_dialog "$xml"; then
    push_android_note "FAIL permission dialog on class=$class"
    return 1
  fi
  push_android_note "PASS no permission dialog class=$class"
}

deny_dialog() {
  local i xml
  for ((i = 0; i < 30; i++)); do
    xml=$(ui_dump)
    if push_android_permission_dialog "$xml"; then
      tap_exact 'com.android.permissioncontroller:id/permission_deny_button' ||
        tap_exact "Don't allow" || tap_exact 'Nicht zulassen' || return 1
      return 0
    fi
    sleep 1
  done
  return 1
}

# Back from the list the notification opened; when that leaves the app, start it again.
sign_out() {
  adb_s shell input keyevent KEYCODE_BACK >/dev/null || true
  sleep 1
  if ! tap_exact 'Mehr'; then
    launch_app
    sleep 3
    tap_exact 'Mehr' || true
  fi
  tap_exact 'Abmelden'
}

# A sign-out lands on the start screen (router: justSignedOut), whose button is
# „Ich habe schon ein Konto“; the sign-in page says Anmelden.
wait_signed_out() {
  wait_ui 'Ich habe schon ein Konto' 30 || wait_ui 'Anmelden' 5
}

# One full opt-in pass. tag is api34 or api30; expect_class is 13+ or 12-.
run_device() {
  local tag=$1 avd=$2 expect_class=$3 sdk class state summary count control result
  boot_avd "$avd" || return 1
  sdk=$(adb_s shell getprop ro.build.version.sdk | tr -d '\r')
  class=$(push_android_sdk_class "$sdk")
  if [[ $class != "$expect_class" ]]; then
    push_android_note "FAIL $tag sdk=$sdk class=$class want=$expect_class"
    return 1
  fi
  adb_s shell pm clear "$PKG" >/dev/null 2>&1 || true
  install_apk || true
  if ! push_android_package_installed "$(adb_s shell pm path "$PKG" | tr -d '\r')"; then
    push_android_note "FAIL $tag app not installed"
    return 1
  fi
  launch_app
  sleep 5
  state=$(push_android_permission_state "$(package_dump)")
  if [[ $state == granted ]]; then
    push_android_note "FAIL $tag POST_NOTIFICATIONS granted at launch"
    return 1
  fi
  if push_android_permission_dialog "$(ui_dump)"; then
    push_android_note "FAIL $tag permission dialog at launch"
    return 1
  fi
  push_android_note "PASS $tag launch permission=$state dialog=no sdk=$sdk"
  if [[ $tag == api34 ]]; then A34_LAUNCH=1; else A30_LAUNCH=1; fi

  wait_keyword signed-in || return 1
  open_notifications || {
    push_android_note "FAIL $tag notifications page"
    return 1
  }
  wait_ui 'Meinen Namen in Mitteilungen weglassen' 30 || {
    push_android_note "FAIL $tag notifications page did not show"
    return 1
  }
  sleep 60
  if push_android_permission_dialog "$(ui_dump)"; then
    push_android_note "FAIL $tag dialog before Save"
    return 1
  fi
  summary=$(push_android_fcm_summary "$(fcm_listing)")
  if ! push_android_fcm_clear "$(fcm_listing)"; then
    push_android_note "FAIL $tag fcm before Save $summary"
    return 1
  fi
  count=$(row_count) || {
    push_android_note "FAIL $tag rows before Save ${count:-}"
    return 1
  }
  if [[ $count != 0 ]]; then
    push_android_note "FAIL $tag rows=$count before Save"
    return 1
  fi
  push_android_note "PASS $tag before Save dialog=no $summary rows=0"
  if [[ $tag == api34 ]]; then A34_BEFORE=1; else A30_BEFORE=1; fi

  control=$(tap_save) || {
    push_android_note "FAIL $tag no Save control"
    return 1
  }
  grant_or_expect_quiet "$class" || return 1
  local i
  count=""
  for ((i = 0; i < 20; i++)); do
    count=$(row_count) || true
    [[ $count == 1 ]] && break
    sleep 2
  done
  if [[ ${count:-} != 1 ]]; then
    push_android_note "FAIL $tag rows=${count:-none} after Save control=$control"
    return 1
  fi
  local parsed status body
  parsed=$(rest_call body)
  status=${parsed%%$'\t'*}
  body=${parsed#*$'\t'}
  if [[ $status != 200 ]] || ! push_android_platform_android "$body"; then
    push_android_note "FAIL $tag platform after Save http=$status"
    return 1
  fi
  push_android_note "PASS $tag after Save control=$control rows=1 platform=android"

  adb_s shell input keyevent KEYCODE_HOME >/dev/null
  wait_keyword sent || return 1
  result=$(push_android_step5_result "$(adb_s shell dumpsys notification --noredact | tr -d '\r')" "${PUSH_FORBIDDEN_FILE:-}")
  if [[ $result == ok ]]; then
    push_android_note "PASS $tag notification title_kind=household text=ok"
    if [[ $tag == api34 ]]; then D34=1; else D30=1; fi
  else
    push_android_note "FAIL $tag notification text=$result"
    return 1
  fi
  tap_exact 'Snacklist' || {
    adb_s shell cmd statusbar expand-notifications >/dev/null || true
    sleep 1
    tap_exact 'Snacklist' || {
      push_android_note "FAIL $tag notification tap"
      return 1
    }
  }
  sleep 2
  if ! grep -Fq 'Was brauchst du?' <<<"$(ui_dump)"; then
    push_android_note "FAIL $tag list did not open"
    return 1
  fi
  push_android_note "PASS $tag list open"

  sign_out || {
    push_android_note "FAIL $tag sign out"
    return 1
  }
  wait_signed_out || {
    push_android_note "FAIL $tag still signed in"
    return 1
  }
  count=""
  for ((i = 0; i < 15; i++)); do
    count=$(row_count) || true
    [[ $count == 0 ]] && break
    sleep 2
  done
  summary=$(push_android_fcm_summary "$(fcm_listing)")
  if [[ ${count:-} != 0 ]] || ! push_android_fcm_clear "$(fcm_listing)"; then
    push_android_note "FAIL $tag after sign-out rows=${count:-none} $summary"
    return 1
  fi
  push_android_note "PASS $tag sign-out rows=0 $summary"

  wait_keyword signed-in-again || return 1
  open_notifications || return 1
  sleep 3
  local pref
  pref=$(push_android_device_pref "$(pref_dump)")
  count=$(row_count) || true
  if [[ $pref == optedIn || $pref == tokenLeft || ${count:-1} != 0 ]]; then
    push_android_note "FAIL $tag push not off after sign-in pref=$pref rows=${count:-none}"
    return 1
  fi
  push_android_note "PASS $tag push off after sign-in pref=$pref rows=0"
}

run_refuse() {
  local sdk class control summary count pref
  boot_avd "$PUSH_AVD_API34" || return 1
  sdk=$(adb_s shell getprop ro.build.version.sdk | tr -d '\r')
  class=$(push_android_sdk_class "$sdk")
  if [[ $class != '13+' ]]; then
    push_android_note "FAIL refuse sdk=$sdk class=$class"
    EV_B="sdk=$sdk class=$class"
    return 1
  fi
  adb_s shell pm clear "$PKG" >/dev/null 2>&1 || true
  install_apk || true
  if ! push_android_package_installed "$(adb_s shell pm path "$PKG" | tr -d '\r')"; then
    push_android_note "FAIL refuse app not installed"
    EV_B="app not installed"
    return 1
  fi
  launch_app
  sleep 5
  wait_keyword signed-in-refuse || return 1
  open_notifications || return 1
  wait_ui 'Meinen Namen in Mitteilungen weglassen' 30 || return 1
  control=$(tap_save) || {
    push_android_note "FAIL refuse no Save control"
    EV_B="no Save control"
    return 1
  }
  if ! deny_dialog; then
    push_android_note "FAIL refuse dialog did not appear"
    EV_B="dialog missing control=$control"
    return 1
  fi
  sleep 3
  summary=$(push_android_fcm_summary "$(fcm_listing)")
  count=$(row_count) || true
  pref=$(push_android_device_pref "$(pref_dump)")
  local messaging=0
  [[ $summary == *messaging_prefs=1* ]] && messaging=1
  EV_B="control=$control rows=${count:-none} pref=$pref $summary"
  if [[ ${count:-1} != 0 || $pref == optedIn || $messaging == 1 ]]; then
    push_android_note "FAIL deny keeps push off $EV_B"
    return 1
  fi
  push_android_note "PASS deny keeps push off $EV_B"
  RES_B="PASS"
}

require_env() {
  local missing=() name
  for name in PUSH_APK PUSH_AVD_API34 PUSH_AVD_API30 SUPABASE_URL \
    SUPABASE_PUBLISHABLE_KEY PUSH_TOKEN_FILE PUSH_KEYWORD_FILE; do
    if [[ -z ${!name:-} ]]; then
      missing+=("$name")
    fi
  done
  if ((${#missing[@]})); then
    echo "FAIL missing environment: ${missing[*]}" >&2
    return 1
  fi
  if [[ ! -f $PUSH_APK ]]; then
    echo "FAIL apk is not a file" >&2
    return 1
  fi
  if [[ ! -s $PUSH_TOKEN_FILE ]]; then
    echo "FAIL token file is missing or empty" >&2
    return 1
  fi
  case $SUPABASE_URL in
    https://*) ;;
    *)
      echo "FAIL SUPABASE_URL must be https" >&2
      return 1
      ;;
  esac
  if [[ $SUPABASE_URL == *"@"* || $SUPABASE_URL == *"token="* ]]; then
    echo "FAIL SUPABASE_URL must not carry credentials" >&2
    return 1
  fi
  PUSH_WAIT_SECONDS=${PUSH_WAIT_SECONDS:-1800}
  PUSH_EVIDENCE_OUT=${PUSH_EVIDENCE_OUT:-push-android-evidence.md}
}

finish_rows() {
  if [[ $A34_LAUNCH == 1 && $A34_BEFORE == 1 && $A30_LAUNCH == 1 && $A30_BEFORE == 1 ]]; then
    RES_A="PASS"
  fi
  EV_A="api34 launch=$A34_LAUNCH before_save=$A34_BEFORE; api30 launch=$A30_LAUNCH before_save=$A30_BEFORE"
  if [[ $D34 == 1 && $D30 == 1 ]]; then
    RES_D="PASS"
  fi
  EV_D="api34=$D34 api30=$D30 (1 is household title, text ok)"
}

main() {
  require_env
  trap on_exit EXIT
  local failed=0
  if ! run_device api34 "$PUSH_AVD_API34" '13+'; then
    failed=1
  fi
  stop_avd || true
  if ! run_device api30 "$PUSH_AVD_API30" '12-'; then
    failed=1
  fi
  stop_avd || true
  if ! run_refuse; then
    failed=1
  fi
  stop_avd || true
  return "$failed"
}

if [[ ${BASH_SOURCE[0]} == "$0" ]]; then
  main "$@"
fi
