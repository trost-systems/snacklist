"""Film the native list animation at 60 fps, and audition the F and G gestures."""

import argparse
import base64
import csv
import io
import json
import sys
import zipfile
from pathlib import Path

import numpy as np
from PIL import Image

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent))
from auditions import balance, weighted
from sounds import R, decode, encode, ff, n

OUT = HERE.parents[1] / "out/strike"
WORK = OUT / "work"
BASE = OUT.parent / "tick-03"
FPS = 60
WIDTH, HEIGHT = 1074, 864
BEATS = [(54, 1), (136, 2), (211, 0)]
LENGTH = 282


def b64(data):
    return base64.b64encode(data).decode("ascii")


def close_f(y):
    # Keep F's exact pulse, length and peak time. Cut the muffled lows and
    # bring out the soft edge of the contact. No extra impact or room sound.
    x = y[:, 0]
    size = 1 << (len(x) + 4096).bit_length()
    f = np.fft.rfftfreq(size, 1 / R)
    eq = np.interp(
        f,
        [0, 185, 360, 660, 1020, 1500, 2400, 3460, 4950, 7800, 16000],
        [-6, -5, -3, -1, 2.1, 5, 8.9, 13, 9, 0, -12],
    )
    bright = np.fft.irfft(np.fft.rfft(x, size) * 10 ** (eq / 20), size)[: len(x)]
    # Recover the bright upper edge from the same transient, with a gentle
    # saturation curve. The filter leaves the original body intact.
    upper = np.tanh(4.4 * x) - 4.4 * x
    highs = (1 - np.exp(-((f / 3160) ** 6))) * np.exp(-((f / 7700) ** 4))
    detail = np.fft.irfft(np.fft.rfft(upper, size) * highs, size)[: len(x)]
    bright += 0.27 * detail
    bright[:36] *= np.linspace(0, 1, 36)
    bright[-192:] *= np.linspace(1, 0, 192)
    return balance(np.repeat(bright[:, None], 2, axis=1), weighted(y))


def audio():
    OUT.mkdir(exist_ok=True, parents=True)
    g = decode(BASE / "01-G-ink-glide.wav")
    f = decode(BASE / "01-F-soft-press.wav")
    front = close_f(f)
    encode(front, "-c:a", "pcm_s24le", OUT / "01-F-close.wav")
    print(
        "F, closer F, G",
        [
            (
                round(weighted(y), 2),
                round(np.max(abs(y)), 3),
                round(np.argmax(abs(y[:, 0])) / 48, 1),
            )
            for y in (f, front, g)
        ],
    )
    sample = np.zeros((n(3.43), 2))
    for j, x in enumerate([f, front, f, front]):
        i = n(0.21 + j * 0.83)
        sample[i : i + len(x)] = x
    encode(sample, "-b:a", "224k", OUT / "F-before-after.mp3")
    return {"g": g, "close": front, "f": f}


def sequence():
    state = 15
    next_frame = 0
    for start, index in BEATS:
        for i in range(next_frame, start + 1):
            yield str(state)
        for t in range(1, 28):
            yield f"{state}-{index}-{t}"
        next_frame = start + 28
        state ^= 1 << index
    for i in range(next_frame, LENGTH):
        yield str(state)


def overlay(silent, movie, sound):
    track = np.zeros((LENGTH * R // FPS, 2))
    for at, _ in BEATS:
        a = at * R // FPS
        track[a : a + len(sound)] = sound
    encode(
        track,
        "-i",
        silent,
        "-map",
        "1:v:0",
        "-map",
        "0:a:0",
        "-c:v",
        "copy",
        "-c:a",
        "aac",
        "-b:a",
        "256k",
        "-movflags",
        "+faststart",
        movie,
    )
    received = decode(movie)
    for at, _ in BEATS:
        start = at * R // FPS
        aligned = received[start : start + len(sound), 0]
        assert np.corrcoef(aligned, sound[:, 0])[0, 1] > 0.98, movie


def films(bank):
    shots = list(sequence())
    assert len(shots) == LENGTH
    with (OUT / "contacts.csv").open("w", newline="") as f:
        csv.writer(f).writerows(
            [
                [
                    "Item",
                    "First frame",
                    "Seconds",
                    "G start sample",
                    "Draw ms",
                    "Close ms",
                ],
                *[
                    [
                        ["Avocados", "Cherry tomatoes", "Bananas"][idx],
                        at,
                        at / FPS,
                        at * R // FPS,
                        180,
                        260,
                    ]
                    for at, idx in BEATS
                ],
            ]
        )
    for theme in ["light", "dark"]:
        raw = b"".join((WORK / theme / (key + ".png")).read_bytes() for key in shots)
        silent = WORK / f"{theme}.mp4"
        ff(
            "-framerate",
            FPS,
            "-f",
            "image2pipe",
            "-c:v",
            "png",
            "-i",
            "-",
            "-vf",
            "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p",
            "-c:v",
            "libx264",
            "-preset",
            "fast",
            "-threads",
            4,
            "-crf",
            13,
            "-colorspace",
            "bt709",
            "-color_primaries",
            "bt709",
            "-color_trc",
            "bt709",
            "-movflags",
            "+faststart",
            silent,
            raw=raw,
        )
        for key, sound in bank.items():
            overlay(silent, OUT / f"strike-{key}-{theme}.mp4", sound)
    print("Three contacts per movie verified at the source sample positions.")


def take(task):
    mode, mask, index = task
    folder = WORK / mode
    key = f"{mask}-{index}"
    dest = folder / (key + ".mp4")
    paths = [
        folder / f"{mask}.png",
        *[folder / f"{key}-{i}.png" for i in range(1, 28)],
        folder / f"{mask ^ (1 << index)}.png",
    ]
    if not dest.exists() or dest.stat().st_mtime < max(
        p.stat().st_mtime for p in paths
    ):
        raw = b"".join(p.read_bytes() for p in paths)
        ff(
            "-f",
            "image2pipe",
            "-c:v",
            "png",
            "-framerate",
            FPS,
            "-i",
            "-",
            "-vf",
            "scale=716:576:flags=lanczos:out_color_matrix=bt709:out_range=tv,format=yuv420p",
            "-c:v",
            "libx264",
            "-preset",
            "veryfast",
            "-threads",
            3,
            "-crf",
            15,
            "-colorspace",
            "bt709",
            "-color_primaries",
            "bt709",
            "-color_trc",
            "bt709",
            "-movflags",
            "+faststart",
            dest,
            raw=raw,
        )
    return mode, key, b64(dest.read_bytes())


def compact_png(path):
    with Image.open(path) as src, io.BytesIO() as data:
        src.convert("RGB").resize((716, 576), Image.Resampling.LANCZOS).save(
            data, "WEBP", lossless=True, method=3
        )
        return b64(data.getvalue())


def interactive():
    from concurrent.futures import ThreadPoolExecutor

    modes = ["light", "dark"]
    jobs = [
        (mode, m, i)
        for mode in modes
        for m in range(1, 16)
        for i in range(4)
        if (1 << i) & m
    ]
    data = {
        mode: {
            "clips": {},
            "still": {},
            "reduced": compact_png(WORK / mode / "reduced.png"),
        }
        for mode in modes
    }
    for mode in modes:
        for i in range(1, 16):
            data[mode]["still"][i] = compact_png(WORK / mode / f"{i}.png")
    with ThreadPoolExecutor(max_workers=4) as pool:
        for mode, key, encoded in pool.map(take, jobs):
            data[mode]["clips"][key] = encoded
    (WORK / "scenes.json").write_text(json.dumps(data, separators=(",", ":")))
    print("Packed", len(jobs), "Flutter gestures")


def player(folder, bank, tracks=None):
    data = json.loads((WORK / "scenes.json").read_text())
    if tracks:
        data["tracks"] = tracks
    data["sounds"] = {
        name: b64(np.rint(y[:, 0] * 32767).astype("<i2").tobytes())
        for name, y in bank.items()
    }
    text = (HERE / "player.html").read_text()
    assert text.count("SCENE_DATA") == 1
    (folder / "listen.html").write_text(
        text.replace("SCENE_DATA", json.dumps(data, separators=(",", ":")))
    )


def publish(bank):
    import shutil

    player(OUT, bank)
    for filename in ["01-G-ink-glide.wav", "01-F-soft-press.wav"]:
        shutil.copyfile(BASE / filename, OUT / filename)
    files = [
        "listen.html",
        "01-G-ink-glide.wav",
        "01-F-soft-press.wav",
        "01-F-close.wav",
        "F-before-after.mp3",
        "contacts.csv",
        *[f"strike-{key}-{mode}.mp4" for mode in ["light", "dark"] for key in bank],
    ]
    with zipfile.ZipFile(OUT / "strike-through.zip", "w", zipfile.ZIP_DEFLATED) as z:
        for file in files:
            z.write(OUT / file, file)
        z.write(HERE / "README.md", "README.md")
    print(
        (OUT / "listen.html").stat().st_size,
        (OUT / "strike-through.zip").stat().st_size,
    )


if __name__ == "__main__":
    args = argparse.ArgumentParser(description=__doc__)
    args.add_argument("--publish-only", action="store_true")
    args.add_argument("--media-only", action="store_true")
    opts = args.parse_args()
    bank = audio()
    if not opts.publish_only:
        films(bank)
        interactive()
    if not opts.media_only:
        publish(bank)
