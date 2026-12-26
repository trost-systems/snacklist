"""Lighter G strokes. Reuse the unmodified Flutter captures from review 4."""

import shutil
import sys
import zipfile
from pathlib import Path

import numpy as np

import make

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from auditions import balance, weighted
from sounds import R, decode, encode, n
from tick import voice
from variations import ramp

OUT = make.OUT.parent / "strike-g"
TITLES = {"g": "Original", "g1": "Clear", "g2": "Dry", "g3": "Feather"}
ORIGINAL = "01-G-ink-glide.wav"


def stroke(layers, tone, paper=0, center=None, width=None, at=None, edge=None):
    # Reuse G's three exact noise beds and the contact at 58 ms. Changing
    # their balance independently leaves the pen moving as the pressure lifts.
    x = voice(1, ink=layers)[:, 0]
    size = 1 << (len(x) + 4096).bit_length()
    f = np.fft.rfftfreq(size, 1 / R)
    t = np.arange(len(x)) * 1000 / R
    eq = np.interp(f, [0, 350, 680, 1100, 1650, 2600, 4600, 8200], tone)
    y = np.fft.irfft(np.fft.rfft(x, size) * 10 ** (eq / 20), size)[: len(x)]
    if paper:
        # A soft, continuous upper band fills in between start and lift.
        grain = np.random.default_rng(8154 + 100).normal(size=size)
        band = np.exp(-0.5 * ((f - center) / width) ** 2) * (
            1 - np.exp(-((f / 1350) ** 4))
        )
        surface = np.fft.irfft(np.fft.rfft(grain) * band, size)[: len(x)]
        surface *= np.exp(-0.5 * ((t - at) / np.where(t < at, edge, 31)) ** 2)
        surface *= ramp(t / 20) * ramp((t[-1] - t) / 34)
        y += paper * surface * np.linalg.norm(y) / np.linalg.norm(surface)
    y *= ramp(t / 1.5) * ramp((t[-1] - t) / 10)
    return balance(np.column_stack([y, y]), -23)


def sounds():
    original = decode(make.BASE / ORIGINAL)
    assert np.max(abs(voice(1) - original)) < 2e-7
    return {
        "g": original,
        "g1": stroke((1.13, 1, 1, 0.84), [-5, -4, -1, 1, 2.4, 4, 4, -6]),
        "g2": stroke(
            (1.52, 0.83, 0.80, 0.36),
            [-10, -7, -3, 0, 2, 4, 4, -6],
            0.49,
            2390,
            1050,
            53,
            26,
        ),
        "g3": stroke(
            (1.64, 0.7, 0.79, 0.07),
            [-16, -11, -5, -1, 1, 4, 4, -6],
            0.71,
            3210,
            1220,
            58,
            31,
        ),
    }


def build():
    OUT.mkdir(exist_ok=True, parents=True)
    bank = sounds()
    reel = np.zeros((n(7.85), 2))
    files = []
    for j, (key, y) in enumerate(bank.items()):
        wav = ORIGINAL if key == "g" else f"01-{key.upper()}-{TITLES[key].lower()}.wav"
        if key == "g":
            shutil.copyfile(make.BASE / wav, OUT / wav)
        else:
            encode(y, "-c:a", "pcm_s24le", OUT / wav)
        files.append(wav)
        check = decode(OUT / wav)
        assert check.shape == (n(0.161), 2) and abs(weighted(check) + 23) < 0.01
        assert np.max(abs(y - check)) < 2e-7 and np.max(abs(check)) < 0.8
        print(
            key,
            "weighted dB, peak, peak ms",
            round(weighted(check), 3),
            round(np.max(abs(check)), 3),
            round(np.argmax(abs(check[:, 0])) / 48, 1),
        )
        for repeat in (0, 4.12):
            i = n(0.32 + repeat + j * 0.87)
            reel[i : i + len(y)] = y
        for mode in ("light", "dark"):
            movie = f"strike-{key}-{mode}.mp4"
            make.overlay(make.WORK / f"{mode}.mp4", OUT / movie, y)
            files.append(movie)
    encode(reel, "-b:a", "224k", OUT / "G-to-G3.mp3")
    make.player(OUT, bank, TITLES)
    with zipfile.ZipFile(OUT / "lighter-g.zip", "w", zipfile.ZIP_DEFLATED) as z:
        for name in [*files, "listen.html", "G-to-G3.mp3"]:
            z.write(OUT / name, name)
        z.write(make.OUT / "contacts.csv", "contacts.csv")
        z.write(make.HERE / "lighter.md", "README.md")


if __name__ == "__main__":
    build()
