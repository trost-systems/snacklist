#!/usr/bin/env python3
"""Operator for scripts/push-android-e2e.sh on a CI runner (push-android-e2e.yml).

The e2e script never signs in and waits for keywords. This operator answers them:
- signed-in, signed-in-again, signed-in-refuse: writes the next prepared session of the
  synthetic Push-Test account into the app's own session store (debug APK, run-as), restarts
  the app and waits for the list's tab bar;
- sent: waits until a com.snacklist.app notification is posted (the Engineering Lead adds an
  item as the synthetic Push-Adder during the approved send window).
It also takes a screenshot at every PASS, FAIL and keyword line.

Sessions come from a file (mode 600) with {"sessions": [...]}; each holds an access token only
(no refresh token), minted on the operator's box for at most one hour. No token, e-mail or
session is printed or written outside the app's private storage.

Usage: push-android-e2e-operator.py <script log> <keyword file> <sessions file> <out dir>
"""
import json
import os
import re
import subprocess
import sys
import time
from xml.etree import ElementTree as ET

PKG = "com.snacklist.app"
SERIAL = os.environ.get("ADB_SERIAL", "emulator-5554")
PROJECT_REF = os.environ.get("SUPABASE_PROJECT_REF", "jdwqrallbpdbshrdhenk")
PREF_KEY = f"flutter.sb-{PROJECT_REF}-auth-token"
PREFS = "shared_prefs/FlutterSharedPreferences.xml"
SENT_TIMEOUT = int(os.environ.get("PUSH_SENT_TIMEOUT", "660"))
CONSENT_TITLE = "Darf Snacklist Nutzungsdaten erfassen?"


def now():
    return time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())


class Operator:
    def __init__(self, log_path, keyword_path, sessions_path, out_dir):
        self.log_path = log_path
        self.keyword_path = keyword_path
        self.out_dir = out_dir
        os.makedirs(os.path.join(out_dir, "screens"), exist_ok=True)
        with open(sessions_path, encoding="utf-8") as handle:
            self.sessions = list(json.load(handle)["sessions"])
        self.shot = 0
        self.events = open(os.path.join(out_dir, "operator.log"), "a", encoding="utf-8")

    def note(self, text):
        line = f"{now()} {text}"
        print(f"operator: {line}", flush=True)
        self.events.write(line + "\n")
        self.events.flush()

    def adb(self, *args, data=None, timeout=60):
        try:
            return subprocess.run(
                ["adb", "-s", SERIAL, *args],
                input=data,
                capture_output=True,
                timeout=timeout,
            )
        except subprocess.TimeoutExpired:
            return subprocess.CompletedProcess(args, 124, b"", b"")

    def screenshot(self, label):
        self.shot += 1
        slug = re.sub(r"[^a-z0-9]+", "-", label.lower()).strip("-")[:60]
        path = os.path.join(self.out_dir, "screens", f"{self.shot:02d}-{slug}.png")
        result = self.adb("exec-out", "screencap", "-p", timeout=30)
        if result.returncode == 0 and result.stdout.startswith(b"\x89PNG"):
            with open(path, "wb") as handle:
                handle.write(result.stdout)
            self.note(f"screenshot {os.path.basename(path)}")

    def ui(self):
        result = self.adb("exec-out", "uiautomator", "dump", "/dev/tty", timeout=30)
        return result.stdout.decode("utf-8", "replace")

    def tap(self, xml, label, last=False):
        start = xml.find("<hierarchy")
        end = xml.rfind("</hierarchy>")
        if start < 0 or end < 0:
            return False
        try:
            root = ET.fromstring(xml[start : end + len("</hierarchy>")])
        except ET.ParseError:
            return False
        found = []
        for node in root.iter("node"):
            values = [node.attrib.get("text", ""), node.attrib.get("content-desc", "")]
            values += [value.split("\n", 1)[0] for value in values]
            if label not in values:
                continue
            nums = [int(n) for n in re.findall(r"\d+", node.attrib.get("bounds", ""))]
            if len(nums) == 4:
                found.append(((nums[0] + nums[2]) // 2, (nums[1] + nums[3]) // 2))
        if not found:
            return False
        x, y = found[-1] if last else found[0]
        self.adb("shell", "input", "tap", str(x), str(y))
        return True

    def tap_label(self, label, last=False):
        for _ in range(6):
            if self.tap(self.ui(), label, last):
                time.sleep(2)
                return True
            self.adb("shell", "input", "swipe", "540", "1700", "540", "900", "300")
            time.sleep(1)
        return False

    def german(self):
        """The device speaks English when -change-locale did not take: pick Deutsch in the
        app (More > Settings > Language), a device setting that survives sign-outs."""
        self.note("app is in English; picking Deutsch under More > Settings > Language")
        ok = (
            self.tap_label("More")
            and self.tap_label("Settings")
            and self.tap_label("Language", last=True)
            and self.tap_label("Deutsch")
        )
        for _ in range(2):
            self.adb("shell", "input", "keyevent", "KEYCODE_BACK")
            time.sleep(1)
        self.note(f"language picked={'yes' if ok else 'no'}")
        return ok

    def inject(self, session):
        self.adb("shell", "am", "force-stop", PKG)
        current = self.adb("exec-out", "run-as", PKG, "cat", PREFS)
        root = None
        if current.returncode == 0 and b"<map" in current.stdout:
            try:
                root = ET.fromstring(current.stdout)
            except ET.ParseError:
                root = None
        if root is None:
            root = ET.Element("map")
        for node in list(root):
            if node.attrib.get("name") == PREF_KEY:
                root.remove(node)
        entry = ET.SubElement(root, "string", {"name": PREF_KEY})
        entry.text = json.dumps(session, separators=(",", ":"))
        data = b"<?xml version='1.0' encoding='utf-8' standalone='yes' ?>\n" + ET.tostring(root)
        self.adb("shell", "run-as", PKG, "mkdir", "-p", "shared_prefs")
        self.adb("exec-in", f"run-as {PKG} sh -c 'cat > {PREFS}'", data=data)
        check = self.adb("exec-out", "run-as", PKG, "cat", PREFS)
        stored = PREF_KEY.encode() in check.stdout
        self.note(f"session stored={'yes' if stored else 'no'}")
        self.adb("shell", "am", "start", "-n", f"{PKG}/.MainActivity")
        return stored

    def settle(self):
        for _ in range(60):
            xml = self.ui()
            if CONSENT_TITLE in xml:
                self.note("analytics consent asked; answering Nicht erlauben")
                self.tap(xml, "Nicht erlauben")
            elif "May Snacklist collect usage data?" in xml:
                self.note("analytics consent asked; answering Don't allow")
                self.tap(xml, "Don't allow")
            elif '"Jetzt nicht' in xml:
                self.tap(xml, "Jetzt nicht")
            elif '"Not now' in xml:
                self.tap(xml, "Not now")
            elif re.search(r'(text|content-desc)="Mehr', xml):
                return True
            elif re.search(r'(text|content-desc)="More', xml):
                self.german()
            time.sleep(2)
        return False

    def answer(self, word):
        with open(self.keyword_path, "a", encoding="utf-8") as handle:
            handle.write(word + "\n")
        self.note(f"keyword {word}")

    def sign_in(self, word):
        if not self.sessions:
            self.note(f"no session left for {word}")
            return
        session = self.sessions.pop(0)
        if not self.inject(session):
            return
        if self.settle():
            self.screenshot(f"{word} list")
            self.answer(word)
        else:
            self.screenshot(f"{word} not settled")
            self.note(f"{word}: tab bar did not show")

    def wait_push(self):
        self.note(f"waiting for a {PKG} notification (up to {SENT_TIMEOUT}s)")
        start = time.time()
        while time.time() - start < SENT_TIMEOUT:
            dump = self.adb("shell", "dumpsys", "notification", "--noredact", timeout=30)
            if f"pkg={PKG}".encode() in dump.stdout:
                self.note(f"notification posted after {int(time.time() - start)}s")
                time.sleep(2)
                self.adb("shell", "cmd", "statusbar", "expand-notifications")
                time.sleep(2)
                self.screenshot("push arrived shade")
                self.adb("shell", "cmd", "statusbar", "collapse")
                time.sleep(1)
                self.answer("sent")
                return
            time.sleep(5)
        self.note("no notification before the timeout")

    def run(self):
        offset = 0
        while True:
            if not os.path.exists(self.log_path):
                time.sleep(1)
                continue
            with open(self.log_path, encoding="utf-8", errors="replace") as handle:
                handle.seek(offset)
                chunk = handle.read()
                offset = handle.tell()
            for line in chunk.splitlines():
                match = re.search(r"waiting keyword=(\S+)", line)
                if match:
                    word = match.group(1)
                    self.screenshot(f"wait {word}")
                    if word == "sent":
                        self.wait_push()
                    else:
                        self.sign_in(word)
                elif line.startswith(("PASS", "FAIL")):
                    self.screenshot(line[:60])
                if line.startswith("evidence file="):
                    self.note("script finished")
                    return
            time.sleep(1)


if __name__ == "__main__":
    if len(sys.argv) != 5:
        print(__doc__, file=sys.stderr)
        sys.exit(2)
    Operator(*sys.argv[1:]).run()
