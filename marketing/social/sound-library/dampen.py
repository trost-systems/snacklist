"""Publish the selected sound library and keep the Cherry Blue comparison available."""

import argparse
import csv
import json
import shutil
import zipfile
from pathlib import Path

import numpy as np
from auditions import INK, actions, b64, balance, slug, weighted
from build import SIGNATURE, reel_picture, require_dewdrop, signature_item
from sounds import R, decode, encode, ff, n
from variations import ROOT, ms, ramp

HERE = Path(__file__).resolve().parent
SOURCE = ROOT / "sound-08"
OUT = ROOT / "sound-09"
WORK = OUT / "work"
PICKS = {"04-G", "09F-F8", "09T-T10", "10-F", "11-F", "12-F", "13-I"}
BASE = "09T-T10"
SELECTED = BASE + "-B"
# Code, name, key-up trim, attack trim and EQ at the frequencies below (all dB).
BANDS = [0, 600, 1200, 1800, 2600, 3600, 5200, 8500, 14000, 24000]
TRIALS = [
    ("A", "Slight trim", 1.5, 0.3, [0, 0, 0, 0, 0.3, 0.9, 2, 3.5, 4, 4]),
    ("B", "Soft release", 4, 0.8, [0, 0, 0, 0.2, 0.8, 2, 4, 6, 7.5, 7.5]),
    ("C", "Rounded press", 5.5, 1.7, [0, 0, 0.2, 0.7, 2, 4, 7.5, 10, 11, 11]),
    ("D", "Soft touch", 8, 2.6, [0, 0, 0.7, 2, 4.5, 8, 12, 15, 16, 16]),
    ("E", "Felt", 11, 3.5, [0, 0.2, 1.8, 4.5, 8.5, 13, 18, 21, 22, 22]),
]


def soften(x, key, release, attack, curve):
    # Same gain and phase for both channels. Pad the filter beyond the tails.
    size = 1 << (len(x) + 4096).bit_length()
    f = np.fft.rfftfreq(size, 1 / R)
    gain = 10 ** (-np.interp(f, BANDS, curve) / 20)
    spectrum = np.fft.rfft(x, size, axis=0)
    y = np.fft.irfft(spectrum * gain[:, None], size, axis=0)[: len(x)]
    t = np.arange(len(x)) * 1000 / R
    # These are two different recorded keystrokes with different key-up times.
    loss = release * ramp((t - (91 if key == 0 else 48)) / 12)
    loss += attack * np.exp(-0.5 * ((t - 22) / 4.5) ** 2)
    envelope = ramp(t / 1.6) * ramp((t[-1] - t) / 4)
    y *= (envelope * 10 ** (-loss / 20))[:, None]
    return balance(y, weighted(x))


def save_wav(x, path):
    encode(x, "-c:a", "pcm_s24le", path)
    assert np.max(abs(decode(path) - x)) < 2e-7


def brightness(x):
    power = abs(np.fft.rfft(x, axis=0)) ** 2
    hz = np.fft.rfftfreq(len(x), 1 / R)
    return 10 * np.log10(power[hz > 5000].sum() / power.sum())


def build_keys(original, path):
    strokes = OUT / "keystrokes"
    strokes.mkdir(exist_ok=True)
    raw = []
    for k in (1, 2):
        name = f"T10-{k}.wav"
        shutil.copyfile(SOURCE / "keystrokes" / name, strokes / name)
        raw.append(decode(strokes / name))
    gap = np.zeros((ms(300) - len(raw[0]), 2))
    assert np.array_equal(np.concatenate([raw[0], gap, raw[1]]), original)
    takes = [(BASE, "Original", path, original)]
    for code, name, *shape in TRIALS:
        keys = [soften(x, k, *shape) for k, x in enumerate(raw)]
        for k, x in enumerate(keys):
            assert abs(weighted(x) - weighted(raw[k])) < 0.01
            assert np.max(abs(x)) < 0.8
            save_wav(x, strokes / f"T10-{code}-{k + 1}.wav")
        y = np.concatenate([keys[0], gap, keys[1]])
        uid = f"{BASE}-{code}"
        edit = path.with_name(f"{uid}-{slug(name)}.wav")
        save_wav(y, OUT / edit)
        assert brightness(y) < brightness(takes[-1][-1])
        takes.append((uid, name, edit, decode(OUT / edit)))
    listen = np.zeros((ms(950 * len(takes)), 2))
    for k, (uid, name, file, y) in enumerate(takes):
        at = ms(90 + k * 950)
        listen[at : at + len(y)] = y
        print(
            uid,
            name,
            "weighted / treble fraction / peak dB",
            np.round([weighted(y), brightness(y), 20 * np.log10(abs(y).max())], 2),
        )
    encode(listen, "-b:a", "224k", OUT / "T10-comparison.mp3")
    return takes


def collect():
    WORK.mkdir(exist_ok=True, parents=True)
    data = json.loads((SOURCE / "work/data.json").read_text())
    require_dewdrop(data, SOURCE)
    chosen = {
        o["key"]: o
        for o in data["sounds"].values()
        if o["status"] == "Current" or o["uid"] in PICKS
    }
    assert len(chosen) == 17 and PICKS <= {o["uid"] for o in chosen.values()}
    bank = {}
    for key, o in chosen.items():
        path = OUT / o["file"]
        path.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(SOURCE / o["file"], path)
        bank[key] = decode(path)
    takes = build_keys(bank["09T"], Path(chosen["09T"]["file"]))
    return chosen, bank, takes, data["scenes"]["09"][0]


def start(o):
    return n(o["hits"][0]) - ms(o["lead"])


def render(name, shots, chosen):
    # Reuse the same picture and contact timing as Review 8, including the
    # quiet pre-roll before each tap. The two digits share a single pair WAV.
    mix, checks, items, labels = [], [], [], []
    offset = 0
    for item, label, tracks in shots:
        items.append(item)
        labels.append(label)
        y = np.zeros((n(item["shots"][0]["time"]), 2))
        for key, x in tracks:
            o = chosen[key]
            for i, t in enumerate(o["hits"]):
                pos = n(t) - ms(o["lead"])
                assert 0 <= pos <= len(y) - len(x)
                cue = x * (0.92 if i else 1)
                y[pos : pos + len(cue)] += cue
                checks.append((offset + pos, cue))
        assert np.max(abs(y)) < 0.92
        mix.append(y)
        offset += len(y)
    picture = WORK / (name + "-picture.mp4")
    reel_picture(items, labels, picture, WORK / (name + ".txt"))
    movie = OUT / (name + ".mp4")
    encode(
        np.concatenate(mix),
        "-i",
        picture,
        "-map",
        "1:v:0",
        "-map",
        "0:a:0",
        "-c:v",
        "copy",
        "-c:a",
        "aac",
        "-b:a",
        "224k",
        "-movflags",
        "+faststart",
        movie,
    )
    actual = decode(movie)
    assert abs(len(actual) - offset) < 1024
    correlations = [
        np.corrcoef(actual[pos : pos + len(x), 0], x[:, 0])[0, 1] for pos, x in checks
    ]
    assert min(correlations) > 0.97
    print(
        name,
        len(shots),
        "shots,",
        offset / R,
        "s, minimum audio correlation",
        round(min(correlations), 4),
    )


def movies(chosen, bank, takes):
    items = [*actions(json.loads((INK / "work/data.json").read_text())), signature_item()]
    current = []
    comparison = []
    for item in items:
        key = item["num"]
        if key == "16":
            continue
        if key == "09":
            item["name"] = "Focus and type"
            for uid, name, _, x in takes:
                code = uid.split("-", 1)[1]
                comparison.append(
                    (
                        item,
                        f"F8  +  {code}    ·    {name}",
                        [("09F", bank["09F"]), ("09T", x)],
                    )
                )
                if uid == SELECTED:
                    current.append(comparison[-1])
        else:
            o = chosen[key]
            current.append((item, o["uid"] + "   ·   " + o["name"], [(key, bank[key])]))
    assert len(current) == 16
    render("T10-with-F8", comparison, chosen)
    render("current-picks", current, chosen)


def sheets(chosen, takes):
    keep = {o["uid"] for o in chosen.values()}
    for sheet, column in [("cue-sheet.csv", "ID"), ("placements.csv", "Sound")]:
        with (SOURCE / sheet).open(encoding="utf-8-sig", newline="") as src:
            rows = [row for row in csv.DictReader(src) if row[column] in keep]
        assert {row[column] for row in rows} == keep
        rows.sort(key=lambda r: r[column])
        with (OUT / sheet).open("w", encoding="utf-8-sig", newline="") as dest:
            w = csv.DictWriter(dest, fieldnames=rows[0].keys())
            w.writeheader()
            for row in rows:
                typing = row[column] == BASE
                if column == "ID":
                    row["Status"] = "Reference" if typing else "Current"
                w.writerow(row)
                if typing:
                    for uid, name, path, _ in takes[1:]:
                        alt = {**row, column: uid}
                        if column == "ID":
                            alt.update(
                                Status="Current" if uid == SELECTED else "Alternate",
                                Take="Cherry Blue · " + name,
                                File=str(path),
                            )
                        w.writerow(alt)


def approved_pack():
    """Keep the editor download free of alternate takes and review media."""
    folder = OUT / "approved"
    folder.mkdir(exist_ok=True)
    files = []
    with (OUT / "cue-sheet.csv").open(encoding="utf-8-sig", newline="") as src:
        cues = [row for row in csv.DictReader(src) if row["Status"] == "Current"]
    logo = [row for row in cues if row["ID"].startswith("17-")]
    if ([row["ID"] for row in logo] != ["17-DW"]
            or (OUT / logo[0]["File"]).read_bytes() != SIGNATURE.read_bytes()):
        raise ValueError("Rebuild the selection with the approved Dewdrop mix")
    ids = {row["ID"] for row in cues}
    assert len(ids) == len(cues) == 17 and SELECTED in ids and BASE not in ids
    with (OUT / "placements.csv").open(encoding="utf-8-sig", newline="") as src:
        placements = [row for row in csv.DictReader(src) if row["Sound"] in ids]
    assert {row["Sound"] for row in placements} == ids
    for filename, rows in [("cue-sheet.csv", cues), ("placements.csv", placements)]:
        with (folder / filename).open("w", encoding="utf-8-sig", newline="") as dest:
            w = csv.DictWriter(dest, fieldnames=rows[0].keys())
            w.writeheader()
            w.writerows(rows)
        files.append(filename)
    keys = [f"keystrokes/{SELECTED.split('-', 1)[1]}-{k}.wav" for k in (1, 2)]
    for filename in [row["File"] for row in cues] + keys:
        target = folder / filename
        target.parent.mkdir(exist_ok=True, parents=True)
        shutil.copyfile(OUT / filename, target)
        files.append(filename)
    shutil.copyfile(HERE / "APPROVED.md", folder / "README.md")
    files.append("README.md")
    archive = OUT / "Snacklist-sounds.zip"
    with zipfile.ZipFile(archive, "w", compression=zipfile.ZIP_DEFLATED) as z:
        for filename in files:
            z.write(folder / filename, filename)
    with zipfile.ZipFile(archive) as z:
        assert z.testzip() is None and len(z.namelist()) == len(files)
    print(
        len(cues), "approved cues,", len(placements), "placements and two separate keys"
    )


def publish(chosen, takes, shot):
    poster = ff(
        "-ss",
        "1.1",
        "-i",
        ROOT / "sound-library/clips" / shot["file"],
        "-frames:v",
        "1",
        "-c:v",
        "png",
        "-f",
        "image2pipe",
        "-",
    )
    data = {
        "poster": b64(poster),
        "video": shot["video"],
        "duration": shot["time"],
        "focus": b64((OUT / chosen["09F"]["file"]).read_bytes()),
        "focusAt": start(chosen["09F"]) / R,
        "typeAt": start(chosen["09T"]) / R,
        "takes": [
            {
                "code": uid.split("-")[-1],
                "name": name,
                "wav": b64((OUT / path).read_bytes()),
            }
            for uid, name, path, _ in takes
        ],
    }
    template = (HERE / "dampen.html").read_text()
    assert template.count("PANEL_DATA") == 1
    (OUT / "listen.html").write_text(
        template.replace(
            "PANEL_DATA", json.dumps(data, ensure_ascii=False, separators=(",", ":"))
        )
    )
    for file in ("DAMPEN.md", "KEYBOARDS.md"):
        shutil.copyfile(HERE / file, OUT / file)
    # The original typing pair is both a chosen cue and the first comparison take.
    wavs = {o["file"] for o in chosen.values()} | {str(path) for _, _, path, _ in takes}
    keys = {
        f"keystrokes/{uid.split('-', 1)[1]}-{k}.wav" for uid, *_ in takes for k in (1, 2)
    }
    if len(wavs) != 22 or len(keys) != 12:
        raise ValueError("Expected 22 review WAVs and 12 keystrokes")
    files = [
        "listen.html",
        "DAMPEN.md",
        "KEYBOARDS.md",
        "cue-sheet.csv",
        "placements.csv",
        "T10-comparison.mp3",
        "T10-with-F8.mp4",
        *sorted(wavs),
        *sorted(keys),
    ]
    for path in files:
        if not (OUT / path).is_file():
            raise FileNotFoundError(OUT / path)
    archive = OUT / "sound-09.zip"
    with zipfile.ZipFile(archive, "w", compression=zipfile.ZIP_DEFLATED) as z:
        for path in files:
            z.write(OUT / path, path)
    with zipfile.ZipFile(archive) as z:
        assert z.testzip() is None and z.namelist() == files
    print("Review pack", archive.stat().st_size, "bytes")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--publish-only", action="store_true", help="Reuse previously encoded films"
    )
    args = parser.parse_args()
    chosen, bank, takes, shot = collect()
    assert start(chosen["09F"]) == 5072 and start(chosen["09T"]) == 25120
    sheets(chosen, takes)
    if not args.publish_only:
        movies(chosen, bank, takes)
    publish(chosen, takes, shot)
    approved_pack()


if __name__ == "__main__":
    main()
