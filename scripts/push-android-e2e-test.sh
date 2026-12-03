#!/usr/bin/env bash
# Parsing helpers for scripts/push-android-e2e.sh. No device and no network.
set -euo pipefail
# shellcheck source=push-android-e2e.sh
source "$(dirname "$0")/push-android-e2e.sh"

failures=0
fail() {
  echo "FAIL: $*" >&2
  failures=$((failures + 1))
}

expect() {
  local want=$1 got=$2
  [[ $want == "$got" ]] || fail "want [$want] got [$got]"
}

expect "denied" "$(push_android_permission_state 'android.permission.POST_NOTIFICATIONS: granted=false, flags=[ USER_SENSITIVE ]')"
expect "granted" "$(push_android_permission_state 'android.permission.POST_NOTIFICATIONS: granted=true')"
expect "absent" "$(push_android_permission_state 'android.permission.INTERNET: granted=true')"

expect "13+" "$(push_android_sdk_class 34)"
expect "13+" "$(push_android_sdk_class 33)"
expect "12-" "$(push_android_sdk_class 30)"
expect "12-" "$(push_android_sdk_class 32)"
expect "unknown" "$(push_android_sdk_class ready)"

expect 0 "$(push_android_content_range_count '*/0')"
expect 0 "$(push_android_content_range_count 'Content-Range: */0')"
expect 1 "$(push_android_content_range_count 'content-range: 0-0/1')"
expect 2 "$(push_android_content_range_count '0-1/2')"
if push_android_content_range_count '*/ *'; then
  fail "unreadable range should fail"
fi

expect 200 "$(push_android_http_status 'HTTP/1.1 200 OK')"
expect 206 "$(push_android_http_status 'HTTP/2 206 Partial Content')"
if push_android_http_status 'not a status'; then
  fail "non-status should fail"
fi

push_android_platform_android '[{"platform":"android"}]' || fail "android platform"
push_android_platform_android '[{"platform": "android"}]' || fail "spaced android platform"
if push_android_platform_android '[{"platform":"ios"}]'; then
  fail "ios platform should fail"
fi
if push_android_platform_android '[{"platform":"android"},{"platform":"android"}]'; then
  fail "two rows should fail"
fi
if push_android_platform_android '[{"platform":"android","token":"x"}]'; then
  fail "a token column should fail"
fi

listing=$'shared_prefs/FlutterSharedPreferences.xml\nfiles/x.txt'
expect "run_as=ok persisted=0 messaging_prefs=0" "$(push_android_fcm_summary "$listing")"
push_android_fcm_clear "$listing" || fail "clear listing"
listing=$'files/PersistedInstallation.abc.json\nshared_prefs/com.google.firebase.messaging.xml'
expect "run_as=ok persisted=1 messaging_prefs=1" "$(push_android_fcm_summary "$listing")"
if push_android_fcm_clear "$listing"; then
  fail "fcm names should not be clear"
fi
if push_android_fcm_clear "RUN_AS_FAILED"; then
  fail "run-as failure is not clear"
fi

expect absent "$(push_android_device_pref '')"
expect optedIn "$(push_android_device_pref '<string name="flutter.push.device">optedIn</string>')"
expect off "$(push_android_device_pref '<string name="flutter.push.device">off</string>')"
expect tokenLeft "$(push_android_device_pref '<string name="flutter.push.device">tokenLeft</string>')"

dialog='<node resource-id="com.android.permissioncontroller:id/permission_allow_button" />'
push_android_permission_dialog "$dialog" || fail "allow dialog"
if push_android_permission_dialog '<node text="Mehr" />'; then
  fail "Mehr is not a permission dialog"
fi

dump='NotificationRecord(0x1) pkg=com.snacklist.app
        android.title=String (Snacklist)
        android.text=String (Jemand hat etwas zur Liste hinzugefügt)
NotificationRecord(0x2) pkg=com.other.app
        android.title=String (Other)
        android.text=String (4 items)'
parsed=$(push_android_notification_text "$dump")
expect $'Snacklist\tJemand hat etwas zur Liste hinzugefügt' "$parsed"
expect ok "$(push_android_step5_result "$dump")"

dump='NotificationRecord(0x1) pkg=com.snacklist.app
        android.title=String (Snacklist)
        android.text=String (Lea hat 4 Einträge hinzugefügt)'
expect count "$(push_android_step5_result "$dump")"

dump='NotificationRecord(0x1) pkg=com.snacklist.app
        android.title=String (Snacklist)
        android.text=String (Lea hat Milch hinzugefügt)'
expect item "$(push_android_step5_result "$dump")"

dump='NotificationRecord(0x1) pkg=com.snacklist.app
        android.title=String (Snacklist)
        android.text=String (Someone added something to the list)'
expect ok "$(push_android_step5_result "$dump")"

dump='NotificationRecord(0x1) pkg=com.snacklist.app
        android.title=String (Snacklist)
        android.text=String (Lea added Milk)'
expect item "$(push_android_step5_result "$dump")"

dump='NotificationRecord(0x1) pkg=com.snacklist.app
        android.title=String (Morgen ist Einkaufstag)
        android.text=String (Schau kurz auf die Liste.)'
expect shopping "$(push_android_step5_result "$dump")"

dump='NotificationRecord(0x1) pkg=com.other.app
        android.title=String (Snacklist)
        android.text=String (hello)'
expect missing "$(push_android_step5_result "$dump")"

forbidden=$(mktemp)
printf '%s\n' 'Milch' >"$forbidden"
dump='NotificationRecord(0x1) pkg=com.snacklist.app
        android.title=String (Snacklist)
        android.text=String (Lea hat etwas zur Liste hinzugefügt)'
expect ok "$(push_android_step5_result "$dump" "$forbidden")"
dump='NotificationRecord(0x1) pkg=com.snacklist.app
        android.title=String (Snacklist)
        android.text=String (Hinweis Milch heute)'
expect forbidden "$(push_android_step5_result "$dump" "$forbidden")"
rm -f "$forbidden"

jwt="ey""JhbGciOiJub25lIn0.e""yJzdWIiOiIxIn0.sig"
scrubbed=$(push_android_scrub "Authorization: Bearer ${jwt} apikey=public-key")
[[ $scrubbed != *"$jwt"* ]] || fail "scrub left a bearer value"
[[ $scrubbed == *'[redacted]'* ]] || fail "scrub did not redact"
[[ $scrubbed != *public-key* ]] || fail "scrub left an apikey"

ui='<?xml version="1.0" encoding="UTF-8" standalone="yes" ?>
<hierarchy rotation="0">
  <node text="" content-desc="Mehr" bounds="[10,20][30,40]" />
  <node text="Speichern" content-desc="" bounds="[0,0][10,10]" />
  <node text="Speichern" content-desc="" bounds="[10,10][30,30]" />
  <node text="Was brauchst du?" content-desc="" bounds="[0,100][20,120]" />
  <node resource-id="com.android.permissioncontroller:id/permission_allow_button" bounds="[40,40][60,60]" />
  <node text="" content-desc="Abmelden&#10;Schaltfläche" bounds="[0,200][20,220]" />
</hierarchy>'
expect "20 30" "$(push_android_bounds_center "$ui" "Mehr")"
expect "20 20" "$(push_android_bounds_center "$ui" "Speichern" last)"
expect "5 5" "$(push_android_bounds_center "$ui" "Speichern" first)"
expect "10 110" "$(push_android_bounds_center "$ui" "Was brauchst du?")"
expect "50 50" "$(push_android_bounds_center "$ui" "com.android.permissioncontroller:id/permission_allow_button")"
expect "10 210" "$(push_android_bounds_center "$ui" "Abmelden")"
if push_android_bounds_center "$ui" "Schaltfläche"; then
  fail "a later line of a merged label should not match"
fi
if push_android_bounds_center "$ui" "Einstellungen"; then
  fail "missing label should fail"
fi

install_args=$(push_android_install_args /tmp/app-debug.apk)
expect $'-r\n/tmp/app-debug.apk' "$install_args"
if grep -qx -- '--' <<<"$install_args"; then
  fail "install args must not carry --"
fi
push_android_package_installed 'package:/data/app/~~x==/com.snacklist.app-y==/base.apk' ||
  fail "pm path with a package line should count as installed"
if push_android_package_installed ''; then
  fail "empty pm path should not count as installed"
fi
if grep -qx -- '-g' <<<"$install_args"; then
  fail "install must not grant permissions"
fi

[[ $failures -eq 0 ]] || exit 1
echo "push-android-e2e-test: ok"
