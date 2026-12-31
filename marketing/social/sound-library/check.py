"""Verify the cue sheet, PCM assets, A/V sync, sign-off and offline packs."""

import csv
import json
import subprocess
import zipfile

import numpy as np

from build import DEWDROP, FPS, OUT, SIGNATURE, WORK
from catalog import CATALOG
from sounds import R, decode


def inspect(path):
    return json.loads(
        subprocess.check_output(
            [
                "ffprobe",
                "-v",
                "error",
                "-show_streams",
                "-of",
                "json",
                path,
            ]
        )
    )["streams"]


def movie(path, duration, size):
    streams = {s["codec_type"]: s for s in inspect(path)}
    video, audio = streams["video"], streams["audio"]
    assert (video["width"], video["height"]) == size, path
    assert video["codec_name"] == "h264" and audio["codec_name"] == "aac", path
    assert video["avg_frame_rate"] == f"{FPS}/1", path
    assert int(video["nb_frames"]) == round(duration * FPS), path
    assert abs(float(audio["duration"]) - duration) < 0.025, path
    assert int(audio["sample_rate"]) == R and audio["channels"] == 2, path
    return decode(path)


def main():
    data = json.loads((WORK / "data.json").read_text())
    html = (OUT / "listen.html").read_text()
    assert "LIBRARY_DATA" not in html and (WORK / "data.json").read_text() in html
    with (OUT / "cue-sheet.csv").open(encoding="utf-8-sig") as file:
        rows = list(csv.DictReader(file))
    assert len(rows) == sum(len(c.shots) for c in CATALOG)
    assert len(data["items"]) == len(CATALOG) <= 20
    assert len({c.slug for c in CATALOG}) == len(CATALOG)
    reels = []
    count = 0
    for i, (cue, item) in enumerate(zip(CATALOG, data["items"]), 1):
        key = f"{i:02}-{cue.slug}"
        assert item["id"] == key and len(item["shots"]) == len(cue.shots)
        wav = OUT / "wav" / (key + ".wav")
        (track,) = inspect(wav)
        assert (
            track["codec_name"] == "pcm_s24le"
            and int(track["sample_rate"]) == R
            and track["channels"] == 2
        ), wav
        samples = decode(wav)
        assert 0.01 < np.max(abs(samples)) < 0.999, wav
        if cue.slug == "signature":
            assert wav.read_bytes() == SIGNATURE.read_bytes()
            assert item["lead"] == 0.128
        for j, (shot, cut) in enumerate(zip(cue.shots, item["shots"]), 1):
            row = rows[count]
            count += 1
            assert (
                row["WAV"] == wav.name
                and row["Clip"] == cut["file"]
                and cut["video"]
                and item["audio"]
            )
            assert int(row["Anchor ms into WAV"]) == round(1000 * item["lead"])
            clip = OUT / "clips" / cut["file"]
            actual = movie(clip, shot.duration, (1080, 1350))
            expected = np.zeros((round(shot.duration * R), 2))
            for k, at in enumerate(shot.contacts):
                start = round((at - shot.start - item["lead"]) * R)
                assert 0 <= start and start + len(samples) <= len(expected), clip
                expected[start : start + len(samples)] += samples * (0.83 if k else 1)
            # Check the final AAC signal against the sample placed on its contact.
            assert (
                np.corrcoef(expected[:, 0], actual[: len(expected), 0])[0, 1] > 0.95
            ), clip
            if j == 1:
                reels.append(expected)
    target = np.concatenate(reels)
    for name in ["watch", "scored"]:
        audio = movie(OUT / (name + ".mp4"), len(target) / R, (720, 1080))
        assert np.max(abs(audio)) < 0.99
        if name == "watch":
            assert np.corrcoef(target[:, 0], audio[: len(target), 0])[0, 1] > 0.95
    for pack, ext, total in [
        ("sounds", "wav", len(CATALOG)),
        ("review", "html", 1),
        ("player", "html", 1),
        ("clips", "mp4", len(rows)),
    ]:
        with zipfile.ZipFile(OUT / ("snacklist-" + pack + ".zip")) as z:
            assert z.testzip() is None
            if pack == "sounds":
                assert z.read("wav/17-signature.wav") == SIGNATURE.read_bytes()
                for name in ("dewdrop-4x5.mp4", "dewdrop-9x16.mp4", "dewdrop.mov", "dewdrop.mid"):
                    assert z.read("brand/" + name) == (DEWDROP / name).read_bytes()
            assert sum(p.endswith("." + ext) for p in z.namelist()) == total
            assert z.read("GUIDE.md") == (OUT / "GUIDE.md").read_bytes()
    print(
        f"{len(CATALOG)} sounds, {count} examples, two {len(target) / R:g} s reels and four ZIPs verified."
    )


if __name__ == "__main__":
    main()
