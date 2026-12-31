"""Exercise cached sound exports without the private recording sessions."""

import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch
from zipfile import ZipFile

import auditions
import dampen


class PublishTest(unittest.TestCase):
    def test_stale_auditions_leave_player_untouched(self):
        items = [{"num": f"{n:02}"} for n in range(1, 18)]
        for ink in (False, True):
            with self.subTest(ink=ink), tempfile.TemporaryDirectory() as work:
                out = Path(work)
                (out / "work").mkdir()
                (out / "work/data.json").write_text(json.dumps({"items": items}))
                player = out / "listen.html"
                player.write_text("previous player")
                with patch.object(auditions, "INK" if ink else "OUT", out):
                    with self.assertRaisesRegex(ValueError, "Rebuild"):
                        auditions.publish(ink)
                self.assertEqual(player.read_text(), "previous player")
                self.assertFalse(list(out.glob("*.zip")))

    def test_review_pack_includes_only_selected_recordings(self):
        with tempfile.TemporaryDirectory() as work:
            out = Path(work)
            keys = [f"{n:02}" for n in range(1, 16) if n != 9] + ["09F", "09T", "17"]
            chosen = {
                key: {"file": f"wav/{key}/{key}.wav", "hits": [0.1], "lead": 10}
                for key in keys
            }
            chosen["17"]["file"] = "wav/17/17-DW.wav"
            takes = [(dampen.BASE, "Original", Path(chosen["09T"]["file"]), None)]
            for code, name, *_ in dampen.TRIALS:
                takes.append((f"09T-T10-{code}", name, Path(f"wav/09T/{code}.wav"), None))
            wavs = {o["file"] for o in chosen.values()} | {str(t[2]) for t in takes}
            for suffix in ("", "-A", "-B", "-C", "-D", "-E"):
                wavs.update(f"keystrokes/T10{suffix}-{k}.wav" for k in (1, 2))
            stale = {"wav/17/17-unused.wav", "keystrokes/unused.wav"}
            files = {"cue-sheet.csv", "placements.csv", "T10-comparison.mp3", "T10-with-F8.mp4"}
            for name in wavs | stale | files:
                (out / name).parent.mkdir(parents=True, exist_ok=True)
                (out / name).write_bytes(b"fixture")
            shot = {"file": "clip.mp4", "video": "", "time": 1.8}
            pack = out / "sound-09.zip"
            with patch.object(dampen, "OUT", out), patch.object(dampen, "ff", return_value=b"poster"):
                dampen.publish(chosen, takes, shot)
                with ZipFile(pack) as archive:
                    self.assertCountEqual([n for n in archive.namelist() if n.endswith(".wav")], wavs)
                previous = pack.read_bytes()
                (out / chosen["17"]["file"]).unlink()
                with self.assertRaises(FileNotFoundError):
                    dampen.publish(chosen, takes, shot)
                self.assertEqual(pack.read_bytes(), previous)


if __name__ == "__main__":
    unittest.main()
