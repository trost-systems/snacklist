"""Generate the review palette. All event times and lead-ins use seconds."""

import io
import runpy
import shutil
import subprocess as sp
import sys
import tempfile
from contextlib import redirect_stdout
from pathlib import Path

import numpy as np

R = 48000


def n(t):
    return round(t * R)


def ff(*args, raw=None):
    return sp.run(
        ["ffmpeg", "-v", "error", "-nostdin", "-y", *map(str, args)],
        input=raw,
        stdout=sp.PIPE,
        check=True,
    ).stdout


def stereo(y):
    return np.repeat(y[:, None], 2, axis=1) if y.ndim == 1 else y


def encode(y, *args):
    return ff(
        "-f",
        "f32le",
        "-ar",
        R,
        "-ac",
        2,
        "-i",
        "-",
        *args,
        raw=stereo(y).astype("<f4").tobytes(),
    )


def decode(path):
    return (
        np.frombuffer(ff("-i", path, "-ar", R, "-ac", 2, "-f", "f32le", "-"), "<f4")
        .reshape(-1, 2)
        .astype(float)
    )


def convert(y):
    count = 1 if y.ndim == 1 else 2
    raw = ff(
        "-f",
        "f32le",
        "-ar",
        44100,
        "-ac",
        count,
        "-i",
        "-",
        "-ar",
        R,
        "-f",
        "f32le",
        "-",
        raw=y.astype("<f4").tobytes(),
    )
    return np.frombuffer(raw, "<f4").reshape(-1, count).squeeze().astype(float)


def add(buf, t, x, level=1):
    a = n(t)
    count = min(len(x), len(buf) - a)
    if a < 0 or count <= 0:
        raise ValueError(f"Outside clip at {t}")
    buf[a : a + count] += level * x[:count]


def paper(parts):
    _, shuffle, pop = parts
    y = np.zeros(n(0.285))
    add(y, 0, convert(shuffle), 0.106)
    add(y, 0.135, convert(pop))
    return y


def originals(royal, work):
    """Run the local studio score in a disposable copy. The films stay untouched."""
    samples = royal / "tick-off-samples"
    studio = royal / "studio"
    cache = work / "studio.npz"
    if cache.exists() and cache.stat().st_mtime > max(
        Path(__file__).stat().st_mtime,
        (studio / "score.py").stat().st_mtime,
        (samples / "03-cork-pop.wav").stat().st_mtime,
    ):
        with np.load(cache) as data:
            return dict(data)
    refs = {}
    with tempfile.TemporaryDirectory() as folder:
        root = Path(folder)
        shutil.copytree(samples, root / "tick-off-samples")
        (root / "studio").mkdir()
        copy = root / "studio" / "score.py"
        original = (studio / "score.py").read_text()
        # Isolate the accompaniment for the music audition. Clear the story
        # effects immediately before the band starts, preserving seeded timing.
        start = "for i,(k,phrase) in enumerate(zip(chords,tune)):"
        end = "# Mix the small dry gestures after the hall"
        if start not in original or end not in original:
            raise RuntimeError("Review updated Royal Errand score first")
        copy.write_text(
            original.replace(start, "track.fill(0)\n" + start).replace(
                end, "music_only = track.copy()\n" + end
            )
        )
        saved = sys.argv
        try:
            for ident in ["02", "03", "05"]:
                sys.argv = [str(copy), ident]
                with redirect_stdout(io.StringIO()):
                    stems = runpy.run_path(str(copy))
                if ident == "02":
                    undo = np.zeros(n(0.49))
                    add(undo, 0, convert(stems["undo_click"]), 0.35)
                    add(undo, 0.065, paper(stems["additions"][0]))
                    refs["undo"] = undo
                if ident == "05":
                    refs["add"] = paper(
                        next(x for x in stems["additions"] if x[0] == 25.21)
                    )
                    refs["check"] = convert(stems["cork_pop"]())[
                        round(0.06 * R) : n(0.29)
                    ]
                # Isolated Christmas lunch score with no prior action cues.
                if ident == "03":
                    refs[ident] = convert(stems["music_only"])
        finally:
            sys.argv = saved
    np.savez(cache, **refs)
    return refs


def adjust(y, db, peak=-4):
    # Compare energies in the loudest 100 ms. Silence outside a cue must
    # never make a short tap disproportionately loud.
    z = stereo(y)
    p = np.pad(np.mean(z**2, axis=1), (0, n(0.1)))
    s = np.cumsum(p)
    rms = np.sqrt(np.max(s[n(0.1) :] - s[: -n(0.1)]) / n(0.1))
    return y * min(10 ** (db / 20) / rms, 10 ** (peak / 20) / np.max(abs(y)))


def make_bank(royal, work, signature):
    refs = originals(royal, work)
    bank = {}

    def save(name, x, lead, db):
        # A tiny safety fade removes sample-edge discontinuities.
        x = x.copy()
        x[-480:] *= np.linspace(1, 0, 480)
        bank[name] = (stereo(adjust(x, db)), lead)

    save("check", refs["check"], 0, -19.5)
    save("undo", refs["undo"], 0.20, -20.4)
    save("add", refs["add"], 0.135, -20)
    rng = np.random.default_rng(81561)

    def wood(time, amp, pitch=1, soft=1):
        t = np.arange(n(0.145)) / R
        body = sum(
            a * np.sin(2 * np.pi * f * pitch * t) * np.exp(-t / (d * soft))
            for f, a, d in [
                (241, 0.42, 0.019),
                (478, 0.58, 0.013),
                (807, 0.34, 0.011),
                (1288, 0.21, 0.008),
                (2310, 0.12, 0.005),
                (3949, 0.06, 0.003),
            ]
        )
        add(x, time, body * (1 - np.exp(-t * 5400)), amp)
        grain(time, 0.016, amp * 0.15, 830, 6700, hit=True)

    def grain(time, duration, amp, lo, hi, hit=False):
        count = n(duration)
        t = np.arange(count) / R
        f = np.fft.rfftfreq(count, 1 / R)
        env = (1 - np.exp(-((f / lo) ** 4))) * np.exp(-((f / hi) ** 4))
        y = np.fft.irfft(np.fft.rfft(rng.normal(size=count)) * env, count)
        shape = (
            (1 - np.exp(-t * 6400)) * np.exp(-t * 6 / duration)
            if hit
            else np.sin(np.pi * t / duration) ** 1.65
        )
        add(x, time, y * shape / np.std(y), amp)

    def bounce(t0, amp, base, fall, decay):
        t = np.arange(n(0.29)) / R
        phase = 2 * np.pi * (base * t + fall * 0.006 * (1 - np.exp(-t / 0.006)))
        y = (
            (np.sin(phase) + 0.17 * np.sin(phase * 1.76))
            * np.exp(-t / decay)
            * (1 - np.exp(-t * 3200))
        )
        add(x, t0, y, amp)

    def flutter(start, duration, level):
        for v in (0, 0.26, 0.56):
            grain(
                start + v * duration,
                duration * 0.43,
                level * (1 - 0.45 * v),
                660 + 1100 * v,
                5440 - 1430 * v,
            )

    x = np.zeros(n(0.47))
    flutter(0.01, 0.205, 0.075)
    add(x, 0.096, refs["add"], 0.85)
    save("batch", x, 0.231, -19.7)
    x = np.zeros(n(0.34))
    grain(0.0, 0.101, 0.052, 540, 2360)
    wood(0.096, 0.8, 0.93, 1.1)
    wood(0.159, 0.41, 1.12, 0.71)
    wood(0.197, 0.13, 1.04, 0.67)
    save("offer", x, 0.096, -20.6)
    x = np.zeros(n(0.33))
    wood(0.004, 0.34, 0.95, 0.55)
    wood(0.043, 0.46, 1.34, 0.68)
    grain(0.019, 0.117, 0.028, 530, 2940)
    save("withdraw", x, 0.043, -21.5)
    x = np.zeros(n(0.32))
    grain(0.001, 0.21, 0.1, 236, 2120)
    grain(0.068, 0.167, 0.043, 1190, 4600)
    wood(0.195, 0.17, 1.31, 0.64)
    save("sheet", x, 0.117, -23.7)
    x = np.zeros(n(0.18))
    wood(0.002, 0.42, 1.98, 0.42)
    wood(0.042, 0.65, 1.58, 0.44)
    grain(0.041, 0.019, 0.19, 1660, 6910, True)
    save("choose", x, 0.046, -22.6)
    x = np.zeros(n(0.23))
    wood(0.005, 0.48, 0.76, 0.64)
    wood(0.102, 0.62, 1.13, 0.77)
    save("amount", x, 0.102, -22.4)
    x = np.zeros(n(0.21))
    wood(0.003, 0.71, 1.32, 1.19)
    bounce(0.005, 0.4, 349, 103, 0.025)
    save("listen", x, 0.003, -22.3)
    x = np.zeros(n(0.26))
    grain(0.002, 0.14, 0.08, 930, 4340)
    grain(0.063, 0.093, 0.052, 1890, 6800)
    wood(0.128, 0.25, 1.92, 0.58)
    save("send", x, 0.105, -22.7)
    x = np.zeros(n(0.28))
    grain(0.001, 0.081, 0.043, 830, 3800)
    bounce(0.067, 0.51, 208, 245, 0.028)
    wood(0.063, 0.23, 1.3, 0.77)
    save("reply", x, 0.067, -21.4)
    x = np.zeros(n(0.27))
    grain(0.002, 0.095, 0.044, 710, 2840)
    wood(0.074, 0.41, 1.76, 0.49)
    wood(0.105, 0.57, 1.02, 0.58)
    grain(0.106, 0.022, 0.18, 1710, 6830, True)
    save("focus", x, 0.105, -22.9)
    x = np.zeros(n(0.46))
    grain(0, 0.448, 0.086, 197, 1740)
    grain(0.038, 0.294, 0.041, 780, 4310)
    flutter(0.13, 0.21, 0.026)
    save("wipe", x, 0.23, -24.3)
    x = np.zeros(n(0.43))
    t = np.arange(len(x)) / R
    # An axle under load briefly oscillates, the wheel drags then grips.
    p = np.clip((t - 0.058) / 0.206, 0, 1)
    freq = 582 + 278 * np.sin(np.pi * p) - 65 * p + 8 * np.sin(2 * np.pi * 39 * t)
    phase = 2 * np.pi * np.cumsum(freq) / R
    x += (
        0.285
        * np.sin(np.pi * p) ** 1.42
        * (np.sin(phase) + 0.19 * np.sin(2.02 * phase))
        * (0.8 + 0.2 * np.cos(2 * np.pi * 72 * t))
    )
    grain(0.004, 0.29, 0.075, 245, 2100)
    wood(0.269, 0.27, 0.68, 0.74)
    wood(0.304, 0.13, 1.06, 0.48)
    save("turn", x, 0.157, -22.3)
    x = np.zeros(n(0.99))
    for at, v, f in [(0, 1, 1), (0.51, 0.55, 1.17), (0.79, 0.25, 1.31)]:
        bounce(at, v * 0.74, 141 * f, 98, 0.030)
        wood(at + 0.001, 0.61 * v, 0.80 * f, 0.93)
        grain(at + 0.002, 0.058, 0.103 * v, 225, 1720, True)
    save("land", x, 0, -18.9)
    bank["signature"] = (decode(signature), 0.127)
    return bank, {k: refs[k] for k in ["03"]}
