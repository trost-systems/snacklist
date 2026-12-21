"""Exercise the documented packet with synthetic inputs. No media or accounts needed."""

from contextlib import redirect_stdout
import hashlib
from io import StringIO
import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

import check_release as check


def page(n):
    return f"https://app.notion.com/p/{n:032x}"


class ReleaseTest(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name)
        guide = Path(__file__).resolve().parents[1] / "references/delivery.md"
        example = guide.read_text(encoding="utf-8").split("```json\n")[1].split("```")[0]
        self.data = json.loads(example)
        self.packet = self.root / "release.json"
        self.data["campaign"] = page(1)
        self.caption = "Count varieties.\n\nOne sweet treat 🍪\n"
        (self.root / "rights.md").write_text("Fixture only", encoding="utf-8")
        for field, raw in [("master", b"fixture"), ("caption", self.caption.encode())]:
            item = self.data[field]
            (self.root / item["file"]).write_bytes(raw)
            item["sha256"] = hashlib.sha256(raw).hexdigest()
        self.data["master"].update(bytes=7, drive="https://drive.google.com/file/d/example/view")

        self.rows = []
        self.ledger = {}
        links = {
            "youtube": "https://www.youtube.com/shorts/abcdefghijk",
            "instagram": "https://www.instagram.com/reels/reel/Ab-CD/",
            "tiktok": "https://www.tiktok.com/@shorts/video/1234",
        }
        for n, (channel, tag) in enumerate(check.CHANNELS.items(), 2):
            dest = self.data["destinations"][channel]
            dest["page"] = page(n)
            self.rows.append({
                "Key": dest["key"].replace("_", r"\_"), "url": page(n),
                "Channel": channel, "Campaign": json.dumps([page(1)]), "Stage": "Live",
                "Live URL": links[tag], "date:Published:start": f"2024-03-30T15:0{n}:00Z",
            })
            self.ledger[dest["key"]] = {
                "channel": tag, "account": dest["account"], "language": "en",
                "status": "live", "live_at": f"2024-03-30T16:0{n}:00+01:00", "url": links[tag],
            }
        self.video = dict(codec_type="video", codec_name="h264", width=1080, height=1920,
                          avg_frame_rate="24/1", duration="16.0")
        self.audio = dict(codec_type="audio", codec_name="aac")

    def run_cli(self, *args):
        self.packet.write_text(json.dumps(self.data), encoding="utf-8")
        info = json.dumps({"streams": [self.video, self.audio]})
        out = StringIO()
        with patch("sys.argv", ["check_release.py", str(self.packet), *args]), \
                patch.object(check.subprocess, "check_output", return_value=info), \
                redirect_stdout(out):
            check.main()
        return out.getvalue()

    def test_caption_and_default_summary(self):
        self.assertEqual(self.run_cli("--caption-only"), self.caption)
        self.assertIn("Receipts unchecked", self.run_cli())

    def test_file_changes(self):
        for field in ("caption", "master"):
            path = self.root / self.data[field]["file"]
            original = path.read_bytes()
            path.write_bytes(b"changed")
            with self.subTest(field=field), self.assertRaisesRegex(ValueError, "Checksum"):
                self.run_cli()
            path.write_bytes(original)

    def test_proxy_even_with_a_matching_hash(self):
        self.video.update(width=270, height=480)
        with self.assertRaisesRegex(ValueError, "1080"):
            self.run_cli()

    def test_organic_copy(self):
        self.data["prepared_youtube_title"] = "Follow us for more"
        with self.assertRaisesRegex(ValueError, "organic"):
            self.run_cli()

    def test_file_outside_packet(self):
        self.data["provenance"] = "../" + self.root.name + "/outside"
        (self.root / "outside").symlink_to(Path(__file__).resolve())
        with self.assertRaisesRegex(ValueError, "inside"):
            self.run_cli()

    def test_three_independent_clocks_across_dst(self):
        self.ledger["cut01_instagram"]["url"] = "https://instagram.com/reel/Ab-CD/?ref=share"
        self.rows[0]["Campaign"] = [page(1)]
        rows = self.root / "rows.json"
        ledger = self.root / "ledger.json"
        rows.write_text(json.dumps({"results": self.rows}), encoding="utf-8")
        ledger.write_text(json.dumps(self.ledger), encoding="utf-8")
        summary = self.run_cli("--rows", str(rows), "--ledger", str(ledger))
        for n in (2, 3, 4):
            self.assertIn(f"48h 2024-04-01T17:0{n}:00+02:00", summary)
            self.assertIn(f"7d 2024-04-06T17:0{n}:00+02:00", summary)

    def test_tiktok_processing(self):
        self.rows[-1].update({"Stage": "Submitted", "Live URL": "", "date:Published:start": None})
        with self.assertRaisesRegex(ValueError, "conflicting"):
            check.reconcile(self.data, self.rows, self.ledger)
        del self.ledger["cut01_tiktok"]
        status = check.reconcile(self.data, self.rows, self.ledger)
        self.assertEqual(sum("48h" in line for line in status), 2)
        pending = next(line for line in status if line.startswith("TikTok"))
        self.assertIn("Submitted", pending)
        self.assertNotIn("48h", pending)

    def test_duplicate_or_missing_content(self):
        for rows in (self.rows * 2, self.rows[:-1]):
            with self.assertRaisesRegex(ValueError, "missing or duplicated"):
                check.reconcile(self.data, rows, self.ledger)

    def test_conflicting_receipts(self):
        bad = [
            {"Campaign": [page(9)]}, {"Live URL": ""},
            {"Live URL": "https://instagram.com/other/reel/Ab-CD/"},
            {"Live URL": "https://instagram.com.example.org/reel/Ab-CD/"},
            {"Live URL": "https://instagram.com/reel/ab-cd/"},
            {"date:Published:start": "2024-03-30T15:03:00"},
            {"date:Published:start": "2024-03-30T15:05:00Z"},
        ]
        for change in bad:
            rows = [dict(r, **change) if r["Channel"] == "Instagram" else r for r in self.rows]
            with self.subTest(change=change), self.assertRaises(ValueError):
                check.reconcile(self.data, rows, self.ledger)
        self.ledger["cut01_youtube"]["account"] = "@wrong"
        with self.assertRaisesRegex(ValueError, "no matching"):
            check.reconcile(self.data, self.rows, self.ledger)


if __name__ == "__main__":
    unittest.main()
