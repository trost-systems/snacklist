"""Review 8. Separate touch and typing. Give each short chat a related answer."""

import hashlib
import json
from functools import cache
from pathlib import Path
from urllib.request import urlopen

import numpy as np
from auditions import b64, balance
from retakes import OUT as PRIOR
from retakes import Take
from sounds import R, decode, encode
from variations import ROOT, TAU, ms, ramp

OUT = ROOT / "sound-08"
KEYS = OUT / "work/keys"
BOARDS = json.loads(Path(__file__).with_name("keyboards.json").read_text())
CHOSEN = {
    "01": "G1",
    "02": "C",
    "03": "E1",
    "05": "A",
    "06": "A2",
    "07": "A",
    "08": "A",
    "14": "A",
    "15": "A",
    "17": "R",
}
ORIGINALS = {
    "10": ["C"],
    "11": ["D", "A", "10E"],
    "12": ["D", "A"],
    "13": ["B", "E"],
    "17": ["C"],
}
SUGGEST = {
    "04": "G",
    "09F": "F8",
    "09T": "T6",
    "10": "G",
    "11": "G",
    "12": "G",
    "13": "F",
}
TIPS = {
    "03": "E1 is the reference for a light, playful landing. Try it before the group.",
    "04": "Each group settles on 03 E1. Play the single item first to hear the connection.",
    "09F": "Five quiet touches and glows. Mix a choice with the keyboard from 09T.",
    "09T": "Two real keystrokes per keyboard. Hear a longer excerpt with Source audio.",
    "10": "Five takes on C, from a rounded bell to a short recording tone.",
    "11": "The glide of D with the two notes of A. Try 10E here as well.",
    "12": "Five possible replies, one for each new send sound. Listen in pairs.",
    "13": "The sound builds into focus. B and E from the last round are below.",
    "17": "Keep the original. C is the softer alternative.",
}
LEVEL = {
    "04": -23,
    "09F": -29,
    "09T": -25.7,
    "10": -21.7,
    "11": -24.8,
    "12": -24.8,
    "13": -26.4,
}


@cache
def prior(key, label):
    data = json.loads((PRIOR / "work/data.json").read_text())
    uid = key + "-" + label
    option = data["sounds"].get(uid) or data["sounds"][uid + "-old"]
    return PRIOR / option["file"], option


@cache
def recording(j):
    spec = BOARDS[j]
    KEYS.mkdir(exist_ok=True, parents=True)
    file = KEYS / (str(spec["uid"]) + ".mp3")
    if not file.exists():
        with urlopen(spec["preview"], timeout=120) as stream:
            media = stream.read()
        if hashlib.sha256(media).hexdigest() != spec["sha256"]:
            raise ValueError(
                f"Verify the updated Freesound recording {spec['uid']} first"
            )
        file.write_bytes(media)
    assert hashlib.sha256(file.read_bytes()).hexdigest() == spec["sha256"]
    return decode(file)


def cut(j, k):
    # Keep both the press and the key spring. Retain the source stereo image.
    at, length = BOARDS[j]["strikes"][k]
    x = recording(j)[ms(at - 10) : ms(at + length)].copy()
    f = np.fft.rfftfreq(len(x), 1 / R)
    eq = (1 - np.exp(-((f / 112) ** 4))) * 10 ** (
        np.interp(f, [1500, 4300, 9000, 17000], [0, -1.4, -3.3, -4.5]) / 20
    )
    if j < 2:
        eq *= 10 ** (np.interp(f, [1500, 4400, 10000], [0, -3.3, -4.5]) / 20)
    x = np.fft.irfft(np.fft.rfft(x, axis=0) * eq[:, None], len(x), axis=0)
    t = np.arange(len(x))
    x *= (ramp(t / ms(8)) * ramp(t[::-1] / ms(24)))[:, None]
    return balance(x, -25.7 if k == 0 else -26.55)


def keyboard(j):
    spec = BOARDS[j]
    s = Take(900 + j, spec["name"], 10, 310 + spec["strikes"][1][1])
    s.sources.add("Freesound " + str(spec["uid"]) + " · CC0 1.0")
    for k in (0, 1):
        a = ms(k * 300)
        x = cut(j, k)
        s.audio[a : a + len(x)] = x
    return s


def excerpts():
    extras = {}
    for j, spec in enumerate(BOARDS):
        path = KEYS / (spec["code"] + ".mp3")
        x = recording(j)[: ms(3000)].copy()
        t = np.arange(len(x))
        x *= (ramp(t / ms(9)) * ramp(t[::-1] / ms(58)))[:, None]
        encode(balance(x, -23.9), "-b:a", "192k", path)
        extras["09T-" + spec["code"]] = b64(path.read_bytes())
    return extras


def batch(j):
    # Every version shares the selected landing at the actual group change.
    x = decode(prior("03", "E1")[0])
    lead = [129, 168, 204, 172, 244][j]
    s = Take(
        401 + j,
        [
            "Two light steps",
            "Three together",
            "Gather in",
            "Little roll",
            "Loose stack",
        ][j],
        lead,
        lead + 104,
    )

    def step(at, rate, level, pan=0):
        pos = np.arange(0, len(x), rate)
        wave = np.interp(pos, np.arange(len(x)), x[:, 0])
        a = ms(lead + at - 22 / rate)
        s.audio[a : a + len(wave)] += (
            wave[:, None] * level * np.sqrt([1 - pan, 1 + pan])
        )

    if j == 0:
        step(-85, 1.05, 0.64)
    elif j == 1:
        step(-131, 1.12, 0.43, -0.14)
        step(-61, 1.055, 0.66, 0.14)
    elif j == 2:
        s.rub(-64, 140, 109, "ink>pad", 0.56)
        s.audio *= 0.068
        step(-74, 1.03, 0.37)
    elif j == 3:
        for i, at in enumerate([-143, -85, -39]):
            step(at, 1.23 - 0.077 * i, 0.28 + 0.126 * i)
    else:
        step(-206, 0.94, 0.52, -0.19)
        step(-99, 1.08, 0.72, 0.15)
    s.audio[ms(lead - 22) :] += x
    s.sources.add("03-E1")
    return s


def glow(s, pitch, amount, before, after, offset=0, modes=((1, 1), (2, 0.09)), lift=0):
    # The sound comes into focus at the crest. Both ends have zero slope.
    t = np.arange(ms(before + after)) / R
    u = t * 1000 - before
    env = ramp(1 + u / before) * ramp(1 - u / after)
    freq = pitch * (1 - lift * (1 - ramp(1 + u / before)))
    phase = TAU * np.cumsum(freq) / R
    body = sum(g * np.sin(phase * ratio) for ratio, g in modes)
    s.layer(offset - before, body * env, amount)


def field(j):
    s = Take(
        903 + j,
        ["Finger pad", "Soft contact", "Light on", "Halo", "Pin of light"][j],
        [27, 38, 61, 97, 46][j],
        [114, 152, 196, 254, 168][j],
    )
    if j == 0:
        s.rub(0, 27, 83, "pad", 0.54)
        glow(s, 326, 0.47, 17, 50, modes=[(1, 1), (1.72, 0.38)])
    elif j == 1:
        s.rub(0, 38, 107, "ink>pad", 0.17)
        glow(s, 495, 0.76, 22, 69, modes=[(1, 1), (1.49, 0.37)])
    elif j == 2:
        glow(s, 662, 0.62, 61, 112, lift=0.005)
        s.tone(0, 1324, 0.13, 24, attack=12)
        glow(s, 991, 0.21, 43, 63, 10)
    elif j == 3:
        glow(s, 493, 0.7, 97, 155)
        glow(s, 739, 0.38, 53, 128, 20)
    else:
        glow(s, 961, 0.55, 46, 116, modes=[(1, 1), (1.503, 0.17)])
        s.rub(0, 22, 55, "tip", 0.18)
    return s


def listening(j):
    s = Take(
        1001 + j,
        ["Round bell", "Open mic", "High glint", "Velvet bell", "Record light"][j],
        0,
        [341, 322, 378, 370, 274][j],
    )
    if j == 0:
        s.tone(0, 784, 1, 86, [(1, 1, 1), (2, 0.07, 0.5)], 7)
        s.tone(6, 523, 0.29, 63, attack=11)
    elif j == 1:
        s.tone(0, 699, 1, 84, [(1, 1, 1), (2.02, 0.16, 0.41), (3, 0.04, 0.3)], 4)
        s.tone(5, 466, 0.4, 63, attack=6)
    elif j == 2:
        s.bell(0, 81, 0.79, 105)
        s.tone(3, 659, 0.22, 80, attack=7)
    elif j == 3:
        s.note(0, 76, 0.44, "rose", 0.37)
        s.tone(0, 493, 0.62, 95, attack=8)
    else:
        s.tone(0, 811, 0.77, 62, [(1, 1, 1), (2, 0.17, 0.35)], 3)
        s.tone(21, 609, 0.33, 43, attack=5)
    return s


def chat(j, reply):
    # Start on A's open fifth and borrow D's contour. Ease the pitch
    # between the endpoints with one continuous phase, also for the reply.
    names = (
        ["Soft fifth", "Glass thread", "Quick slide", "Quiet arc", "Two lights"],
        [
            "Fifth back",
            "Glass return",
            "Short answer",
            "Quiet close",
            "Two lights back",
        ],
    )
    low, high, travel, hold, tail, glass = [
        (523, 784, 120, 14, 89, 0.18),
        (523, 784, 68, 31, 151, 0.56),
        (466, 698, 62, 8, 90, 0.33),
        (440, 554, 125, 21, 132, 0.35),
        (523, 784, 42, 45, 208, 0.88),
    ][j]
    if reply:
        low, high = high, low
        travel += 18
        tail += 16
    length = travel + hold + tail
    s = Take(1100 + j, names[reply][j], 0, length)
    t = np.arange(ms(length)) / R * 1000
    a = ramp((t - hold) / travel)
    phase = TAU * np.cumsum(low * (high / low) ** a) / R
    valley = [0.18, 0.73, 0.11, 0.44, 0.88][j]
    envelope = ramp(t / 14) * ramp((length - t) / tail) * (1 - valley * 4 * a * (1 - a))
    y = np.sin(phase) + (0.065 + 0.13 * glass) * np.sin(2 * phase)
    s.layer(0, y * envelope, [0.81, 0.58, 0.7, 0.69, 0.32][j])
    s.tone(
        0, low, glass, 54, [(1, 1, 1), (2.01, 0.22, 0.46), (3.96, 0.14, 0.26)], attack=6
    )
    s.tone(
        hold + travel * 0.87,
        high,
        glass * 1.1,
        tail * 0.56,
        [(1, 1, 1), (2.01, 0.21, 0.52), (3.96, 0.13, 0.21)],
        attack=7,
    )
    return s


def accent(j):
    # No noise sweep or click. Only pitched partials ease into the highlight.
    before, after = [(154, 215), (209, 245), (145, 188), (231, 267), (174, 276)][j]
    s = Take(
        1300 + j,
        ["Glass in focus", "Warm lens", "Soft glint", "Gather light", "Felt and glass"][
            j
        ],
        before,
        before + after,
    )
    if j == 0:
        glow(s, 1166, 0.44, before, 114, modes=[(1, 1), (1.5, 0.20)])
        s.tone(
            -29, 1166, 0.71, 76, [(1, 1, 1), (1.5, 0.36, 0.5), (2.719, 0.14, 0.35)], 30
        )
    elif j == 1:
        glow(s, 659, 0.74, before, after)
        glow(s, 987, 0.33, 119, 164, 9)
    elif j == 2:
        glow(s, 1046, 0.52, before, after, lift=0.027)
        glow(s, 1569, 0.23, 85, 141, 7)
        s.tone(-19, 2092, 0.38, 51, attack=24)
    elif j == 3:
        for f, level, d in [
            (783, 0.32, 0.021),
            (783, 0.36, -0.021),
            (1175, 0.43, 0.01),
        ]:
            glow(s, f, level, before, after, lift=d)
    else:
        glow(s, 523, 0.45, before, after, modes=[(1, 1), (3.99, 0.052)])
        s.tone(-34, 523, 0.79, 89, [(1, 1, 1), (2.99, 0.27, 0.39), (4, 0.14, 0.24)], 38)
        glow(s, 1046, 0.42, 115, 189, 19)
        glow(s, 1569, 0.15, 84, 149, 10)
    return s


FACTORY = {
    "04": batch,
    "09F": field,
    "09T": keyboard,
    "10": listening,
    "11": lambda j: chat(j, False),
    "12": lambda j: chat(j, True),
    "13": accent,
}


def make(key):
    for j in range(5):
        s = FACTORY[key](j)
        label = key[-1] + str(j + 6) if key.startswith("09") else "FGHIJ"[j]
        y = s.audio if key == "09T" else balance(s.finish(), LEVEL[key])
        yield label, s, y


def groups(data):
    return [
        ("03 E1 then 04 F–J", ["03-E1", *data["pages"]["04"]["options"]]),
        ("09F quiet focus F6–F10", data["pages"]["09F"]["options"]),
        ("09T recorded keyboards T6–T10", data["pages"]["09T"]["options"]),
        ("10 previous C then F–J", ["10-C-old", *data["pages"]["10"]["options"]]),
        ("11 previous D, A and 10E", ["11-D-old", "11-A-old", "11-10E-old"]),
        ("11 and 12 paired F–J", [k + "-" + i for i in "FGHIJ" for k in ("11", "12")]),
        (
            "13 previous B and E, then F–J",
            ["13-B-old", "13-E-old", *data["pages"]["13"]["options"]],
        ),
    ]
