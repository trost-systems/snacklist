"""Generate Review 2 or the G1 set. Read the original pictures and sounds without editing them."""

import argparse
import base64
import csv
import json
import re
import shutil
import zipfile
from concurrent.futures import ThreadPoolExecutor
from functools import partial
from pathlib import Path

import numpy as np
from sounds import R, decode, encode, n
from variations import ROOT, compose, ms

HERE = Path(__file__).resolve().parent
BASE = ROOT / "sound-library"
OUT = ROOT / "sound-auditions"
WORK = OUT / "work"
INK = ROOT / "sound-ink"


# Approximate perceived weight for short, isolated sounds. Apply both 48 kHz
# K-weighting stages on a zero-padded signal, then measure the strongest 120 ms.
def weighted(y):
    length = 1 << (len(y) + 4095).bit_length()
    z = np.exp(-2j * np.pi * np.fft.rfftfreq(length))
    shelf = (1.53512485958697 - 2.69169618940638 * z + 1.19839281085285 * z * z) / (
        1 - 1.69065929318241 * z + 0.73248077421585 * z * z
    )
    high = (1 - 2 * z + z * z) / (1 - 1.99004745483398 * z + 0.99007225036621 * z * z)
    x = np.fft.irfft(
        np.fft.rfft(y, length, axis=0) * (shelf * high)[:, None], length, axis=0
    )
    window = ms(120)
    total = np.cumsum(np.pad(np.mean(x * x, axis=1), (1, window)))
    return 10 * np.log10(np.max(total[window:] - total[:-window]) / window)


def balance(x, db):
    y = x * 10 ** ((db - weighted(x)) / 20)
    # Round off only extreme transients, leaving the body at its target level.
    for _ in range(2):
        a = np.abs(y)
        y = np.sign(y) * (
            np.minimum(a, 0.55) + 0.24 * np.tanh(np.maximum(a - 0.55, 0) / 0.24)
        )
        y *= 10 ** ((db - weighted(y)) / 20)
    return y * min(1, 0.81 / np.max(np.abs(y)))


def b64(data):
    return base64.b64encode(data).decode("ascii")


def slug(name):
    return re.sub("[^a-z0-9]+", "-", name.lower()).strip("-")


def segment(job, *, folder=OUT, ink=False):
    index, item = job
    num = item["num"]
    directory = folder / "wav" / item["id"]
    directory.mkdir(exist_ok=True, parents=True)
    sounds = []
    rows = []
    level = {
        "List": -20.8,
        "Controls": -22.7,
        "Messages": -21.8,
        "Editing": -21.8,
    }[item["family"]]
    if num == "14":
        level = -23.1
    if num == "16":
        level = -19.6
    fixed = ink and index == 1
    composer = compose
    if ink:
        from ink import MASTER
        from ink import compose as composer

        level = {
            "List": -23.0,
            "Controls": -24.0,
            "Editing": -22.1,
            "Messages": -22.9,
        }[item["family"]]
        level = {14: -23.6, 16: -20.6}.get(index, level)
    options = []
    for j, (style, sound) in enumerate(composer(index)):
        label = "G1" if fixed else chr(65 + j)
        key = num + label
        name = key + "-" + slug(sound.name) + ".wav"
        wav = directory / name
        if fixed:
            shutil.copyfile(MASTER, wav)
            y = decode(wav)
        else:
            y = balance(sound.finish(), level)
            encode(y, "-c:a", "pcm_s24le", wav)
        options.append(
            {
                "letter": label,
                "style": style,
                "title": sound.name,
                "lead": sound.lead,
                "length": sound.length,
                "filename": str(wav.relative_to(folder)),
            }
        )
        sounds.append(y)
        rows.append(
            [
                key,
                item["name"],
                style,
                sound.name,
                sound.lead,
                sound.length,
                item["gain"] or "",
                str(wav.relative_to(folder)),
                ", ".join(sorted(sound.sources)) or "",
            ]
        )
    # References use audition gain only. Leave their original files untouched.
    if not fixed:
        prev = decode(BASE / "wav" / (item["id"] + ".wav"))
        sounds.append(balance(prev, level))
        options.append(
            {
                "letter": "R",
                "style": "Previous",
                "title": item["timbre"],
                "lead": round(item["lead"] * 1000),
                "length": round(item["length"] * 1000),
            }
        )
    # Fixed spacing within a group lets the listener hear differences in duration.
    beat = 1.67 if num == "16" else 1.03
    group = np.zeros((n(beat * len(rows)), 2))
    for j, s in enumerate(sounds[:5]):
        start = n(j * beat + 0.123)
        group[start : start + len(s)] = s
    encode(group, "-b:a", "224k", folder / "groups" / (item["id"] + ".mp3"))
    for j, row in enumerate(rows):
        row.append(round(j * beat + 0.123, 3))
    item = {
        k: item[k] for k in ["id", "num", "family", "name", "musicAt", "gain", "shots"]
    }
    item["options"] = options
    return item, rows, sounds, group


def actions(data):
    # The brand signature never participates in sound auditions.
    items = [item for item in data["items"] if item["num"] != "17"]
    if [item["num"] for item in items] != [f"{i:02}" for i in range(1, 17)]:
        raise ValueError("Expected action recordings 01 through 16")
    return items


def build(ink=False):
    folder = INK if ink else OUT
    work = folder / "work"
    for path in [folder / "groups", work]:
        path.mkdir(parents=True, exist_ok=True)
    base = json.loads((BASE / "work/data.json").read_text())
    sections = []
    combined = []
    rows = []
    items = []
    sprite = []
    cursor = 0
    elapsed = 0
    # Guard intervals keep samples completely separate even if a decoder resamples.
    guard = np.zeros((ms(36), 2))
    with ThreadPoolExecutor(max_workers=3) as pool:
        for item, lines, parts, group in pool.map(
            partial(segment, folder=folder, ink=ink), enumerate(actions(base), 1)
        ):
            for option, y in zip(item["options"], parts):
                sprite.extend((guard, y))
                cursor += len(guard)
                option["start"] = cursor
                cursor += len(y)
                u = np.abs(y).max(axis=1)
                option["bars"] = [
                    round(85 * (max(a) / u.max()) ** 0.55) + 3
                    for a in np.array_split(u, 66)
                ]
            items.append(item)
            sections.append(
                f"{int(elapsed // 60):02}:{elapsed % 60:05.2f}   {item['num']}   {item['name']}"
            )
            for line in lines:
                line.append(round(line[-1] + elapsed, 3))
            rows.extend(lines)
            combined.extend((group, np.zeros((ms(630), 2))))
            elapsed += len(group) / R + 0.63
    (folder / "chapters.txt").write_text("\n".join(sections) + "\n")
    with (folder / "cue-sheet.csv").open("w", newline="", encoding="utf-8-sig") as file:
        csv.writer(file).writerows(
            [
                [
                    "ID",
                    "Action",
                    "Direction",
                    "Take",
                    "Anchor ms into WAV",
                    "Duration ms",
                    "App trim dB",
                    "File",
                    "Source layers" if ink else "Existing foley layers",
                    "Group start s",
                    "Reel start s",
                ],
                *rows,
            ]
        )
    encode(
        np.concatenate(combined),
        "-b:a",
        "224k",
        folder / ("G1-and-75.mp3" if ink else "all-80.mp3"),
    )
    encode(
        np.concatenate(sprite),
        "-sample_fmt",
        "s16",
        "-compression_level",
        8,
        work / "sounds.flac",
    )
    data = {
        "items": items,
        "audio": b64((work / "sounds.flac").read_bytes()),
        "bed": base["bed"],
    }
    if ink:
        data["edition"] = "ink"
        data["flow"] = [
            "G1",
            "A",
            "A",
            "A",
            "E",
            "E",
            "D",
            "E",
            "A",
            "A",
            "B",
            "B",
            "B",
            "D",
            "B",
            "B",
        ]
    (work / "data.json").write_text(
        json.dumps(data, ensure_ascii=False, separators=(",", ":"))
    )
    print("Rendered", len(rows), "variations at", R, "Hz")


def publish(ink=False):
    folder = INK if ink else OUT
    raw = (folder / "work/data.json").read_text()
    data = json.loads(raw)
    all_items = actions(data)
    if len(all_items) != len(data["items"]):
        raise ValueError("Rebuild the action auditions before packaging")
    files = [o["filename"] for i in all_items for o in i["options"][:5]]
    groups = ["groups/" + item["id"] + ".mp3" for item in all_items]
    page = (HERE / "compare.html").read_text()
    assert page.count("AUDITION_DATA") == 1
    (folder / "listen.html").write_text(page.replace("AUDITION_DATA", raw))
    # The Notion workspace takes 5 MiB per file. Keep a complete local pack
    # and split the shared copies at the boundary between actions and edits.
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
            ("snacklist-80-wavs", files),
            ("snacklist-01-12", files[:60]),
            ("snacklist-13-16", files[60:]),
            ("snacklist-16-comparisons", groups),
            ("snacklist-sound-player", ["listen.html"]),
        ]
    for name, contents in packs:
        with zipfile.ZipFile(
            folder / (name + ".zip"), "w", compression=zipfile.ZIP_DEFLATED
        ) as z:
            for file in ["cue-sheet.csv", "chapters.txt", *contents]:
                z.write(folder / file, file)
            z.write(HERE / ("INK.md" if ink else "AUDITIONS.md"), "README.md")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--publish-only", action="store_true")
    parser.add_argument("--audio-only", action="store_true")
    parser.add_argument(
        "--ink", action="store_true", help="Review 6, using the chosen G1 master"
    )
    args = parser.parse_args()
    if not args.publish_only:
        build(ink=args.ink)
    if not args.audio_only:
        publish(ink=args.ink)
