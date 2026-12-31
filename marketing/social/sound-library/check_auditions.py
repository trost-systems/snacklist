"""Verify the comparison player, clean WAVs, MP3 groups and delivery packs."""

import argparse
import base64
import csv
import hashlib
import json
import zipfile

import numpy as np
from auditions import BASE, INK, OUT, weighted
from check import inspect
from sounds import R, decode, n
from variations import ms


def main(ink=False):
    folder = INK if ink else OUT
    work = folder / "work"
    total = 76 if ink else 80
    raw = (work / "data.json").read_text()
    assert raw in (folder / "listen.html").read_text()
    data = json.loads(raw)
    assert base64.b64decode(data["audio"]) == (work / "sounds.flac").read_bytes()
    audio = decode(work / "sounds.flac")
    reel = decode(folder / ("G1-and-75.mp3" if ink else "all-80.mp3"))
    assert np.max(abs(reel)) < 1
    with (folder / "cue-sheet.csv").open(encoding="utf-8-sig") as file:
        rows = list(csv.DictReader(file))
    items = data["items"]
    assert (
        len(items) == 16
        and len(rows) == total
        and sum(len(c["shots"]) for c in items) == 24
    )
    digests = {
        hashlib.sha256(p.read_bytes()).digest() for p in (BASE / "wav").glob("*.wav")
    }
    assert len(digests) == 17
    if ink:
        from ink import MASTER

        assert data["edition"] == "ink"
        assert (
            folder / items[0]["options"][0]["filename"]
        ).read_bytes() == MASTER.read_bytes()
        assert len(data["flow"]) == len(items)
        # Each new take must differ from the old A–E set as well as the earlier references.
        digests.update(
            hashlib.sha256(p.read_bytes()).digest()
            for p in (OUT / "wav").glob("*/*.wav")
        )
    before = len(digests)
    files = []
    groups = []
    for i, cue in enumerate(items):
        expected = ["G1"] if ink and i == 0 else list("ABCDER")
        assert [o["letter"] for o in cue["options"]] == expected
        if ink:
            assert data["flow"][i] in expected and data["flow"][i] != "R"
        groups.append("groups/" + cue["id"] + ".mp3")
        group = decode(folder / groups[-1])
        values = []
        for j, o in enumerate(cue["options"]):
            code = cue["num"] + o["letter"]
            for shot in cue["shots"]:
                for t in shot["hits"]:
                    assert round(t * 1000) >= o["lead"], code
                    assert (
                        round((shot["time"] - t) * 1000) >= o["length"] - o["lead"]
                    ), code
            start = o["start"]
            assert np.max(abs(audio[start - ms(33) : start])) < 0.0001, code
            clip = audio[start : start + ms(o["length"])]
            assert 0.04 < np.max(abs(clip)) < 0.85, code
            values.append(weighted(clip))
            if j == 5:
                continue
            row = rows[len(files)]
            assert code == row["ID"] and row["File"] == o["filename"]
            assert int(row["Anchor ms into WAV"]) == o["lead"]
            assert int(row["Duration ms"]) == o["length"]
            path = folder / o["filename"]
            files.append(o["filename"])
            (track,) = inspect(path)
            assert track["codec_name"] == "pcm_s24le"
            assert int(track["sample_rate"]) == R and track["channels"] == 2
            assert int(track["duration_ts"]) == ms(o["length"])
            digests.add(hashlib.sha256(path.read_bytes()).digest())
            wav = decode(path)
            assert np.max(abs(wav - clip)) < 0.0001, code
            for mix, column in [(group, "Group start s"), (reel, "Reel start s")]:
                at = n(float(row[column]))
                assert (
                    np.corrcoef(wav[:, 0], mix[at : at + len(wav), 0])[0, 1] > 0.95
                ), code
        assert np.ptp(values) < 0.1, (cue["name"], values)
    # The chosen pen and undo are current masters as well as action examples.
    if ink:
        for index, option in [(0, 0), (1, 2)]:
            cue = items[index]
            expected = BASE / "wav" / (cue["id"] + ".wav")
            assert (folder / cue["options"][option]["filename"]).read_bytes() == expected.read_bytes()
    assert len(digests) == before + total - (2 if ink else 0)
    if ink:
        packs = [
            ("G1-and-75-wavs", files),
            ("G1-and-02-12", files[:56]),
            ("ink-13-16", files[56:]),
            ("ink-comparisons", groups),
            ("ink-player", ["listen.html"]),
        ]
    else:
        packs = [
            ("80-wavs", files),
            ("16-comparisons", groups),
            ("sound-player", ["listen.html"]),
            ("01-12", files[:60]),
            ("13-16", files[60:]),
        ]
    for name, filelist in packs:
        path = folder / (("" if ink else "snacklist-") + name + ".zip")
        if name != "80-wavs":
            assert path.stat().st_size < 5 * 1024**2
        with zipfile.ZipFile(path) as z:
            assert z.testzip() is None
            assert set(z.namelist()) == {
                *filelist,
                "README.md",
                "cue-sheet.csv",
                "chapters.txt",
            }
            for file in filelist:
                assert z.read(file) == (folder / file).read_bytes()
    print(
        f"{total} unique WAVs, {15 if ink else 16} references, 24 scene timelines, 16 MP3 groups, one continuous reel and five ZIPs verified."
    )


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--ink", action="store_true")
    main(ink=parser.parse_args().ink)
