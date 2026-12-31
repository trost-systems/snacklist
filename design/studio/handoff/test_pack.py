"""Small regression tests. No source artwork, browser or release access needed."""

import base64
import errno
import gzip
import io
import json
import shutil
import stat
import subprocess
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch
from zipfile import ZipFile, ZipInfo

from inventory import PLATFORM_SOURCES, archive, check_library, check_platform_sources, check_products, digest, exact, sprig
from inventory import DEWDROP, check_dewdrop
from pack import LAST, PASTE, check_sprig_name, film_names, movie_info, publish, write_zip


def sample(items):
    result = io.BytesIO()
    with ZipFile(result, "w") as bundle:
        for path, data in items:
            bundle.writestr(path, data)
    return result.getvalue()


class HandoffTest(unittest.TestCase):
    def test_bad_paths_and_collisions(self):
        for bad in ("../escape.svg", "/root.svg", "folder/../../secret", "a\\b", "C:/file", ".hidden", "a//b"):
            with self.subTest(path=bad), self.assertRaises(ValueError):
                archive(sample([(bad, b"x")]))
        for bad in ("LOGO.svg", "logo.svg/alias.png"):
            with self.subTest(path=bad), self.assertRaises(ValueError):
                archive(sample([("logo.svg", b"x"), (bad, b"y")]))
        link = ZipInfo("alias")
        link.external_attr = (stat.S_IFLNK | 0o777) << 16
        with self.assertRaises(ValueError):
            archive(sample([(link, b"../elsewhere")]))

    def test_selected_cuts(self):
        names = sprig()
        self.assertIn("lettering/sprig/horizontal-small-reverse.svg", names)
        self.assertTrue(DEWDROP <= names)
        self.assertIn("proofs/controls/pickle-light-colour-en-1.png", names)
        self.assertFalse(any("dinner" in path for path in names))
        with self.assertRaisesRegex(ValueError, "unexpected"):
            exact(names | {"lettering/market/horizontal-full.svg"}, names, "Identity")
        self.assertEqual(len(set(film_names(LAST))), 4)
        self.assertEqual(len(set(film_names(PASTE))), 6)

    def test_versioned_product_name_and_bytes(self):
        sums = b"0" * 64 + b"  Index.csv\n"
        data = sample([("Index.csv", b"changed"), ("SHA256SUMS", sums)])
        base = "Snacklist-Product-Illustrations"
        with self.assertRaisesRegex(ValueError, "versioned"):
            check_products(base + ".zip", data)
        with self.assertRaisesRegex(ValueError, "filename"):
            check_products(base + "-0000000000000000.zip", data)
        with self.assertRaisesRegex(ValueError, "files"):
            check_products(base + "-" + digest(sums)[:16] + ".zip", data)

    def test_same_count_different_drawing(self):
        catalogue = {"drawings": {"oil": "a"}}
        packed = base64.b64encode(gzip.compress(json.dumps(catalogue).encode()))
        page = b',study.art.bag,"' + packed + b'");'
        check_library(page, catalogue["drawings"], "en")
        with self.assertRaisesRegex(ValueError, "kitchen artwork"):
            check_library(page, {"oil": "b"}, "de")

    def test_sprig_revision_and_platform_references(self):
        checksum = digest(b"the selected Sprig archive")
        name = f"Snacklist-Sprig-{checksum[:16]}.zip"
        check_sprig_name(name, checksum)
        with self.assertRaisesRegex(ValueError, "SHA-256"):
            check_sprig_name(name, digest(b"changed"))
        art = {path: path.encode() for path in PLATFORM_SOURCES}
        references = {path: digest(data) for path, data in art.items()}
        check_platform_sources(references, art, True)
        legacy = dict.fromkeys(art, "")
        check_platform_sources(legacy, art, False)
        with self.assertRaisesRegex(ValueError, "Stale Platform source"):
            check_platform_sources(dict.fromkeys(art), art, False)
        with self.assertRaisesRegex(ValueError, "Stale Platform source"):
            check_platform_sources(legacy, art, True)
        key = "lettering/symbol/avatar-512.png"
        for value in ("", digest(b"previous artwork")):
            for require_sources in (False, True):
                with self.subTest(value=value, require_sources=require_sources), self.assertRaisesRegex(ValueError, "avatar-512"):
                    check_platform_sources({**references, key: value}, art, require_sources)
        references.pop(key)
        with self.assertRaisesRegex(ValueError, "Missing"):
            check_platform_sources(references, art, True)

    def test_dewdrop_kit_rejects_stale_media(self):
        root = Path(__file__).resolve().parents[2] / "brand/market"
        media = {name: (root / name).read_bytes() for name in DEWDROP}
        check_dewdrop(media)
        for name in media:
            with self.subTest(name=name), self.assertRaisesRegex(ValueError, "Refresh"):
                check_dewdrop({**media, name: b"stale"})

    @unittest.skipUnless(shutil.which("ffprobe"), "requires ffprobe")
    def test_only_delivery_mp4s_contain_the_jingle(self):
        root = Path(__file__).resolve().parents[2] / "brand/market"
        for suffix, height, tracks in [("-4x5.mp4", 1350, 1), ("-9x16.mp4", 1920, 1), (".mov", 1080, 0)]:
            name = "dewdrop/dewdrop" + suffix
            info = movie_info("Sprig/" + name, (root / name).read_bytes())
            self.assertEqual(info, {"size": [1080, height], "frames": 72, "fps": 30,
                                    "audioStreams": tracks, "alpha": not tracks})

    def test_audio_is_rejected(self):
        response = {"streams": [{"codec_type": "video"}, {"codec_type": "audio"}]}
        with patch("pack.subprocess.run") as probe:
            probe.return_value.stdout = json.dumps(response)
            with self.assertRaisesRegex(ValueError, "silent"):
                movie_info(LAST + "feed-en.mp4", b"fixture")

    @unittest.skipUnless(shutil.which("ffmpeg") and shutil.which("ffprobe"), "requires FFmpeg")
    def test_campaign_checks_motion_before_the_final_hold(self):
        master = Path(__file__).resolve().parents[2] / "brand/market/dewdrop/dewdrop-4x5.mp4"
        with tempfile.TemporaryDirectory() as work:
            film = Path(work) / "film.mp4"

            def encode(frames, layout, motion):
                # Leave the story on screen through the four transparent lead frames.
                filters = (f"trim=start_frame=4,setpts=PTS-STARTPTS,fps=30,{layout},{motion},"
                           f"tpad=start={frames - 68}")
                subprocess.run([
                    "ffmpeg", "-v", "error", "-y", "-i", master, "-an", "-vf", filters,
                    "-c:v", "libx264", "-preset", "ultrafast", "-crf", "15", film,
                ], check=True)
                return film.read_bytes()

            wide = "crop=1080:1080:exact=1,scale=900:900,pad=1600:900:350:0:color=0xfff8e9"
            for name, count, layout in [(LAST + "feed-en.mp4", 300, "null"), (PASTE + "x-de.mp4", 330, wide)]:
                with self.subTest(name=name):
                    self.assertEqual(movie_info(name, encode(count, layout, "null"))["frames"], count)
                    # Same metadata and final mark, different opening movement.
                    with self.assertRaisesRegex(ValueError, "Dewdrop"):
                        movie_info(name, encode(count, layout, "hflip=enable='lt(n,28)'"))

    def test_zip_bytes_are_stable_and_prior_revisions_survive(self):
        with tempfile.TemporaryDirectory() as work:
            folder = Path(work)
            first = folder / "first"
            second = folder / "second"
            first.mkdir()
            second.mkdir()
            entries = {"readme.md": b"demo", "icons/icon.png": b"art"}
            path = first / "revision.zip"
            other = second / path.name
            write_zip(path, entries)
            write_zip(other, dict(reversed(list(entries.items()))))
            self.assertEqual(path.read_bytes(), other.read_bytes())
            self.assertEqual(archive(path), entries)
            published = publish(path, folder)
            self.assertEqual(publish(other, folder), published)
            other.write_bytes(b"changed")
            with self.assertRaisesRegex(ValueError, "Preserved"):
                publish(other, folder)
            self.assertEqual(published.read_bytes(), path.read_bytes())
            separate = folder / "another"
            separate.mkdir()
            with patch("pack.os.link", side_effect=OSError(errno.EXDEV, "separate temporary volume")):
                copy = publish(path, separate)
                self.assertEqual(copy.read_bytes(), path.read_bytes())
                with self.assertRaisesRegex(ValueError, "Preserved"):
                    publish(other, separate)
                self.assertEqual(copy.read_bytes(), path.read_bytes())


if __name__ == "__main__":
    unittest.main()
