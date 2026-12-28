#!/usr/bin/env python3
"""Check the map or execute named proof layers. No historical results are reused."""
import argparse
import collections
import json
import os
from pathlib import Path
import re
import subprocess
import sys
import tempfile

HELPERS = Path(__file__).resolve().parent
SKILL = HELPERS.parent
ROOT = SKILL.parents[2]
FEATURES = SKILL / "features"

# Feature, focused Flutter test, Playwright specs. A dash means no test in that layer.
# Multiple features can share a spec. Only a complete passing spec counts.
CASES = """
account-deletion settings/account account
ai-assistants settings/integration_lock mcp-smoke,mcp,public-api
alexa - alexa,alexa-en
app-icon - -
app-links shell/app_links deep-links
categories list/hide_categories list-walk-order
classifier list/category_guess classifier
dictation list/dictation -
display-name session/your_name_screen -
edit-item list/market_editor edit-sheet
feedback feedback/market_feedback feedback-fb4
home-widgets home_widget/widget_payload -
household-add-alert push/household_add_alert -
household-invites household/market_sharing independent-lists
language settings/settings_screen shell-more
learned-order list/learned_order learned-order
list-declutter list/market_shell_header list-header
lists-and-claims list/lists_and_claims club,independent-lists
live-sync list/sync_regressions live-sync
more-help more/more_screen help,shell-more
offline list/offline_replay offline-start
onboarding onboarding/market_first onboarding
premium purchases/entitlements premium-yearly,purchases
privacy-consent analytics/consent_flow analytics
quick-add list/add_sheet_catalog add-sheet
rate-snacklist review/review_prompt -
report-content report/market_report -
shopping-day-reminder settings/shopping_day -
shopping-reminders settings/shopping_reminders -
sign-in session/login_screen auth
siri siri/siri_channel voice
store-apps list/store_app store-apps
stores-walk-order list/market_stores list-walk-order
theme settings/settings_screen theme
tick-and-undo list/tick_undo list
tips tips/tips_page -
usuals list/add_sheet suggestions
waitlist - -
"""
# Separate proof still needed even when the automated check succeeds.
LIMITS = {
    "alexa": "Amazon account linking and spoken commands",
    "ai-assistants": "real assistant client and provider consent",
    "app-icon": "installed launcher appearance",
    "app-links": "installed universal and Android links",
    "dictation": "phone microphone and on-device speech",
    "home-widgets": "installed widget refresh and tap",
    "household-add-alert": "FCM delivery to another phone",
    "premium": "sandbox store purchase and restore",
    "rate-snacklist": "OS-controlled review prompt",
    "report-content": "site submission, stored report and confirmation mail",
    "shopping-day-reminder": "scheduled push on a phone",
    "shopping-reminders": "scheduled push on a phone",
    "siri": "spoken iOS intent and permissions",
    "store-apps": "installed retailer app launch",
    "waitlist": "real mail delivery (the local check uses a stub)",
}


def inventory():
    rows = [line.split() for line in CASES.strip().splitlines()]
    names = [name for name, _, _ in rows]
    files = sorted(p.stem for p in FEATURES.glob("[a-z]*.md"))
    links = re.findall(r"^- \[([^\]]+)\]\(\./([a-z0-9-]+)\.md\)", (FEATURES / "README.md").read_text(), re.M)
    if sorted(names) != files or sorted(links) != [(n, n) for n in files]:
        raise SystemExit(f"Map mismatch. Files: {files}\nRecipes: {sorted(names)}\nIndex: {sorted(links)}")
    checks = collections.defaultdict(list)
    for name, flutter, specs in rows:
        if flutter != "-":
            checks[f"app/test/{flutter}_test.dart"].append(name)
        if specs != "-":
            for spec in specs.split(","):
                checks[f"e2e/tests/{spec}.spec.ts"].append(name)
    for path in checks:
        if not (ROOT / path).is_file():
            raise SystemExit(f"Missing test: {path}")
    return files, checks


def spec_statuses(data):
    """Count every Playwright project, nested describe and retry for a file."""
    found = collections.defaultdict(list)

    def visit(suite):
        for spec in suite.get("specs", []):
            path = Path(spec["file"]).name
            for test in spec["tests"]:
                # A flaky retry and an expected failure both need review.
                attempts = [r["status"] for r in test.get("results", [])]
                if attempts == ["skipped"] or not attempts:
                    status = "SKIP"
                elif attempts == ["passed"] and test["status"] == "expected":
                    status = "PASS"
                else:
                    status = "FAIL"
                found[path].append(status)
        for child in suite.get("suites", []):
            visit(child)

    visit(data)
    return {path: "FAIL" if "FAIL" in states else "SKIP" if "SKIP" in states else "PASS"
            for path, states in found.items()}


def evidence_line(line):
    # Supabase can emit the entire local connection configuration as one JSON line.
    if re.search(r'postgres(?:ql)?://|sb_secret_|eyJ[\w-]+\.[\w-]+\.|"SERVICE_ROLE_KEY"', line):
        return "[local connection details omitted]\n"
    return line


def gate(checks, out, run, record):
    paths = [path for path in checks if path.startswith("e2e/")]
    log = out / "e2e.log"
    results = out / "playwright.json"
    # The four bilingual onboarding captures are opt-in. Include them in an audit.
    shots = out / "screenshots"
    shots.mkdir()
    env = dict(os.environ, PLAYWRIGHT_JSON_OUTPUT_FILE=str(results), SCREENSHOT_DIR=str(shots))
    cmd = ["scripts/verify.sh", "--only", "e2e", "--", "--workers=1",
           "--reporter=list,json", *[path[4:] for path in paths]]
    try:
        rc = run(cmd, log, ROOT, env)
    finally:
        if run(["supabase", "stop"], log):
            record([name for path in paths for name in checks[path]], "BLOCKED", "stack cleanup", log)
    try:
        data = json.loads(results.read_text())
        statuses = spec_statuses(data)
    except (OSError, ValueError, KeyError, TypeError, AttributeError) as error:
        with log.open("a") as stream:
            print(f"Cannot read Playwright report: {error}", file=stream)
        record(sorted({n for path in paths for n in checks[path]}), "BLOCKED", "Playwright report", log)
        return 1
    for path in paths:
        name = Path(path).name
        record(checks[path], statuses.get(name, "BLOCKED"), name, results if data else log)
    if data.get("errors") or (rc and not any(s == "FAIL" for s in statuses.values())):
        record(sorted({n for path in paths for n in checks[path]}), "BLOCKED", "gate", log)
    return rc or int(bool(data.get("errors")))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true", help="validate only (default)")
    parser.add_argument("--local", action="store_true", help="focused Flutter tests and app icon check")
    parser.add_argument("--site", action="store_true", help="local report form tests and waitlist stub browser check")
    parser.add_argument("--e2e", action="store_true", help="run mapped specs through the repository gate")
    parser.add_argument("--spec", action="append", default=[], metavar="NAME",
                        help="restrict --e2e to a mapped spec basename without .spec.ts (repeatable)")
    parser.add_argument("--journeys", nargs="+", metavar="ID", help="fresh demo-familie per journey on your launched instance")
    args = parser.parse_args()
    names, checks = inventory()
    print(f"Map OK: {len(names)} features, {len(checks)} test files", flush=True)
    if args.spec:
        wanted = {f"e2e/tests/{name}.spec.ts" for name in args.spec}
        if not args.e2e or not wanted.issubset(checks):
            parser.error("--spec requires --e2e and mapped spec names")
        checks = {p: ids for p, ids in checks.items() if not p.startswith("e2e/") or p in wanted}
    if not any((args.local, args.site, args.e2e, args.journeys)):
        return 0
    if args.check or (args.e2e and args.journeys):
        parser.error("Use --check alone. Keep gate and launched builds in separate runs.")
    for name in args.journeys or []:
        if name not in names or not (SKILL / f"journeys/{name}.mjs").is_file() or name == "list-declutter":
            parser.error(f"No current direct journey for {name}. See features/{name}.md")
    if args.journeys and len(args.journeys) != len(set(args.journeys)):
        parser.error("Use each journey only once per run")
    if args.e2e or args.journeys:
        config = (ROOT / "supabase/config.toml").read_text()
        project = re.search(r'^project_id = "([^"]+)"', config, re.M)
        port = re.search(r"^port = (\d+)21$", config, re.M)
        if not project or project[1] == "family-groceries" or not port or port[1] == "543":
            parser.error("Use a disposable checkout with a dedicated Supabase project and port block")
        if args.e2e and subprocess.run(["supabase", "status"], cwd=ROOT, stdout=subprocess.DEVNULL,
                                       stderr=subprocess.DEVNULL).returncode == 0:
            parser.error("The e2e gate requires its own stopped stack. Clean up the launched instance first.")
    base = Path(os.environ.get("VH_EVIDENCE_DIR", Path.home() / "snacklist-evidence")).resolve()
    base.mkdir(parents=True, exist_ok=True)
    out = Path(tempfile.mkdtemp(prefix="coverage-", dir=base))
    print(f"Evidence: {out}", flush=True)
    results = {name: [] for name in names}
    revision = subprocess.check_output(["git", "rev-parse", "HEAD"], cwd=ROOT, text=True).strip()

    def report():
        lines = [f"# Snacklist verification at {revision}", "", "Results refer only to the checks named here. Unrun surfaces remain open.", ""]
        counts = collections.Counter()
        for name, runs in results.items():
            counts.update(status for status, _, _ in runs)
            detail = ", ".join(f"[{status} {layer}]({file})" for status, layer, file in runs) or "NOT RUN"
            extra = f" — still needs {LIMITS[name]}" if name in LIMITS else ""
            lines.append(f"- **{name}** {detail}{extra}")
        unrun = sum(not runs for runs in results.values())
        lines += ["", f"Feature checks: {dict(counts)}. Features without a result: {unrun}."]
        (out / "report.md").write_text("\n".join(lines) + "\n")

    def record(features, status, layer, log):
        for feature in features:
            results[feature].append((status, layer, log.name))
        print(status, layer, *features, flush=True)
        report()

    def run(cmd, log, cwd=ROOT, env=None):
        with log.open("a") as stream:
            with subprocess.Popen(cmd, cwd=cwd, env=env, stdout=subprocess.PIPE,
                                  stderr=subprocess.STDOUT, text=True, errors="replace") as process:
                for line in process.stdout:
                    stream.write(evidence_line(line))
                return process.wait()

    report()
    if args.local:
        setup = out / "flutter-setup.log"
        if run(["bash", "-c", 'source scripts/lib.sh && require_ci_flutter && cd app && flutter pub get --enforce-lockfile'], setup):
            record([n for path in checks if path.startswith("app/") for n in checks[path]], "BLOCKED", "Flutter setup", setup)
            return 1
        log = out / "icon.log"
        rc = run(["node", "design/app-icon/build.mjs", "--check"], log)
        record(["app-icon"], "FAIL" if rc else "PASS", "asset check", log)
        for path, features in checks.items():
            if not path.startswith("app/"):
                continue
            log = out / (features[0] + ".log")
            rc = run(["bash", "-c", 'source ../scripts/lib.sh && flutter test --no-pub --reporter=expanded "$1"', "coverage", path[4:]], log, ROOT / "app")
            text = log.read_text()
            status = "FAIL"
            if rc == 0 and re.search(r"\+[1-9]\d*.*All tests passed!", text):
                status = "SKIP" if re.search(r" ~[1-9]\d*", text) else "PASS"
            record(features, status, "Flutter " + path, log)
    if args.site:
        log = out / "waitlist.log"
        env = dict(os.environ, SITE_STAGE="waitlist")
        site = ROOT / "site"
        if run(["npm", "ci"], log, site):
            record(["waitlist", "report-content"], "BLOCKED", "site dependencies", log)
            return 1
        forms = out / "report-form.log"
        rc = run(["node", "--test", "test/report.test.mjs", "test/report-api.test.mjs"], forms, site)
        record(["report-content"], "FAIL" if rc else "PASS", "site form and local proxy", forms)
        cmds = [
            ["npm", "ci", "--prefix", "checks"],
            ["npm", "run", "build"],
            ["node", "checks/waitlist.mjs", "dist", "--port", os.environ.get("VH_PREFIX", "576") + "10",
             "--shots", str(out / "site")],
        ]
        failed = any(run(cmd, log, ROOT / "site", env) for cmd in cmds)
        record(["waitlist"], "FAIL" if failed else "PASS", "stub browser", log)
    if args.e2e:
        return gate(checks, out, run, record) or int(failed_checks(results))
    if args.journeys:
        for name in args.journeys:
            log = out / (name + "-web.log")
            if run([HELPERS / "doctor.sh"], log) or run([HELPERS / "launch.sh", "--fresh"], log):
                record([name], "BLOCKED", "preflight", log)
                break
            rc = run([HELPERS / "drive.sh", name], log)
            record([name], "FAIL" if rc else "PASS", "release web", log)
            if rc and run([HELPERS / "doctor.sh"], log):
                record([name], "BLOCKED", "post-failure health check", log)
                break
    return int(failed_checks(results))


def failed_checks(results):
    return any(status != "PASS" for runs in results.values() for status, _, _ in runs)


if __name__ == "__main__":
    sys.exit(main())
