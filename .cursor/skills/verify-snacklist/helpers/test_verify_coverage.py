"""Offline regression checks for the verification report."""
import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

import verify_coverage as coverage


class VerificationTests(unittest.TestCase):
    def test_connection_details_are_omitted_from_logs(self):
        for line in ['{"DB_URL":"postgresql://local"}', 'sb_secret_example', 'eyJabc.def.ghi']:
            self.assertEqual(coverage.evidence_line(line), "[local connection details omitted]\n")
        self.assertEqual(coverage.evidence_line("4 passed\n"), "4 passed\n")

    def test_map_and_targets(self):
        names, checks = coverage.inventory()
        self.assertEqual(set(names), {name for targets in checks.values() for name in targets} | {"app-icon", "waitlist"})
        self.assertLessEqual(coverage.LIMITS.keys(), set(names))

    def test_extra_and_duplicate_rows(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            (root / "one.md").touch()
            for index in ("", "- [one](./one.md)\n" * 2, "- [one](./two.md)"):
                (root / "README.md").write_text(index)
                with patch.object(coverage, "FEATURES", root), patch.object(coverage, "CASES", "one - -"):
                    with self.assertRaises(SystemExit):
                        coverage.inventory()

    def test_no_pass_for_skipped_missing_failed_or_flaky_tests(self):
        def spec(name, *attempts):
            return {"file": name, "tests": [{"status": "expected", "results": [{"status": s} for s in attempts]}]}

        data = {"suites": [{"specs": [spec("a", "passed"), spec("b", "passed"), spec("c", "passed")],
                            "suites": [{"specs": [spec("b", "skipped"), spec("c", "failed"),
                                                  spec("d", "failed", "passed"), spec("e")]}]}]}
        self.assertEqual(coverage.spec_statuses(data), {"a": "PASS", "b": "SKIP", "c": "FAIL", "d": "FAIL", "e": "SKIP"})
        self.assertEqual(coverage.spec_statuses({}), {})

    def test_gate_records_missing_specs_and_cleans_up(self):
        calls = []
        rows = []

        def run(cmd, log, cwd=None, env=None):
            calls.append(cmd)
            if env is not None:
                result = {"status": "expected", "results": [{"status": "passed"}]}
                spec = {"file": "a.spec.ts", "tests": [result]}
                Path(env["PLAYWRIGHT_JSON_OUTPUT_FILE"]).write_text(json.dumps({"suites": [{"specs": [spec]}]}))
            return 0

        def record(names, status, layer, log):
            rows.append((names, status, layer))

        with tempfile.TemporaryDirectory() as tmp:
            coverage.gate({"e2e/tests/a.spec.ts": ["one", "two"], "e2e/tests/b.spec.ts": ["three"]},
                          Path(tmp), run, record)
        self.assertIn("--workers=1", calls[0])
        self.assertEqual(calls[-1], ["supabase", "stop"])
        self.assertEqual(rows, [(["one", "two"], "PASS", "a.spec.ts"), (["three"], "BLOCKED", "b.spec.ts")])

    def test_truncated_report_blocks_all_requested_features(self):
        def run(cmd, log, cwd=None, env=None):
            if env is not None:
                Path(env["PLAYWRIGHT_JSON_OUTPUT_FILE"]).write_text('{"suites":')
            return 0

        with tempfile.TemporaryDirectory() as tmp:
            records = []
            rc = coverage.gate({"e2e/tests/a.spec.ts": ["one", "two"]}, Path(tmp), run,
                               lambda *row: records.append(row))
            self.assertEqual(rc, 1)
            self.assertEqual(records[0][:2], (["one", "two"], "BLOCKED"))
            self.assertIn("Cannot read Playwright report", records[0][3].read_text())

    def test_missing_target_fails_before_launch(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            (root / "one.md").touch()
            (root / "README.md").write_text("- [one](./one.md)\n")
            with patch.object(coverage, "FEATURES", root), patch.object(coverage, "CASES", "one missing -"):
                with self.assertRaisesRegex(SystemExit, "Missing test"):
                    coverage.inventory()

    def test_nonpassing_results_set_exit_status(self):
        for status in ("SKIP", "BLOCKED", "FAIL"):
            self.assertTrue(coverage.failed_checks({"one": [(status, "x", "log"), ("PASS", "y", "log")]}))
        self.assertFalse(coverage.failed_checks({"one": [("PASS", "y", "log")], "other": []}))


if __name__ == "__main__":
    unittest.main()
