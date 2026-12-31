"""Build the portable review, clean effects and reusable cue sheet. No cloud calls."""

import argparse
import base64
import csv
import json
import shutil
import zipfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np
from catalog import CATALOG
from sounds import R, add, adjust, encode, ff, make_bank, n

HERE = Path(__file__).resolve().parent
SOCIAL = HERE.parent
REPO = SOCIAL.parents[1]
OUT = SOCIAL / "out/sound-library"
WORK = OUT / "work"
FPS = 30
DEWDROP = REPO / "design/brand/market/dewdrop"
SIGNATURE = DEWDROP / "dewdrop.wav"
FILM = DEWDROP / "dewdrop-4x5.mp4"


def signature_item():
    """Never repackage an older review cached under the same cue number."""
    item = json.loads((WORK / "data.json").read_text())["items"][-1]
    if (item["num"] != "17" or item["shots"][0]["source"] != FILM.name
            or item["shots"][0]["hits"] != [0.128] or item["lead"] != 0.128
            or (OUT / "wav/17-signature.wav").read_bytes() != SIGNATURE.read_bytes()):
        raise ValueError("Rebuild the library from the Dewdrop masters before packaging")
    return item


def require_dewdrop(data, folder):
    """Refuse cached reviews with a different signature or an alternate mix."""
    options = [sound for sound in data["sounds"].values() if sound["key"] == "17"]
    if ([s["uid"] for s in options] != ["17-DW"]
            or (folder / options[0]["file"]).read_bytes() != SIGNATURE.read_bytes()):
        raise ValueError("Rebuild the sound review with Dewdrop")


def sources(royal):
    site = REPO / "site/public/media"
    f = {key: next(royal.glob(key + "-*.mp4")) for key in ("02", "03", "05")}
    f["pilot"] = royal / "cooperative-quest-handoff.mp4"
    for k, name in [
        ("add", "add-tick"),
        ("sync", "household-sync"),
        ("voice", "voice-add"),
    ]:
        f[k] = site / (name + "-en-compact.mp4")
    for k, name in [("camp", "camping"), ("call", "call-eryn"), ("yogurt", "yogurt")]:
        f[k] = SOCIAL / "out/dewdrop-cuts" / (name + "-feed.mp4")
    f["logo"] = FILM
    return f


def b64(buf):
    return base64.b64encode(buf).decode("ascii")


def part(shot, sample, lead):
    y = np.zeros((n(shot.duration), 2))
    for j, at in enumerate(shot.contacts):
        add(y, at - shot.start - lead, sample, 0.83 if j else 1)
    return y


def backing(music):
    # Fixed bed for A/B assessments. Preserve stereo width and keep one clear space
    # for the close. This excerpt has neither dialogue nor the film's baked effects.
    y = music["03"].copy()
    y[: n(0.11)] *= np.linspace(0, 1, n(0.11))[:, None]
    return adjust(y, -18.9, -6)


def scored(cue, shot, y, bed):
    if cue.slug == "signature":
        return y
    t = np.arange(len(y)) / R
    g = np.ones_like(t)
    for at in shot.contacts:
        g *= np.interp(
            t - (at - shot.start), [-0.23, -0.09, 0.075, 0.29], [1, 0.49, 0.49, 1]
        )
    bg = bed[: len(y)]
    if cue is CATALOG[-2]:
        g *= np.clip((shot.duration - t) / 0.4, 0, 1)
    return y + bg * g[:, None]


def film(args):
    cue, shot, key, source, sample, lead, bed = args
    y = part(shot, sample, lead)
    dry = WORK / (key + ".wav")
    encode(y, "-c:a", "pcm_s24le", dry)
    # Convert the footage once, with presentation time zero at the cut.
    path = OUT / "clips" / (key + ".mp4")
    pic = WORK / (key + "-screen.mp4")
    stamp = max(
        Path(__file__).stat().st_mtime,
        source.stat().st_mtime,
        (HERE / "catalog.py").stat().st_mtime,
        (HERE / "sounds.py").stat().st_mtime,
        (WORK / "studio.npz").stat().st_mtime,
        SIGNATURE.stat().st_mtime,
    )
    if not path.exists() or path.stat().st_mtime < stamp:
        ff(
            "-ss",
            shot.start,
            "-i",
            source,
            "-i",
            dry,
            "-map",
            "0:v:0",
            "-map",
            "1:a:0",
            "-t",
            shot.duration,
            "-vf",
            "setpts=PTS-STARTPTS,fps=30,scale=1080:1350:flags=lanczos,setsar=1,format=yuv420p",
            "-c:v",
            "libx264",
            "-preset",
            "veryfast",
            "-threads",
            3,
            "-crf",
            "16",
            "-c:a",
            "aac",
            "-b:a",
            "224k",
            "-movflags",
            "+faststart",
            path,
        )
    if not pic.exists() or pic.stat().st_mtime < path.stat().st_mtime:
        ff(
            "-i",
            path,
            "-an",
            "-vf",
            "scale=416:520:flags=lanczos",
            "-c:v",
            "libx264",
            "-threads",
            3,
            "-preset",
            "fast",
            "-crf",
            "22",
            "-movflags",
            "+faststart",
            pic,
        )
    if key.endswith("-1"):
        encode(
            scored(cue, shot, y, bed), "-c:a", "pcm_s24le", WORK / (key + "-music.wav")
        )
    return {
        "label": shot.label,
        "source": source.name,
        "start": shot.start,
        "time": shot.duration,
        "hits": [round(t - shot.start, 3) for t in shot.contacts],
        "file": key + ".mp4",
        "video": b64(pic.read_bytes()),
    }


def reel_picture(items, labels, picture, chapters):
    # Preserve the complete 4:5 image. Labels sit above and below it.
    font = REPO / "app/assets/fonts"

    def title(s, y, size, color, face="Inter-SemiBold"):
        return f"drawtext=fontfile={font}/{face}.ttf:text='{s}':fontsize={size}:fontcolor={color}:x=(w-text_w)/2:y={y}"

    inputs = []
    filters = []
    tracks = ""
    lines = []

    offset = 0
    for i, item in enumerate(items):
        key = item["id"] + "-1"
        inp = OUT / "clips" / (key + ".mp4")
        inputs += ["-i", str(inp)]
        top = title(
            f"{item['num']}    {item['name']}",
            20,
            41,
            "#ffe24a",
            "BricolageGrotesque-ExtraBold",
        )
        lower = title(labels[i], 1003, 31, "#f7f7f2")
        filters.append(
            f"[{i}:v]scale=720:900:flags=lanczos,pad=720:1080:0:90:color=0x0f1530,{top},{lower},setsar=1,setpts=PTS-STARTPTS[v{i}]"
        )
        tracks += f"[v{i}]"
        dur = item["shots"][0]["time"]
        lines.append(f"{offset:05.2f} s   {item['num']}   {item['name']}")
        offset += dur

    filters.append(tracks + f"concat=n={len(items)}:v=1:a=0[v]")
    chapters.write_text("\n".join(lines) + "\n")
    ff(
        *inputs,
        "-filter_complex_threads",
        3,
        "-filter_complex",
        ";".join(filters),
        "-map",
        "[v]",
        "-an",
        "-c:v",
        "libx264",
        "-threads",
        5,
        "-crf",
        19,
        "-preset",
        "fast",
        "-pix_fmt",
        "yuv420p",
        picture,
    )


def reel(items):
    picture = WORK / "reel.mp4"
    reel_picture(items, [cue.timbre for cue in CATALOG], picture, OUT / "chapters.txt")
    for k, mode in [("", "watch"), ("-music", "scored")]:
        files = [WORK / (item["id"] + "-1" + k + ".wav") for item in items]
        combined = WORK / (mode + "-audio.wav")
        args = [a for f in files for a in ("-i", f)]
        ff(
            *args,
            "-filter_complex",
            f"concat=n={len(files)}:v=0:a=1",
            "-c:a",
            "pcm_s24le",
            combined,
        )
        ff(
            "-i",
            picture,
            "-i",
            combined,
            "-map",
            "0:v:0",
            "-map",
            "1:a:0",
            "-c:v",
            "copy",
            "-c:a",
            "aac",
            "-b:a",
            "176k",
            "-movflags",
            "+faststart",
            OUT / (mode + ".mp4"),
        )


def publish():
    signature_item()
    shutil.copyfile(HERE / "GUIDE.md", OUT / "GUIDE.md")
    page = (HERE / "player.html").read_text()
    data = (WORK / "data.json").read_text()
    (OUT / "listen.html").write_text(page.replace("LIBRARY_DATA", data))
    for name, dirs, docs in [
        ("snacklist-sounds", ["wav"], ["cue-sheet.csv", "chapters.txt", "GUIDE.md"]),
        (
            "snacklist-review",
            [],
            [
                "listen.html",
                "watch.mp4",
                "scored.mp4",
                "cue-sheet.csv",
                "chapters.txt",
                "GUIDE.md",
            ],
        ),
        ("snacklist-player", [], ["listen.html", "GUIDE.md"]),
        ("snacklist-clips", ["clips"], ["cue-sheet.csv", "GUIDE.md"]),
    ]:
        with zipfile.ZipFile(
            OUT / (name + ".zip"), "w", compression=zipfile.ZIP_DEFLATED
        ) as z:
            for d in dirs:
                for item in json.loads(data)["items"]:
                    names = (
                        [item["id"] + ".wav"]
                        if d == "wav"
                        else [shot["file"] for shot in item["shots"]]
                    )
                    for f in names:
                        z.write(OUT / d / f, Path(d) / f)
            if name == "snacklist-sounds":
                for filename in ("dewdrop-4x5.mp4", "dewdrop-9x16.mp4", "dewdrop.mov", "dewdrop.mid"):
                    z.write(DEWDROP / filename, "brand/" + filename)
            for doc in docs:
                z.write(OUT / doc, doc)


def build(royal):
    for folder in (WORK, OUT / "wav", OUT / "clips"):
        folder.mkdir(parents=True, exist_ok=True)
    files = sources(royal)
    bank, music = make_bank(royal, WORK, SIGNATURE)
    bed = backing(music)
    items = []
    tasks = []
    rows = []
    cursor = 0.0
    for i, cue in enumerate(CATALOG, 1):
        key = f"{i:02}-{cue.slug}"
        wav = OUT / "wav" / (key + ".wav")
        sample, lead = bank[cue.slug]
        if cue.slug == "signature":
            shutil.copyfile(SIGNATURE, wav)
        else:
            encode(sample, "-c:a", "pcm_s24le", wav)
        # Keep the MP3 encoder's priming delay out of the player using the
        # exact sample grid of a short PCM preview.
        raw = encode(sample, "-ac", 1, "-ar", 32000, "-f", "s16le", "-")
        entry = {
            "id": key,
            "num": f"{i:02}",
            "name": cue.name,
            "family": cue.family,
            "timbre": cue.timbre,
            "trigger": cue.trigger,
            "status": cue.kind,
            "app": cue.app,
            "gain": cue.app_db,
            "lead": lead,
            "audio": b64(raw),
            "length": round(len(sample) / R, 3),
            "shots": [],
        }
        entry["musicAt"] = round(cursor, 3)
        items.append(entry)
        for j, shot in enumerate(cue.shots, 1):
            source = files[shot.source]
            tasks.append(
                (cue, shot, f"{key}-{j}", source, sample, lead, bed[n(cursor) :])
            )
            rows.append(
                [
                    i,
                    cue.family,
                    cue.name,
                    cue.kind,
                    wav.name,
                    int(1000 * lead),
                    round(len(sample) / R * 1000),
                    cue.timbre,
                    cue.trigger,
                    cue.app_db if cue.app_db else "Silent",
                    cue.app,
                    shot.label,
                    source.name,
                    shot.start,
                    " / ".join(f"{t - shot.start:.3f}" for t in shot.contacts),
                    f"{key}-{j}.mp4",
                ]
            )
        cursor += cue.shots[0].duration
    with (OUT / "cue-sheet.csv").open("w", newline="", encoding="utf-8-sig") as file:
        csv.writer(file).writerows(
            [
                [
                    "ID",
                    "Use",
                    "Action",
                    "Status",
                    "WAV",
                    "Anchor ms into WAV",
                    "Length ms",
                    "Sound",
                    "Placement",
                    "App trim dB",
                    "App use",
                    "Scene",
                    "Source",
                    "In point s",
                    "Contacts in clip s",
                    "Clip",
                ],
                *rows,
            ]
        )
    with ThreadPoolExecutor(max_workers=3) as pool:
        for shot, task in zip(pool.map(film, tasks), tasks):
            print(shot["file"], flush=True)
            items[CATALOG.index(task[0])]["shots"].append(shot)
    encode(bed, "-b:a", "112k", "-c:a", "libmp3lame", WORK / "bed.mp3")
    data = {"items": items, "bed": b64((WORK / "bed.mp3").read_bytes())}
    (WORK / "data.json").write_text(
        json.dumps(data, ensure_ascii=False, separators=(",", ":"))
    )
    reel(items)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--royal",
        type=Path,
        default=REPO / "marketing/visual-studies/party/royal-errand",
    )
    parser.add_argument("--publish-only", action="store_true")
    args = parser.parse_args()
    if not args.publish_only:
        build(args.royal.resolve())
    publish()
