"""Replay the emulator controller offline, including failures hidden by an eventual UI."""
import contextlib
import io
import pathlib
import runpy
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch

SCRIPT = pathlib.Path(__file__).with_name('android-smoke.py')
COLD = b'Status: ok\nLaunchState: COLD\nActivity: com.snacklist.app/.MainActivity\nTotalTime: 2800\n'
# API 34 Activity Manager stopped waiting before the screen deadline on GitHub Actions.
WAIT_EXPIRED = (b'Starting: Intent { cmp=com.snacklist.app/.MainActivity }\n'
                b'Status: timeout\nLaunchState: UNKNOWN (-1)\n'
                b'Activity: com.snacklist.app/.MainActivity\nWaitTime: 10709\nComplete\n')
PROCESS = b'I/am_proc_start(  504): [0,42,10192,com.snacklist.app,next-top-activity,{com.snacklist.app/com.snacklist.app.MainActivity}]\n'
FRAME = b'I/wm_activity_launch_time(  504): [0,84870500,com.snacklist.app/.MainActivity,15122]\n'
LABELS = ['Update Snacklist', 'Try again', 'I already have an account', 'Email me a sign-in link']


class ColdLaunch(unittest.TestCase):
    def drive(self, launch=COLD, event=b'', restarted=False, delay=1, running=False,
              records=PROCESS + FRAME):
        users = iter([b'RUNNING_UNLOCKING', b'RUNNING_UNLOCKED'])
        labels = iter(LABELS)
        self.calls = []
        self.output = io.StringIO()
        clock = [0]

        def adb(command, timeout):
            self.assertEqual(command[:3], ['adb', '-s', 'emulator-5580'])
            args = ' '.join(command[3:])
            self.calls.append(args)
            if args == 'shell am get-started-user-state 0':
                return next(users)
            if args.startswith('shell am start '):
                if isinstance(launch, Exception):
                    raise launch
                if launch == WAIT_EXPIRED:
                    clock[0] += 10.709
                return launch
            if args.startswith('exec-out cat '):
                clock[0] += delay
                return ('<node package="com.snacklist.app" bounds="[0,0][100,80]" text="' +
                        next(labels) + '"/>').encode()
            if args.startswith('logcat -b events '):
                return records if 'am_proc_start' in args else event
            if args.startswith('shell pidof '):
                if not any(c.startswith('shell am start ') for c in self.calls) and not running:
                    raise subprocess.CalledProcessError(1, command, output=b'')
                return b'43' if restarted and 'shell uiautomator dump /sdcard/snacklist-check.xml' in self.calls else b'42'
            if args.startswith('install '):
                return b'Success'
            return {
                'shell getprop sys.boot_completed': b'1',
                'emu avd name': b'isolate\nOK\n',
                'shell wm size': b'Physical size: 716x1464\n',
                'shell wm density': b'Physical density: 320\n',
            }.get(args, b'')

        with tempfile.TemporaryDirectory() as out, contextlib.redirect_stdout(self.output), \
                patch.object(sys, 'argv', [str(SCRIPT), 'emulator-5580', out, 'isolate']), \
                patch('subprocess.check_output', adb), patch('time.sleep'), \
                patch('time.monotonic', lambda: clock[0]):
            runpy.run_path(str(SCRIPT))
            self.assertEqual((pathlib.Path(out) / 'launch.txt').read_bytes(), launch)

    def test_waits_until_unlocked_and_install_broadcasts_drained(self):
        self.drive(event=b'I/am_anr ( 11): [0,55,another.app,0,unrelated]')
        relevant = [c.split()[2] if c.startswith('shell am ') else 'install'
                    for c in self.calls if c.startswith(('shell am ', 'install '))]
        self.assertEqual(relevant, ['get-started-user-state', 'get-started-user-state',
                                    'install', 'wait-for-broadcast-barrier', 'start'])
        for label in LABELS:
            self.assertIn('Observed ' + label, self.output.getvalue())

    def test_bad_launch_reports_evidence_without_retry(self):
        for result in [b'Status: timeout\nWaitTime: 10011\n', COLD.replace(b'COLD', b'WARM'),
                       WAIT_EXPIRED.replace(b'UNKNOWN (-1)', b'HOT'),
                       WAIT_EXPIRED.replace(b'MainActivity', b'WrongActivity'),
                       COLD.replace(b'MainActivity', b'OtherActivity')]:
            with self.subTest(result=result), self.assertRaisesRegex(SystemExit, 'cold launch'):
                self.drive(launch=result)
            self.assertIn(result.decode().strip(), self.output.getvalue())
            self.assertEqual(sum('am start ' in c for c in self.calls), 1)

    def test_activity_manager_timeout_requires_a_fresh_process_and_the_original_deadline(self):
        self.drive(launch=WAIT_EXPIRED, delay=10)
        self.assertIn('First frame (ms): 15122', self.output.getvalue())
        self.assertIn('Update screen observed (ms): 20709', self.output.getvalue())
        self.assertIn('Observed Email me a sign-in link', self.output.getvalue())
        self.assertEqual(sum('am start ' in c for c in self.calls), 1)
        with self.assertRaisesRegex(SystemExit, 'already running'):
            self.drive(launch=WAIT_EXPIRED, running=True)
        self.assertFalse(any('am start ' in c for c in self.calls))
        with self.assertRaisesRegex(SystemExit, 'deadline'):
            self.drive(launch=WAIT_EXPIRED, delay=20)
        with self.assertRaisesRegex(SystemExit, 'restarted'):
            self.drive(launch=WAIT_EXPIRED, restarted=True)

    def test_timeout_without_independent_cold_launch_proof_fails(self):
        for records in [b'', PROCESS, FRAME, PROCESS + PROCESS + FRAME, PROCESS + FRAME + FRAME,
                        PROCESS.replace(b',42,', b',43,') + FRAME,
                        PROCESS + FRAME.replace(b'MainActivity', b'OtherActivity'),
                        PROCESS + FRAME.replace(b'15122', b'30001')]:
            with self.subTest(records=records), self.assertRaisesRegex(SystemExit, 'launch evidence'):
                self.drive(launch=WAIT_EXPIRED, records=records)
            self.assertNotIn('Observed Try again', self.output.getvalue())

    def test_detects_anr_crash_or_death_even_if_the_journey_recovers(self):
        for launch in (COLD, WAIT_EXPIRED):
            for event in ('am_anr', 'am_crash', 'am_proc_died'):
                with self.subTest(event=event, launch=launch), self.assertRaisesRegex(SystemExit, event):
                    self.drive(launch=launch, event=f'I/{event} ( 11): [0,42,com.snacklist.app,0,private]'.encode())
                self.assertNotIn('private', self.output.getvalue())

    def test_partial_output_is_kept_on_adb_failure(self):
        for error in [subprocess.TimeoutExpired('adb', 30, output=b'WaitTime: 30000'),
                      subprocess.CalledProcessError(1, 'adb', output=b'Error: unavailable')]:
            with self.subTest(error=error), self.assertRaisesRegex(SystemExit, type(error).__name__):
                self.drive(launch=error)
            self.assertIn(error.output.decode(), self.output.getvalue())

    def test_late_screen_or_restarted_process_cannot_pass(self):
        with self.assertRaisesRegex(SystemExit, 'deadline'):
            self.drive(delay=31)
        with self.assertRaisesRegex(SystemExit, 'restarted'):
            self.drive(restarted=True)


if __name__ == '__main__':
    unittest.main()
