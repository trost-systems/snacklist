"""Drive the real debug app on an isolated Android emulator. Requires only adb."""
import pathlib
import re
import subprocess
import sys
import time
import xml.etree.ElementTree as ET

serial = sys.argv[1]
evidence = pathlib.Path(sys.argv[2])
if not re.fullmatch(r'emulator-\d+', serial):
    raise SystemExit('Refusing to drive anything except the disposable emulator')


def adb(*args, timeout=30):
    return subprocess.check_output(['adb', '-s', serial, *args], timeout=timeout)


def wait_for(label, name, tap=False):
    deadline = time.monotonic() + 90
    while time.monotonic() < deadline:
        try:
            adb('shell', 'uiautomator', 'dump', '/sdcard/snacklist-check.xml')
            xml = adb('exec-out', 'cat', '/sdcard/snacklist-check.xml')
            root = ET.fromstring(xml)
        except (ET.ParseError, subprocess.SubprocessError):
            continue
        if adb('shell', 'pidof', 'com.snacklist.app').strip() != pid:
            raise SystemExit('App restarted during the journey')
        for node in root.iter('node'):
            if node.get('package') != 'com.snacklist.app' or label not in (
                    node.get('content-desc'), node.get('text')):
                continue
            (evidence / (name + '.xml')).write_bytes(xml)
            (evidence / (name + '.png')).write_bytes(adb('exec-out', 'screencap', '-p'))
            if tap:
                x, y, right, bottom = map(int, re.findall(r'\d+', node.get('bounds')))
                adb('shell', 'input', 'tap', str((x + right) // 2), str((y + bottom) // 2))
            print('Observed', label, flush=True)
            return
    raise SystemExit('Missing Android control: ' + label)


deadline = time.monotonic() + 180
adb('wait-for-device', timeout=150)
while adb('shell', 'getprop', 'sys.boot_completed').strip() != b'1':
    if time.monotonic() > deadline:
        raise SystemExit('Emulator did not boot')
    time.sleep(1)
if adb('emu', 'avd', 'name').decode().splitlines()[0] != sys.argv[3]:
    raise SystemExit('Emulator identity changed')
adb('shell', 'wm', 'size', '1074x2196')
adb('shell', 'wm', 'density', '480')
adb('shell', 'input', 'keyevent', 'KEYCODE_WAKEUP')
adb('shell', 'wm', 'dismiss-keyguard')
apk = 'app/build/app/outputs/flutter-apk/app-debug.apk'
if b'Success' not in adb('install', apk, timeout=120):
    raise SystemExit('APK not installed')
launch = adb('shell', 'am', 'start', '-W', '-n', 'com.snacklist.app/.MainActivity', timeout=60)
if b'Status: ok' not in launch:
    raise SystemExit('Cold launch failed')
(evidence / 'launch.txt').write_bytes(launch)
pid = adb('shell', 'pidof', 'com.snacklist.app').strip()
wait_for('Update Snacklist', 'required')
wait_for('Try again', 'retry', tap=True)
wait_for('I already have an account', 'welcome', tap=True)
wait_for('Email me a sign-in link', 'login')
if adb('logcat', '-b', 'crash', '-d', '--pid=' + pid.decode()).strip():
    raise SystemExit('Crash buffer is not empty')
print('Android update, recovery, welcome and sign-in passed.')
