"""Pack the next sound review, its picture reel and a short audio comparison."""

import argparse
import csv
import hashlib
import json
import shutil
import zipfile
from pathlib import Path

import focus
import numpy as np
from auditions import INK, actions, b64, slug, weighted
from build import SIGNATURE, reel_picture, require_dewdrop, signature_item
from retakes import FACTORY, LEVEL, OUT, make, old
from sounds import R, decode, encode, n
from variations import ms

VERSION = 7
HERE = Path(__file__).parent
WORK = OUT / "work"
CHOSEN = {"01": "G1", "02": "C", "05": "A", "07": "A", "08": "A", "14": "A", "17": "DW"}
ORIGINALS = {"03": ["B", "E"], "06": ["A"], "15": ["D"]}
SUGGEST = {
    "03": "B2",
    "06": "A2",
    "09F": "F2",
    "09T": "T3",
    "10": "A",
    "11": "A",
    "12": "A",
    "13": "A",
    "15": "D",
}
TITLES = {"09F": "Focus the field", "09T": "Type a digit", "17": "Logo sound"}
TIPS = {
    "03": "Three softer versions of B and two of E. Compare each with its original.",
    "06": "Same lift as 06A, with the opening click removed.",
    "09F": "Choose the first touch. Mix it with a typing sound to hear both.",
    "09T": "One sound per digit. Mix it with your field choice to enter 12.",
    "10": "From a telephone cradle to the record key on a tape deck.",
    "11": "Try a send sound with the matching reply from 12.",
    "12": "Hear each answer after its matching send sound from 11.",
    "13": "Five short accents at the end of the zoom. No swishes.",
    "15": "A and B are single sweeps. C, D and E turn back at three speeds.",
    "17": "Use Dewdrop once, with its mix starting on frame zero.",
}
# These are source frames in the 30 fps quantity clip, not approximations.
FIELD = [5 / 30]
TYPE = [16 / 30, 25 / 30]


def catalog():
    source = json.loads((INK / "work/data.json").read_text())
    source["items"] = [*actions(source), signature_item()]
    pages, scenes, sounds, bank, sheet = {}, {}, {}, {}, []
    sprite = []
    cursor = 0
    rows = []

    def add_panel(key):
        num = key[:2]
        item = source["items"][int(num) - 1]
        scenes[num] = item["shots"]
        title = TITLES.get(key, item["name"])
        panel = {
            "key": key,
            "title": title,
            "num": num,
            "gain": item["gain"],
            "musicAt": item["musicAt"],
            "tip": TIPS.get(key, "Carried forward from the last round."),
            "options": [],
            "refs": [],
            "fixed": key in CHOSEN,
        }
        pages[key] = panel
        taps = (
            FIELD
            if key == "09F"
            else TYPE
            if key == "09T"
            else item["shots"][0]["hits"]
        )
        # In review 8 the second recorded key lives in the same WAV as the
        # first. Their 300 ms spacing is the exact interval on the picture.
        if VERSION == 8 and key == "09T":
            taps = TYPE[:1]
        folder = OUT / "wav" / (key + "-" + slug(title))
        folder.mkdir(exist_ok=True, parents=True)

        def add(label, name, lead, master, status, source_name):
            nonlocal cursor
            uid = key + "-" + label + ("-old" if status == "Reference" else "")
            path = folder / (uid + "-" + slug(name) + ".wav")
            if isinstance(master, Path):
                shutil.copyfile(master, path)
            else:
                encode(master, "-c:a", "pcm_s24le", path)
            y = decode(path)
            length = round(len(y) * 1000 / R)
            assert len(y) == ms(length) and np.max(abs(y)) < 0.86
            assert np.max(abs(y[0])) < 0.002 and np.max(abs(y[-1])) < 0.002, uid
            if key in LEVEL and status == "New":
                assert abs(weighted(y) - LEVEL[key]) < 0.01
            shape = np.abs(y).max(axis=1)
            bars = [
                round(85 * (max(a) / shape.max()) ** 0.55) + 3
                for a in np.array_split(shape, 60)
            ]
            pad = np.zeros((ms(36), 2))
            sprite.extend((pad, y))
            cursor += len(pad)
            sounds[uid] = {
                "uid": uid,
                "label": label,
                "name": name,
                "key": key,
                "status": status,
                "lead": lead,
                "length": length,
                "start": cursor,
                "bars": bars,
                "hits": taps,
                "file": str(path.relative_to(OUT)),
            }
            bank[uid] = y
            cursor += len(y)
            panel["refs" if status == "Reference" else "options"].append(uid)
            rows.append(
                [
                    uid,
                    status,
                    title,
                    name,
                    lead,
                    length,
                    item["gain"] or "",
                    source_name,
                    str(path.relative_to(OUT)),
                ]
            )
            for shot in scenes[num]:
                for t in taps if num == "09" else shot["hits"]:
                    at = n(t) - ms(lead)
                    assert 0 <= at and at + len(y) <= n(shot["time"]), uid
                    sheet.append(
                        [
                            uid,
                            shot["file"],
                            shot["label"],
                            round(t, 6),
                            at,
                            round(at / R, 6),
                        ]
                    )

        if key == "17":
            add("DW", "Dewdrop", round(item["lead"] * 1000), SIGNATURE, "Current", SIGNATURE.name)
            return
        if key in FACTORY:
            for label, s, y in make(key):
                add(label, s.name, s.lead, y, "New", ", ".join(sorted(s.sources)))
        for label in ([CHOSEN[key]] if key in CHOSEN else []) + ORIGINALS.get(key, []):
            if VERSION == 8:
                master, opt = (
                    focus.prior("10", "E")
                    if label == "10E"
                    else focus.prior(key, label)
                )
                add(
                    label,
                    opt["name"],
                    opt["lead"],
                    master,
                    "Current"
                    if key in CHOSEN and CHOSEN[key] == label
                    else "Reference",
                    master.name,
                )
                continue
            opt = next(o for o in item["options"] if o["letter"] == label)
            master = old(num + label)
            add(
                label,
                opt["title"],
                opt["lead"],
                master,
                "Current" if key in CHOSEN and CHOSEN[key] == label else "Reference",
                master.name,
            )

    for key in [*FACTORY, *CHOSEN]:
        add_panel(key)

    assert len({hashlib.sha256(y.tobytes()).digest() for y in bank.values()}) == len(
        bank
    )
    assert len([o for o in sounds.values() if o["status"] == "New"]) == (
        35 if VERSION == 8 else 41
    )
    flac = WORK / "sounds.flac"
    encode(np.concatenate(sprite), "-sample_fmt", "s16", "-compression_level", 8, flac)
    samples = decode(flac)
    for uid, y in bank.items():
        start = sounds[uid]["start"]
        assert np.max(abs(samples[start : start + len(y)] - y)) < 0.0001, uid
    for name, header, body in [
        (
            "cue-sheet",
            [
                "ID",
                "Status",
                "Action",
                "Take",
                "Anchor ms",
                "Duration ms",
                "App trim dB",
                "Source",
                "File",
            ],
            rows,
        ),
        (
            "placements",
            [
                "Sound",
                "Scene",
                "Picture",
                "Contact s",
                "Start sample at 48 kHz",
                "Start s",
            ],
            sheet,
        ),
    ]:
        with (OUT / (name + ".csv")).open(
            "w", encoding="utf-8-sig", newline=""
        ) as file:
            csv.writer(file).writerows([header, *body])
    data = {
        "pages": pages,
        "order": list(pages),
        "scenes": scenes,
        "sounds": sounds,
        "audio": b64(flac.read_bytes()),
        "bed": source["bed"],
        "version": VERSION,
    }
    if VERSION == 8:
        data["excerpts"] = focus.excerpts()
        for j, spec in enumerate(focus.BOARDS):
            take = bank["09T-" + spec["code"]]
            for k, frame in enumerate([16, 25]):
                x = focus.cut(j, k)
                a = ms(k * 300)
                assert np.max(abs(take[a : a + len(x)] - x)) < 2e-7
                assert n(TYPE[0]) + a == n(frame / 30)
                path = OUT / "keystrokes" / (spec["code"] + "-" + str(k + 1) + ".wav")
                path.parent.mkdir(exist_ok=True)
                encode(x, "-c:a", "pcm_s24le", path)
    (WORK / "data.json").write_text(
        json.dumps(data, ensure_ascii=False, separators=(",", ":"))
    )
    print(len(sounds), "sounds and", len(sheet), "placements checked")
    return data, bank, source


def short_list(data, bank, source):
    cuts, labels, mix, checks = [], [], [], []
    offset = 0
    for item in source["items"]:
        k = item["num"]
        if k == "16" or (VERSION == 7 and k == "04"):
            continue
        if k == "09":
            ids = ["09F-" + SUGGEST["09F"], "09T-" + SUGGEST["09T"]]
            label = "Focus " + SUGGEST["09F"] + "    +    Type " + SUGGEST["09T"]
            item["name"] = "Focus and type"
        else:
            ids = [k + "-" + {**CHOSEN, **SUGGEST}[k]]
            option = data["sounds"][ids[0]]
            label = option["label"] + "   ·   " + option["name"]
        cuts.append(item)
        labels.append(("Current" if k in CHOSEN else "Try") + "    /    " + label)
        sample = np.zeros((n(item["shots"][0]["time"]), 2))
        for uid in ids:
            option = data["sounds"][uid]
            for i, t in enumerate(option["hits"]):
                at = n(t) - ms(option["lead"])
                wav = bank[uid] * (0.92 if i else 1)
                sample[at : at + len(wav)] += wav
                checks.append((offset + at, wav))
        offset += len(sample)
        mix.append(sample)
    video = WORK / "reel.mp4"
    reel_picture(cuts, labels, video, WORK / "reel.txt")
    movie = OUT / "shortlist.mp4"
    encode(
        np.concatenate(mix),
        "-i",
        video,
        "-map",
        "1:v:0",
        "-map",
        "0:a:0",
        "-c:v",
        "copy",
        "-c:a",
        "aac",
        "-b:a",
        "208k",
        "-movflags",
        "+faststart",
        movie,
    )
    actual = decode(movie)
    assert abs(len(actual) - offset) < 1024
    for at, wav in checks:
        assert np.corrcoef(actual[at : at + len(wav), 0], wav[:, 0])[0, 1] > 0.97
    print(len(cuts), "scenes,", len(checks), "contacts,", offset / R, "seconds")


def audio_comparison(data, bank):
    # Include the parent take before its edits and keep the messages in pairs.
    groups = [
        ("03 B then B1 B2 B3", ["03-B-old", "03-B1", "03-B2", "03-B3"]),
        ("03 E then E1 E2", ["03-E-old", "03-E1", "03-E2"]),
        ("05A, old 06A, clean 06A2", ["05-A", "06-A-old", "06-A2"]),
        (
            "09 focus and two digits, pairs 1 to 5",
            [("09F-F" + i, "09T-T" + i) for i in "12345"],
        ),
        ("10 listen A to E", data["pages"]["10"]["options"]),
        (
            "11 then 12 in pairs A to E",
            [k + "-" + i for i in "ABCDE" for k in ("11", "12")],
        ),
        ("13 highlight A to E", data["pages"]["13"]["options"]),
        ("15 original D, then A to E", ["15-D-old", *data["pages"]["15"]["options"]]),
        ("17 Dewdrop", ["17-DW"]),
    ]
    if VERSION == 8:
        groups = focus.groups(data)
    blocks = []
    chapters = []
    duration = 0
    for title, ids in groups:
        chapters.append(f"{duration / R:05.2f} s    {title}")
        for i, uid in enumerate(ids):
            if isinstance(uid, tuple):
                x = np.zeros((ms(1280), 2))
                for u in uid:
                    o = data["sounds"][u]
                    for hit in o["hits"]:
                        at = n(hit) - ms(o["lead"])
                        x[at : at + len(bank[u])] += bank[u]
            else:
                y = bank[uid]
                gap = (
                    540
                    if uid.startswith("12-")
                    else 275
                    if uid.startswith("11-")
                    else 355
                )
                x = np.zeros((max(ms(775), len(y) + ms(gap)) + ms(64), 2))
                x[ms(64) : ms(64) + len(y)] = y
            blocks.append(x)
            duration += len(x)
        blocks.append(np.zeros((ms(460), 2)))
        duration += ms(460)
    (OUT / "chapters.txt").write_text("\n".join(chapters) + "\n")
    encode(np.concatenate(blocks), "-b:a", "224k", OUT / "hear-the-edits.mp3")
    assert abs(len(decode(OUT / "hear-the-edits.mp3")) - duration) < ms(10)


def publish():
    css = (HERE / "compare.html").read_text().split("<style>")[1].split("</style>")[0]
    content = (HERE / "workbench.html").read_text().replace("/* SHARED */", css)
    raw = (WORK / "data.json").read_text()
    require_dewdrop(json.loads(raw), OUT)
    assert content.count("PANEL_DATA") == 1
    (OUT / "listen.html").write_text(content.replace("PANEL_DATA", raw))
    files = [o["file"] for o in json.loads(raw)["sounds"].values()]
    if VERSION == 8:
        files += [
            str(p.relative_to(OUT)) for p in sorted((OUT / "keystrokes").glob("T*.wav"))
        ]
    for name, parts in [
        (f"review-{VERSION}", ["listen.html"]),
        (f"review-{VERSION}-wavs", files),
    ]:
        path = OUT / (name + ".zip")
        with zipfile.ZipFile(path, "w", zipfile.ZIP_DEFLATED) as z:
            for file in ["cue-sheet.csv", "placements.csv", "chapters.txt", *parts]:
                z.write(OUT / file, file)
            z.write(HERE / ("FOCUS.md" if VERSION == 8 else "RETAKES.md"), "README.md")
            if VERSION == 8:
                z.write(HERE / "keyboards.json", "keyboards.json")
                z.write(HERE / "KEYBOARDS.md", "KEYBOARDS.md")
        with zipfile.ZipFile(path) as z:
            assert z.testzip() is None and len(z.namelist()) == len(parts) + (
                6 if VERSION == 8 else 4
            )
        print(name, path.stat().st_size)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--publish-only", action="store_true")
    parser.add_argument("--media-only", action="store_true")
    parser.add_argument(
        "--focus", action="store_true", help="Review 8, including recorded keystrokes"
    )
    args = parser.parse_args()
    if args.focus:
        VERSION = 8
        OUT, WORK = focus.OUT, focus.OUT / "work"
        CHOSEN, ORIGINALS, SUGGEST = focus.CHOSEN, focus.ORIGINALS, focus.SUGGEST
        TIPS, FACTORY, LEVEL, make = focus.TIPS, focus.FACTORY, focus.LEVEL, focus.make
    WORK.mkdir(exist_ok=True, parents=True)
    if not args.publish_only:
        data, bank, source = catalog()
        audio_comparison(data, bank)
        short_list(data, bank, source)
    if not args.media_only:
        publish()
