"""Drive the real debug app on an isolated Android emulator. Requires only adb."""
import pathlib
import re
import subprocess
import sys
import time
import xml.etree.ElementTree as ET

STARTUP_SECONDS = 30
serial = sys.argv[1]
evidence = pathlib.Path(sys.argv[2])
if not re.fullmatch(r'emulator-\d+', serial):
    raise SystemExit('Refusing to drive anything except the disposable emulator')


def adb(*args, timeout=30):
    return subprocess.check_output(['adb', '-s', serial, *args], timeout=timeout)


def check_health():
    # A crash before pidof or an ANR followed by recovery must still fail.
    # Never print logcat text from the app in a public job.
    events = adb('logcat', '-b', 'events', '-d', '-v', 'brief', '-s',
                 'am_anr', 'am_crash', 'am_proc_died')
    for line in events.splitlines():
        event = re.search(rb'/(am_anr|am_crash|am_proc_died)\b', line)
        if event and b'com.snacklist.app' in line:
            raise SystemExit('Android recorded ' + event[1].decode() + ' for Snacklist')


def app_pid(*, before_launch=False):
    try:
        value = adb('shell', 'pidof', 'com.snacklist.app').strip()
    except subprocess.CalledProcessError as error:
        if before_launch and error.returncode == 1 and error.output == b'':
            return None
        value = b''
    if not value.isdigit():
        check_health()
        raise SystemExit('Missing or ambiguous Snacklist process')
    return value


def cold_start():
    failure = None
    try:
        launch = adb('shell', 'am', 'start', '-W', '-n', 'com.snacklist.app/.MainActivity', timeout=STARTUP_SECONDS)
    except (subprocess.CalledProcessError, subprocess.TimeoutExpired) as error:
        failure = type(error).__name__
        launch = error.output or b''
    (evidence / 'launch.txt').write_bytes(launch)
    print(launch.decode(errors='replace').strip(), flush=True)
    lines = launch.splitlines()
    fields = [line for line in lines if line.startswith((b'Status:', b'LaunchState:', b'Activity:'))]
    activity = b'Activity: com.snacklist.app/.MainActivity'
    if not failure and fields == [b'Status: ok', b'LaunchState: COLD', activity]:
        return False
    # API 34 can stop waiting after ~10s while a debug app is still drawing
    # its first frame. Only this specific response permits checking the same
    # launch against the system event log. Never relaunch or reset the clock.
    if (not failure and fields == [b'Status: timeout', b'LaunchState: UNKNOWN (-1)', activity]
            and lines[-1] == b'Complete' and re.fullmatch(rb'WaitTime: \d+', lines[-2])):
        return True
    check_health()
    raise SystemExit('Expected a successful cold launch of Snacklist (' +
                     (failure or 'unexpected Android result') + ')')


def verify_delayed_launch(pid):
    check_health()
    # Only the disposable emulator's system records count. Require exactly
    # one new process and one first frame of the requested activity.
    events = adb('logcat', '-b', 'events', '-d', '-v', 'brief', '-s',
                 'am_proc_start', 'wm_activity_launch_time')
    starts = re.findall(rb'/am_proc_start\b.*?\[0,(\d+),\d+,com\.snacklist\.app,', events)
    frames = re.findall(rb'/wm_activity_launch_time\b.*?\[0,\d+,com\.snacklist\.app/\.MainActivity,(\d+)\]', events)
    if starts != [pid] or len(frames) != 1:
        raise SystemExit(f'Invalid cold launch evidence: {len(starts)} starts, '
                         f'PID matched={starts == [pid]}, {len(frames)} first frames')
    if not 0 < int(frames[0]) <= STARTUP_SECONDS * 1000:
        raise SystemExit(f'Late or invalid first frame in cold launch evidence: {int(frames[0])} ms')
    print('Confirmed one cold launch after Activity Manager stopped waiting. First frame (ms):',
          int(frames[0]), flush=True)


def wait_for(label, name, tap=False, deadline=None):
    if deadline is None:
        deadline = time.monotonic() + 90
    while time.monotonic() < deadline:
        try:
            adb('shell', 'rm', '-f', '/sdcard/snacklist-check.xml')
            adb('shell', 'uiautomator', 'dump', '/sdcard/snacklist-check.xml')
            xml = adb('exec-out', 'cat', '/sdcard/snacklist-check.xml')
            root = ET.fromstring(xml)
        except (ET.ParseError, subprocess.SubprocessError):
            continue
        if app_pid() != pid:
            raise SystemExit('App restarted during the journey')
        observed = time.monotonic()
        if observed > deadline:
            break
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
            return observed
    check_health()
    raise SystemExit('Missing Android control before deadline: ' + label)


deadline = time.monotonic() + 180
adb('wait-for-device', timeout=150)
while (adb('shell', 'getprop', 'sys.boot_completed').strip() != b'1' or
       adb('shell', 'am', 'get-started-user-state', '0').strip() != b'RUNNING_UNLOCKED'):
    if time.monotonic() > deadline:
        raise SystemExit('Emulator did not finish booting and unlocking')
    time.sleep(1)
if adb('emu', 'avd', 'name').decode().splitlines()[0] != sys.argv[3]:
    raise SystemExit('Emulator identity changed')
if (adb('shell', 'wm', 'size').strip() != b'Physical size: 716x1464' or
        adb('shell', 'wm', 'density').strip() != b'Physical density: 320'):
    raise SystemExit('Incorrect emulator viewport')
adb('shell', 'input', 'keyevent', 'KEYCODE_WAKEUP')
adb('shell', 'wm', 'dismiss-keyguard')
apk = 'app/build/app/outputs/flutter-apk/app-debug.apk'
if b'Success' not in adb('install', apk, timeout=120):
    raise SystemExit('APK not installed')
# sys.boot_completed can be true while Android is still unlocking. Drain
# outstanding boot and installation broadcasts before timing a single start.
adb('shell', 'am', 'wait-for-broadcast-barrier', timeout=90)
print('Emulator unlocked, APK installed and broadcasts drained', flush=True)
if app_pid(before_launch=True) is not None:
    raise SystemExit('Snacklist was already running before the cold launch')
started = time.monotonic()
verify_events = cold_start()
pid = app_pid()
visible = wait_for('Update Snacklist', 'required', deadline=started + STARTUP_SECONDS)
print('Update screen observed (ms):', round((visible - started) * 1000), flush=True)
if verify_events:
    verify_delayed_launch(pid)
wait_for('Try again', 'retry', tap=True)
wait_for('I already have an account', 'welcome', tap=True)
wait_for('Email me a sign-in link', 'login')
check_health()
if adb('logcat', '-b', 'crash', '-d', '--pid=' + pid.decode()).strip():
    raise SystemExit('Crash buffer is not empty')
print('Android update, recovery, welcome and sign-in passed.')
