"""Five independent arrangements of each visible action, in milliseconds.

All parts are placed relative to a picture contact at t=0. Negative times
allow a motion to lead into it. A take's start is stored separately so the
same trim works in the player, edit sheet and raw WAV.
"""

from functools import cache
from pathlib import Path

import numpy as np

from sounds import R, decode

ROOT = Path(__file__).resolve().parents[1] / "out"
TAKES = {
    "pencil": ("sound-desk", 1),
    "bag": ("sound-desk", 2),
    "jar": ("sound-desk", 5),
    "cart": ("sound-desk", 8),
    "switch": ("confirm", 1),
    "snap": ("confirm", 4),
}
TAU = np.pi * 2


def ms(x):
    return round(R * x / 1000)


def axis(duration):
    return np.arange(ms(duration)) / R


def ramp(x):
    a = np.clip(x, 0, 1)
    return a * a * (3 - 2 * a)


def band(x, lo, hi):
    f = np.fft.rfftfreq(len(x), 1 / R)
    g = (1 - np.exp(-((f / lo) ** 4))) * np.exp(-((f / hi) ** 4))
    return np.fft.irfft(np.fft.rfft(x) * g, len(x))


@cache
def source(key):
    folder, num = TAKES[key]
    return decode(ROOT / folder / "takes" / f"{num:02}.src").mean(axis=1)


# Each row sets the partial ratio, relative amplitude and decay time in ms.
# The resonant body, contact and gesture are programmed separately.
MATERIALS = {
    "wood": [
        (1, 0.81, 32),
        (1.72, 0.63, 19),
        (2.87, 0.55, 13),
        (4.33, 0.34, 9),
        (6.09, 0.12, 7),
        (9.7, 0.06, 4),
    ],
    "block": [
        (1, 0.61, 52),
        (1.1, 0.14, 27),
        (2.56, 0.68, 26),
        (4.8, 0.33, 13),
        (7.7, 0.25, 7),
    ],
    "felt": [(1, 1, 86), (2.04, 0.18, 25), (3.2, 0.07, 12), (4.15, 0.048, 8)],
    "bar": [(1, 1, 174), (3.996, 0.53, 41), (9.95, 0.15, 18), (17.58, 0.075, 8)],
    "rose": [
        (1, 1, 201),
        (2.977, 0.25, 61),
        (4.016, 0.26, 35),
        (6.19, 0.079, 17),
        (10.02, 0.04, 10),
    ],
    "clay": [(1, 1, 85), (1.52, 0.47, 66), (2.68, 0.22, 29), (4.27, 0.1, 17)],
    "cup": [
        (1, 0.94, 113),
        (1.008, 0.29, 79),
        (2.16, 0.22, 43),
        (3.52, 0.13, 31),
        (4.64, 0.08, 17),
    ],
    "glass": [(1, 1, 205), (2.71, 0.32, 80), (4.84, 0.17, 60), (7.75, 0.065, 42)],
    "metal": [
        (1, 0.65, 27),
        (1.47, 0.62, 31),
        (2.45, 0.42, 19),
        (3.72, 0.37, 11),
        (4.3, 0.32, 9),
        (5.63, 0.18, 7),
    ],
    "reed": [(1, 1, 112), (2, 0.26, 72), (3, 0.22, 48), (4, 0.095, 40), (5, 0.03, 24)],
}


def hz(key):
    return 440 * 2 ** ((key - 69) / 12)


class Arrangement:
    def __init__(self, number, name, lead, length):
        self.name = name
        self.lead = lead
        self.length = length
        self.audio = np.zeros((ms(length), 2))
        self.rng = np.random.default_rng(2831 + number)
        self.sources = set()

    def layer(self, at, x, level, pan=0):
        start = ms(self.lead + at)
        if start < 0 or start >= len(self.audio):
            raise ValueError(f"{self.name} outside cut at {at}")
        x = x[: len(self.audio) - start]
        # Scale the active part of the sound before combining materials.
        peak = max(abs(x))
        power = np.sqrt(np.mean(x[np.abs(x) > 0.1 * peak] ** 2))
        assert np.isfinite(power) and power > 0, self.name
        a = x * level / power
        self.audio[start : start + len(a)] += a[:, None] * np.sqrt([1 - pan, 1 + pan])

    def foley(self, key, at, a, b, v=1, speed=1, pan=0, reverse=False, lo=145, hi=9500):
        self.sources.add(key)
        x = source(key)[ms(a) : ms(b)]
        if reverse:
            x = x[::-1]
        x = np.interp(np.arange(0, len(x), speed), np.arange(len(x)), x)
        x = band(x, lo, hi)
        t = np.arange(len(x))
        x *= ramp(t / ms(0.7)) * ramp((len(x) - 1 - t) / min(ms(18), len(x) * 0.25))
        self.layer(at, x, v, pan)

    def air(self, at, duration, v, lo=250, hi=3700, texture=0, pan=0, shape=1.6):
        t = axis(duration)
        u = t / t[-1]
        x = band(self.rng.standard_normal(len(t)), lo, hi)
        if texture:
            rough = self.rng.uniform(0.25, 1.8, int(3 + duration * texture / 1000))
            x *= np.interp(u, np.linspace(0, 1, len(rough)), rough)
        self.layer(at, x * np.sin(u * np.pi).clip(0) ** shape, v, pan)

    def knock(self, at, pitch, v=1, material="wood", sustain=1, pan=0, grit=0.14):
        parts = MATERIALS[material]
        t = axis(min(self.length - at - self.lead, parts[0][-1] * 6 * sustain))
        attack = min(0.0026, 0.00038 + (parts[0][-1] * sustain) * 0.000004)
        body = sum(
            a * np.sin(TAU * pitch * r * t) * np.exp(-t * 1000 / (d * sustain))
            for r, a, d in parts
            if r * pitch < 16000
        )
        texture = band(self.rng.normal(size=len(t)), 480, min(9400, pitch * 5 + 2600))
        body += grit * texture * np.exp(-t / 0.0047)
        self.layer(at, body * ramp(t / attack) * ramp((t[-1] - t) / 0.008), v, pan)

    def note(self, at, key, v=1, tone="bar", duration=1, pan=0):
        self.knock(
            at, hz(key), v, tone, duration, pan, 0.115 if tone == "bar" else 0.066
        )

    def drop(self, at, f0, f1, v=1, duration=110, pan=0, curve=4):
        # Exponential pitch fall, or a smaller upward scoop for air entering a bubble.
        t = axis(duration)
        u = t / t[-1]
        freq = f1 + (f0 - f1) * np.exp(-u * curve)
        phase = np.cumsum(freq) * TAU / R
        x = (
            np.sin(phase)
            + 0.166 * np.sin(phase * 2) * np.exp(-u * 8)
            + 0.052 * np.sin(phase * 3)
        ) * ramp(t / 0.002)
        x *= np.exp(-u * 4.5) * ramp((1 - u) * 7)
        self.layer(at, x, v, pan)

    def glide(self, at, pitches, duration, v=0.5, shiver=0, pan=0):
        t = axis(duration)
        u = t / t[-1]
        f = np.interp(u, np.linspace(0, 1, len(pitches)), pitches)
        phase = TAU * np.cumsum(f * (1 + shiver * np.sin(TAU * 38 * t))) / R
        x = np.sin(phase) + (0.065 + shiver) * np.sin(2.01 * phase)
        x *= np.sin(np.pi * u).clip(0) ** 1.62
        self.layer(at, x, v, pan)

    def finish(self):
        y = self.audio
        tail = ms(16)
        y[: ms(0.4)] *= ramp(np.linspace(0, 1, ms(0.4)))[:, None]
        y[-tail:] *= ramp(np.linspace(1, 0, tail))[:, None]
        return y


def paper(i, make):
    if i == 1:
        s = make("Graphite check", 90, 237)
        s.foley("pencil", -90, 28, 137, 0.68, 1.36, -0.09)
        s.foley("pencil", -15, 180, 335, 0.94, 1.22, 0.13)
        s.knock(0, 305, 0.27, "felt", 0.48)
    if i == 2:
        s = make("Eraser rub", 174, 320)
        s.foley("pencil", -174, 846, 1000, 0.63, 0.94, reverse=True, hi=5900)
        s.foley("pencil", -13, 1120, 1260, 0.86, 1.15, 0.11, hi=6600)
        s.air(-91, 143, 0.31, 280, 970, 49)
    if i == 3:
        s = make("A slip of paper", 68, 232)
        s.foley("bag", -68, 534, 699, 0.97, 1.34)
        s.air(-18, 83, 0.4, 900, 5700, 90)
        s.knock(0, 226, 0.36, "wood", 0.77)
    if i == 4:
        s = make("Three cards dealt", 195, 380)
        for j, (at, start) in enumerate([(-195, 365), (-103, 513), (-13, 771)]):
            s.foley(
                "bag",
                at,
                start,
                start + 142,
                0.63 + j * 0.17,
                1.45 - j * 0.11,
                (j - 1) * 0.27,
                hi=7800,
            )
            s.knock(at + 13, 241 - j * 32, 0.36 + j * 0.12, "wood", 0.52)
    if i == 5:
        s = make("Sticker pressed", 72, 280)
        s.foley("bag", -72, 828, 999, 0.68, 1.44, 0.07, hi=6300)
        s.knock(0, 161, 0.92, "felt", 0.58)
        s.air(2, 109, 0.42, 410, 4860, 140)
    if i == 6:
        s = make("Label peeled", 152, 279)
        s.foley("bag", -152, 629, 803, 0.81, 1.12, -0.08, True)
        s.foley("snap", -3, 0, 50, 0.46, 1.51, 0.1, hi=7300)
        s.air(0, 79, 0.36, 2000, 8400, 70)
    if i == 7:
        s = make("Page lifted", 134, 343)
        s.foley("bag", -134, 474, 839, 0.74, 1.21, 0.02, True, hi=5700)
        s.air(-103, 248, 0.51, 620, 3220, 31)
    if i == 8:
        s = make("Paper tab", 17, 140)
        s.foley("bag", -17, 672, 784, 0.77, 1.37)
        s.foley("pencil", 0, 199, 258, 0.52, 1.39)
    if i == 9:
        s = make("Two tally marks", 112, 234)
        s.foley("pencil", -112, 42, 158, 0.68, 1.14, -0.11)
        s.foley("pencil", 0, 194, 336, 0.96, 1.35, 0.1)
    if i == 10:
        s = make("Foam windscreen", 42, 195)
        s.air(-42, 131, 0.58, 320, 1520, 46)
        s.knock(0, 202, 0.72, "wood", 0.71, grit=0.26)
        s.knock(13, 541, 0.27, "felt", 0.48)
    if i == 11:
        s = make("Paper plane", 95, 291)
        s.foley("bag", -95, 668, 860, 0.66, 1.59, -0.34, hi=7000)
        s.air(-50, 213, 0.74, 820, 4600, 26, 0.36)
        s.air(34, 126, 0.25, 1800, 7800, 0, 0.47)
    if i == 12:
        s = make("Letter through the door", 119, 331)
        s.air(-119, 141, 0.48, 1080, 5540, 46, 0.18)
        s.foley("bag", -18, 723, 936, 0.89, 1.34, -0.07, hi=6600)
        s.knock(0, 171, 0.72, "wood", 1.14)
        s.knock(71, 195, 0.28, "wood", 0.52)
    if i == 13:
        s = make("Highlighter swipe", 157, 249)
        s.foley("pencil", -157, 1002, 1167, 0.72, 0.95, 0.1, hi=4900)
        s.air(-138, 186, 0.6, 600, 4510, 26)
        s.knock(0, 403, 0.26, "felt", 0.44)
    if i == 14:
        s = make("Page turn", 237, 544)
        s.foley("bag", -237, 370, 870, 0.65, 1.09, -0.13, hi=5800)
        s.air(-183, 388, 0.82, 263, 1830, 35, 0.17)
        s.foley("bag", 117, 841, 1025, 0.5, 1.2, 0.42)
    if i == 15:
        s = make("Bag slides sideways", 125, 422)
        s.foley("bag", -125, 502, 854, 0.73, 1.04, -0.23)
        s.knock(0, 127, 0.77, "wood", 1.41, 0.2)
        s.foley("bag", 101, 800, 986, 0.48, 1.16, 0.31)
    if i == 16:
        s = make("Paper parcel", 0, 1080)
        for at, amp, start, p in [
            (0, 1, 646, 1),
            (510, 0.63, 785, 1.19),
            (790, 0.35, 400, 1.44),
        ]:
            s.foley("bag", at, start, start + 261, amp, p, hi=6850)
            s.drop(at, 260 * p, 114 * p, amp * 0.94, 114 / p)
    if i == 17:
        s = make("Written by hand", 127, 2400)
        for at, a, k, pan in [
            (0, 35, 60, -0.33),
            (134, 197, 64, 0.28),
            (265, 887, 67, 0),
        ]:
            s.foley("pencil", at, a, a + 109, 0.64, 1.33, pan, hi=7200)
            s.note(at, k, 0.47, "felt", 0.82, pan)
        s.foley("pencil", 471, 183, 335, 0.62, 1.14, hi=8200)
        s.note(471, 64, 0.6, "bar", 0.56)
        s.air(513, 259, 0.31, 810, 4100, 15, 0.16)
        chord(s, "rose", 1.08)
    return s


def wood(i, make):
    if i == 1:
        s = make("Beech latch", 31, 204)
        s.knock(-31, 635, 0.43, "block", 0.47)
        s.knock(0, 381, 1, "wood", 0.91)
        s.knock(11, 184, 0.52, "felt", 0.46)
    if i == 2:
        s = make("Latch springs back", 116, 309)
        s.knock(-116, 319, 0.58, "wood", 0.95)
        s.air(-96, 100, 0.21, 482, 2340, 60)
        s.knock(0, 710, 0.76, "block", 0.85)
        s.knock(24, 507, 0.42, "wood", 0.61)
    if i == 3:
        s = make("Acorn in a bowl", 0, 304)
        s.knock(0, 527, 0.92, "block", 0.85)
        s.knock(3, 197, 0.56, "wood", 1.33)
        s.knock(86, 588, 0.39, "block", 0.66, 0.08)
        s.knock(128, 613, 0.17, "wood", 0.67, 0.12)
    if i == 4:
        s = make("Dominoes", 145, 344)
        for j, at in enumerate([-145, -62, 0, 39]):
            s.knock(
                at,
                [496, 467, 368, 384][j],
                [0.52, 0.74, 1, 0.25][j],
                "wood",
                0.9,
                j * 0.14 - 0.2,
            )
            s.knock(at + 7, 176, 0.25, "block", 0.52)
    if i == 5:
        s = make("Stamp on oak", 48, 307)
        s.air(-48, 59, 0.25, 240, 2400, 54)
        s.knock(0, 163, 1, "block", 1.23)
        s.knock(3, 376, 0.7, "wood", 0.68)
        s.knock(67, 320, 0.29, "wood", 0.55)
    if i == 6:
        s = make("Peg pulled free", 87, 251)
        s.air(-87, 90, 0.31, 380, 4420, 187)
        s.knock(-64, 314, 0.32, "wood", 0.45)
        s.knock(0, 584, 0.8, "block", 0.69)
        s.drop(1, 238, 485, 0.62, 63)
    if i == 7:
        s = make("Drawer on runners", 182, 420)
        s.air(-182, 316, 0.42, 132, 1260, 82)
        for at in [-163, -112, -56, 12, 82]:
            s.knock(at, 231 + at * 0.31, 0.18, "wood", 0.48)
        s.knock(102, 165, 0.85, "block", 0.72)
    if i == 8:
        s = make("Clothespin", 21, 129)
        s.knock(-21, 825, 0.37, "wood", 0.48)
        s.knock(0, 562, 0.91, "wood", 0.53)
        s.knock(8, 1011, 0.27, "wood", 0.41)
    if i == 9:
        s = make("Abacus beads", 149, 307)
        for at, f, v in [
            (-149, 813, 0.4),
            (-104, 759, 0.7),
            (-38, 718, 0.31),
            (0, 641, 1),
            (19, 710, 0.21),
        ]:
            s.knock(at, f, v, "block", 0.49, at * 0.0012)
    if i == 10:
        s = make("Knock on bamboo", 0, 228)
        s.knock(0, 300, 1, "block", 1.11)
        s.knock(5, 807, 0.34, "wood", 0.67)
    if i == 11:
        s = make("Flick a game piece", 19, 264)
        s.knock(-19, 485, 0.46, "wood", 0.59)
        s.knock(0, 860, 0.85, "block", 0.63, -0.21)
        s.air(5, 161, 0.26, 438, 2610, 156, 0.23)
        s.knock(126, 1070, 0.21, "wood", 0.48, 0.35)
    if i == 12:
        s = make("Piece comes to rest", 81, 334)
        for at, f, v in [
            (-81, 656, 0.25),
            (0, 286, 1),
            (69, 321, 0.46),
            (112, 369, 0.24),
        ]:
            s.knock(at, f, v, "block", 0.78, at * -0.0018)
        s.knock(3, 158, 0.6, "felt", 0.68)
    if i == 13:
        s = make("Pencil tap", 22, 198)
        s.knock(-22, 509, 0.25, "wood", 0.61)
        s.knock(0, 947, 0.9, "block", 0.67)
        s.knock(7, 273, 0.44, "wood", 0.66)
    if i == 14:
        s = make("Rolling blind", 235, 540)
        s.air(-225, 385, 0.6, 160, 1630, 55)
        s.air(-105, 333, 0.31, 460, 4100, 10, 0.31)
        for j, at in enumerate([-212, -158, -111, -66, -30, 0, 28, 55, 80, 104]):
            s.knock(
                at,
                344 + (j % 3) * 23,
                0.18 + 0.21 * np.sin(j * np.pi / 10),
                "wood",
                0.53,
                (j - 5) * 0.056,
            )
        s.knock(139, 171, 0.77, "block", 0.72)
    if i == 15:
        s = make("Wobbly wheel", 224, 523)
        for at in [-224, -173, -106, 0, 109, 184]:
            s.knock(
                at,
                207 + abs(at) * 0.64,
                0.64 - abs(at) * 0.0016,
                "wood",
                0.72,
                at * -0.001,
            )
            s.knock(at + 13, 539, 0.27, "block", 0.34)
        s.air(-58, 144, 0.29, 400, 2260, 84)
    if i == 16:
        s = make("Wooden platter", 0, 1100)
        for at, v, f in [(0, 1, 183), (510, 0.6, 205), (790, 0.32, 227)]:
            s.knock(at, f, v, "block", 1.32)
            s.knock(at + 5, f * 2.7, 0.77 * v, "wood", 0.8)
            s.knock(at + 39, f * 1.1, 0.21 * v, "wood", 0.72)
    if i == 17:
        s = make("Drum and hollow blocks", 127, 2400)
        for at, k, pan in [(0, 60, -0.32), (134, 64, 0.31), (265, 67, 0), (471, 64, 0)]:
            s.note(at, k, 0.81 if at != 471 else 0.65, "block", 1.29, pan)
            s.knock(at + 5, hz(k) / 2, 0.47, "wood", 1.65, grit=0.17)
        s.knock(750, 118, 0.57, "felt", 1.02)
        chord(s, "bar", 0.86)
        s.knock(772, 764, 0.33, "block", 0.84)
    # Bring a close impact into the wooden body. A real, uneven attack
    # separates it from the pitched bars on small speakers.
    if i <= 16:
        contacts = {
            4: [-145, -62, 0],
            7: [102],
            9: [-104, 0],
            14: [139],
            15: [-173, 0, 184],
            16: [0, 510, 790],
        }.get(i, [0])
        for j, t in enumerate(contacts):
            v = 1 if t == 0 else 0.7 if t < 0 else 0.6 ** (j + 1)
            rate = 1.28 if i in (6, 8, 9, 13) else 0.57 if i in (5, 7, 12, 16) else 0.85
            s.foley("switch", t, 220, 266, 0.66 * v, rate, hi=4970)
            s.foley("bag", t, 708, 747, 0.47 * v, rate * 0.76, hi=4150)
            s.knock(t + 2, 130 + 12 * (i % 6), 0.33 * v, "wood", 0.64, grit=0.54)
    return s


def chord(s, tone, decay):
    for at, k, v, p in [
        (750, 55, 0.59, -0.13),
        (763, 60, 0.76, 0.17),
        (772, 72, 1, 0.04),
    ]:
        s.note(at, k, v, tone, decay, p)


# (time relative to action, MIDI key, strength, length multiplier).
# Each pair has a distinct interval and direction, including the two
# directions of the same exchange (claim/release, send/reply).
PHRASES = [
    ("Up a fourth", 78, 337, [(-78, 67, 0.63, 0.36), (0, 72, 1, 0.56)]),
    ("Step back", 115, 420, [(-115, 72, 0.72, 0.42), (0, 67, 0.84, 0.71)]),
    ("Warm third", 0, 351, [(0, 64, 1, 0.71), (8, 60, 0.45, 0.58)]),
    (
        "Gathering chord",
        158,
        493,
        [
            (-158, 60, 0.56, 0.45),
            (-74, 64, 0.78, 0.49),
            (0, 67, 1, 0.74),
            (6, 60, 0.39, 0.5),
        ],
    ),
    (
        "Two hands",
        90,
        429,
        [(-90, 67, 0.67, 0.47), (0, 60, 1, 0.66), (6, 55, 0.52, 0.65)],
    ),
    ("Open fifth", 95, 362, [(-95, 64, 0.71, 0.44), (0, 55, 0.81, 0.56)]),
    (
        "Lift the lid",
        132,
        442,
        [(-132, 55, 0.41, 0.42), (-61, 60, 0.55, 0.49), (0, 64, 0.76, 0.75)],
    ),
    ("Muted key", 0, 195, [(0, 69, 1, 0.31)]),
    ("Count to two", 110, 317, [(-110, 64, 0.63, 0.32), (0, 64, 0.89, 0.45)]),
    ("Ready", 0, 302, [(0, 67, 0.97, 0.67), (9, 60, 0.31, 0.52)]),
    ("Question", 79, 322, [(-79, 64, 0.81, 0.42), (0, 69, 1, 0.47)]),
    (
        "Answer",
        134,
        442,
        [(-134, 67, 0.59, 0.48), (-62, 64, 0.69, 0.38), (0, 60, 0.94, 0.76)],
    ),
    ("Pinpoint", 0, 288, [(0, 76, 1, 0.46), (5, 67, 0.29, 0.45)]),
    (
        "Passing notes",
        188,
        564,
        [
            (-188, 55, 0.31, 0.43),
            (-116, 60, 0.49, 0.52),
            (-53, 64, 0.69, 0.64),
            (0, 67, 0.78, 0.79),
            (46, 72, 0.61, 0.62),
        ],
    ),
    (
        "Double take",
        165,
        502,
        [
            (-165, 64, 0.58, 0.42),
            (-81, 59, 0.65, 0.36),
            (0, 65, 0.93, 0.49),
            (132, 60, 0.45, 0.42),
        ],
    ),
    (
        "Bouncing down",
        0,
        1140,
        [
            (0, 67, 1, 0.71),
            (2, 55, 0.49, 0.74),
            (510, 64, 0.64, 0.59),
            (790, 60, 0.41, 0.65),
        ],
    ),
    (
        "Marimba turnaround",
        127,
        2400,
        [
            (0, 67, 0.77, 0.53),
            (134, 64, 0.66, 0.54),
            (265, 60, 0.78, 0.61),
            (471, 67, 0.57, 0.52),
            (750, 55, 0.46, 1.08),
            (763, 64, 0.51, 1.05),
            (772, 72, 1, 1.11),
        ],
    ),
]


def musical(i, make):
    name, lead, duration, events = PHRASES[i - 1]
    s = make(name, lead, duration)
    for j, (at, k, v, d) in enumerate(events):
        pan = np.interp(at, [-190, 80], [-0.39, 0.4]) if i == 14 else (j % 3 - 1) * 0.09
        s.note(at, k, v, "rose" if i in (3, 5, 7, 10, 12, 16) else "bar", d, pan)
    if i == 15:
        s.knock(0, 177, 0.29, "felt", 0.6)
    if i == 17:
        for j, (at, k, _, _) in enumerate(events[:3]):
            s.note(at + 2, k - 12, 0.34, "felt", 0.79, [0.22, -0.24, 0][j])
        s.knock(471, 551, 0.29, "wood", 0.59)
    return s


def rounded(i, make):
    if i == 1:
        s = make("Thumb pop", 0, 144)
        s.drop(0, 1090, 381, 1, 90, curve=7)
        s.drop(4, 324, 213, 0.43, 102)
    if i == 2:
        s = make("Bubble resurfaces", 91, 265)
        s.glide(-91, [216, 284, 621], 103, 0.53)
        s.drop(-91, 384, 203, 0.41, 89)
        s.drop(0, 393, 706, 0.91, 109, curve=1.88)
    if i == 3:
        s = make("Water droplet", 0, 247)
        s.drop(0, 454, 923, 0.92, 133, curve=2.21)
        s.drop(11, 220, 395, 0.54, 179)
    if i == 4:
        s = make("Three bubbles", 184, 368)
        for t, p, v, pan in [
            (-184, 452, 0.59, -0.24),
            (-79, 553, 0.68, 0.26),
            (0, 686, 1, 0),
        ]:
            s.drop(t, p * 0.64, p * 1.35, v, 113, pan, 2.1)
        s.drop(4, 371, 213, 0.45, 127)
    if i == 5:
        s = make("Magnetic catch", 71, 297)
        s.glide(-71, [244, 334, 472], 78, 0.42)
        s.drop(0, 651, 188, 1, 166, curve=9)
        s.knock(2, 314, 0.41, "felt", 0.59)
    if i == 6:
        s = make("Suction cup", 61, 269)
        s.air(-61, 61, 0.19, 215, 1790)
        s.drop(0, 187, 571, 0.94, 116, curve=3.1)
        s.drop(12, 546, 740, 0.21, 131)
    if i == 7:
        s = make("Soft rising air", 162, 420)
        s.glide(-162, [161, 184, 239, 342, 385], 293, 0.61)
        s.air(-128, 297, 0.65, 330, 1830)
        s.drop(98, 387, 301, 0.42, 115)
    if i == 8:
        s = make("Rubber button", 8, 123)
        s.drop(-8, 388, 191, 0.56, 56)
        s.drop(0, 491, 318, 0.72, 68)
        s.knock(1, 326, 0.42, "wood", 0.48, grit=0.44)
    if i == 9:
        s = make("Two soft steps", 95, 285)
        s.drop(-95, 531, 263, 0.79, 91)
        s.drop(0, 766, 382, 1, 135)
    if i == 10:
        s = make("Breath in", 107, 283)
        s.air(-107, 145, 0.24, 224, 1840)
        s.glide(-88, [259, 305, 331], 197, 0.68)
        s.drop(0, 491, 396, 0.58, 151)
    if i == 11:
        s = make("Float away", 80, 287)
        s.glide(-80, [352, 394, 605, 989], 201, 0.69, pan=0.19)
        s.drop(-9, 551, 314, 0.56, 87, -0.16)
    if i == 12:
        s = make("Soft landing", 138, 341)
        s.glide(-138, [837, 617, 355, 282], 179, 0.68, pan=-0.08)
        s.drop(0, 403, 232, 0.88, 167)
    if i == 13:
        s = make("Focus pulls in", 110, 315)
        s.glide(-110, [325, 470, 514], 138, 0.46, pan=-0.19)
        s.glide(-110, [767, 603, 514], 138, 0.38, pan=0.19)
        s.drop(0, 498, 514, 0.88, 143)
    if i == 14:
        s = make("Air cushion", 242, 562)
        s.air(-242, 436, 0.53, 160, 1033, 0, -0.21)
        s.glide(-213, [122, 151, 262, 294, 194, 138], 392, 0.64)
        s.air(-112, 367, 0.44, 420, 2230, 0, 0.32)
    if i == 15:
        s = make("Rubber bend", 165, 434)
        s.glide(-165, [418, 221, 176, 278, 677, 411], 314, 0.78, 0.042)
        s.drop(0, 459, 181, 0.74, 112)
    if i == 16:
        s = make("Squash and spring", 0, 1090)
        for at, p, v in [(0, 148, 1), (510, 193, 0.63), (790, 251, 0.34)]:
            s.drop(at, p * 3.1, p, v, 184, curve=8.5)
            s.glide(at + 26, [p, p * 0.85, p * 1.6], 148, v * 0.46, 0.018)
    if i == 17:
        s = make("Bubbles join", 127, 2400)
        for j, (at, k) in enumerate([(0, 60), (134, 64), (265, 67), (471, 64)]):
            p = hz(k)
            s.drop(at, p * 0.78, p * 1.03, 0.87, 173, (-0.32, 0.32, 0.05, 0)[j], 5)
            s.note(at + 3, k + 12, 0.37, "felt", 0.72)
        s.glide(535, [255, 337, 523], 247, 0.24)
        chord(s, "felt", 2.84)
        s.drop(772, 636, 523, 0.62, 261, curve=15)
    return s


def crisp(i, make):
    if i == 1:
        s = make("Snap and settle", 12, 248)
        s.foley("snap", -12, 0, 168, 0.63, 0.83, hi=6810)
        s.knock(0, 663, 0.78, "cup", 0.42)
        s.knock(2, 301, 0.58, "wood", 0.59)
    if i == 2:
        s = make("Spring release", 147, 328)
        s.foley("switch", -147, 199, 314, 0.51, 0.89, hi=6220)
        s.knock(-18, 578, 0.36, "metal", 0.72)
        s.knock(0, 1025, 0.86, "cup", 0.47)
        s.knock(34, 1163, 0.25, "metal", 0.48)
    if i == 3:
        s = make("Porcelain rim", 5, 384)
        s.foley("jar", -5, 0, 91, 0.33, 0.72, hi=6120)
        s.knock(0, 789, 0.85, "cup", 1.01)
        s.knock(8, 261, 0.4, "clay", 0.51)
    if i == 4:
        s = make("Stack of saucers", 172, 495)
        for t, f, v, p in [
            (-172, 1109, 0.46, -0.21),
            (-80, 976, 0.65, 0.15),
            (0, 734, 1, 0),
        ]:
            s.knock(t, f, v, "cup", 0.6, p)
            s.knock(t + 9, 389, 0.39 * v, "clay", 0.47)
    if i == 5:
        s = make("Clip fastens", 49, 207)
        s.foley("switch", -49, 205, 306, 0.63, 0.94, hi=6700)
        s.knock(-22, 835, 0.51, "metal", 0.76)
        s.knock(0, 369, 1, "metal", 0.91)
        s.knock(3, 197, 0.45, "felt", 0.58)
    if i == 6:
        s = make("Clip opens", 58, 218)
        s.knock(-58, 359, 0.46, "metal", 0.57)
        s.foley("switch", -29, 207, 328, 0.58, 1.41, hi=7940)
        s.knock(0, 803, 0.76, "metal", 0.96)
    if i == 7:
        s = make("Zip open", 167, 418)
        s.air(-167, 261, 0.58, 1110, 5260, 178)
        for j, at in enumerate(np.linspace(-155, 101, 21)):
            s.knock(
                at + 1.9 * np.sin(j),
                530 + 67 * np.cos(j),
                0.25 + 0.09 * np.sin(j / 20 * np.pi),
                "metal",
                0.21,
                grit=0.37,
            )
        s.foley("switch", 94, 204, 290, 0.76, 0.89)
        s.knock(115, 617, 0.68, "metal", 0.8)
    if i == 8:
        s = make("Ballpoint click", 36, 142)
        s.foley("switch", -36, 197, 311, 0.8, 1.08, hi=9200)
        s.knock(0, 935, 0.69, "metal", 0.63)
    if i == 9:
        s = make("Dial finds a notch", 111, 241)
        for at, p, v in [
            (-111, 612, 0.31),
            (-84, 559, 0.48),
            (-45, 523, 0.62),
            (0, 451, 0.86),
        ]:
            s.knock(at, p, v, "metal", 0.67)
        s.knock(0, 192, 0.52, "block", 0.71)
    if i == 10:
        s = make("Mic relay", 21, 197)
        s.foley("switch", -21, 199, 308, 0.59, 0.88, hi=6400)
        s.knock(0, 713, 0.65, "clay", 0.49)
    if i == 11:
        s = make("Glass flick", 19, 327)
        s.foley("snap", -19, 0, 70, 0.46, 1.27, hi=8300)
        s.knock(0, 1124, 0.61, "glass", 0.39, 0.08)
        s.knock(49, 1510, 0.3, "glass", 0.38, 0.29)
    if i == 12:
        s = make("Teacup on a saucer", 46, 445)
        s.knock(-46, 1266, 0.32, "cup", 0.52, 0.12)
        s.knock(0, 711, 0.81, "cup", 0.94, -0.06)
        s.knock(7, 227, 0.64, "clay", 0.69)
        s.knock(63, 845, 0.26, "cup", 0.55)
    if i == 13:
        s = make("Aperture clicks", 91, 275)
        for at, f, v in [
            (-91, 762, 0.31),
            (-65, 830, 0.47),
            (-41, 925, 0.43),
            (0, 437, 1),
            (21, 812, 0.44),
        ]:
            s.knock(at, f, v, "metal", 0.55)
        s.foley("switch", -25, 211, 284, 0.58, 0.79, hi=6240)
    if i == 14:
        s = make("Shimmer across", 209, 660)
        for j, (at, k) in enumerate(
            [(-170, 79), (-104, 76), (-46, 72), (0, 67), (69, 64)]
        ):
            s.note(
                at,
                k,
                0.34 + 0.21 * np.sin(np.pi * j / 4),
                "glass",
                0.56,
                0.16 * (j - 2),
            )
        s.air(-209, 389, 0.36, 993, 6257, 8)
    if i == 15:
        s = make("Cart rattles", 196, 538)
        s.foley("cart", -196, 135, 730, 0.64, 1.18, hi=8060)
        s.knock(0, 231, 0.59, "metal", 1.6)
        for t in (12, 45, 98, 157):
            s.knock(t, 788 + t * 1.4, 0.51 - t * 0.0017, "metal", 0.97)
    if i == 16:
        s = make("Enamel tray", 0, 1180)
        for t, a, f in [(0, 1, 389), (510, 0.63, 451), (790, 0.31, 513)]:
            s.knock(t, f, 0.79 * a, "clay", 1.26)
            s.knock(t + 3, 1084, 0.41 * a, "glass", 0.84)
            s.drop(t, 316, 156, 0.72 * a, 153)
    if i == 17:
        s = make("Porcelain and glass", 127, 2400)
        for at, k, pan in [(0, 60, -0.27), (134, 64, 0.26), (265, 67, 0), (471, 64, 0)]:
            s.note(at, k + 12, 0.73, "cup", 0.91, pan)
            s.note(at, k, 0.46, "block", 0.92)
        chord(s, "glass", 1.22)
        s.note(767, 60, 0.49, "rose", 1.05)
    return s


STYLES = [
    ("Paper", paper),
    ("Wood", wood),
    ("Marimba", musical),
    ("Rounded", rounded),
    ("Crisp", crisp),
]


def compose(number):
    for j, (style, fn) in enumerate(STYLES):

        def new(name, lead, length, seed=number * 10 + j):
            return Arrangement(seed, name, lead, length)

        yield style, fn(number, new)
