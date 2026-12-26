"""Review 7. Physical edits to 03/06, separate field and typing cues, and new film cues."""

from functools import cache

import numpy as np
from auditions import INK, balance
from ink import Gesture
from sounds import R, decode
from variations import ROOT, TAU, axis, band, hz, ms, ramp

OUT = ROOT / "sound-retakes"
LEVEL = {
    "03": -23,
    "06": -23,
    "09F": -23.4,
    "09T": -25.6,
    "10": -20.7,
    "11": -21.4,
    "12": -21.4,
    "13": -22.1,
    "15": -22.1,
}
LABELS = {
    "03": ["B1", "B2", "B3", "E1", "E2"],
    "06": ["A2"],
    "09F": ["F1", "F2", "F3", "F4", "F5"],
    "09T": ["T1", "T2", "T3", "T4", "T5"],
}


@cache
def old(code):
    return next((INK / "wav").glob("*/" + code + "-*.wav"))


class Take(Gesture):
    def tone(
        self,
        at,
        freq,
        level,
        decay,
        partials=((1, 1, 1), (2, 0.21, 0.6), (3, 0.065, 0.35)),
        attack=2.7,
        pan=0,
    ):
        """One struck tone with independent decay for each mode. Times in ms."""
        t = axis(min(self.length - self.lead - at, decay * 6)) * 1000
        y = sum(
            amp * np.sin(TAU * f * freq * t / 1000) * np.exp(-t / (decay * duration))
            for f, amp, duration in partials
        )
        self.layer(at, y * ramp(t / attack) * ramp((t[-1] - t) / 14), level, pan)

    def pin(self, at, size=1, level=1):
        self.point(at, size, 0.5 * level, 12)
        self.knock(at, 643 * size, 0.52 * level, "metal", 0.23, grit=0.12)

    def bell(self, at, key, v, tail=150, pan=0):
        self.tone(
            at,
            hz(key),
            v,
            tail,
            [(1, 1, 1), (2.01, 0.26, 0.34), (3.96, 0.14, 0.18), (5.21, 0.06, 0.12)],
            1.9,
            pan,
        )

    def button(self, at, f, v=1):
        self.tone(at, f, v, 34, [(1, 1, 1), (1.72, 0.35, 0.63), (3.12, 0.19, 0.3)], 2)
        self.point(at, 1.14, 0.57 * v, 20)


def placement(j):
    # The original pressure impulse is under a millisecond long. Spread its
    # energy into a short edge-to-base contact, preserving the original grain.
    parent, name, lead, length, speed, attack, tilt, body, second, pitch = [
        ("03B", "Soft touch", 26, 146, 0.92, 10, 3, 0.32, 0, 330),
        ("03B", "Ease it down", 45, 194, 0.86, 23, 6, 0.47, 0, 301),
        ("03B", "Edge to base", 64, 214, 0.88, 17, 5, 0.44, 48, 345),
        ("03E", "Light touch", 22, 126, 0.95, 9, 4, 0.26, 0, 453),
        ("03E", "Gentle settle", 47, 184, 0.86, 21, 6, 0.42, 32, 394),
    ][j]
    s = Take(453 + j, name, lead, length)
    x = decode(old(parent))[:, 0]
    offset = 19 if parent == "03B" else 15
    t = np.arange(ms(length)) * 1000 / R - lead
    y = np.interp(
        (t * speed + offset) * R / 1000, np.arange(len(x)), x, left=0, right=0
    )
    # Ease the abrupt leading pressure against a rounded rise, keep the short
    # sound of the surface as the full base comes to rest.
    y *= (1 - 0.86 * np.exp(-0.5 * (t / 3.6) ** 2)) * ramp((t + 8) / (attack + 8))
    y = band(y, 150, 3800 - tilt * 236)
    s.layer(-lead, y, [0.65, 0.43, 0.32, 0.6, 0.35][j])
    s.rub(-3, lead - 3, attack + 39, "ink>pad", 0.28)
    s.tone(
        0,
        pitch,
        body * [1.1, 1.56, 1.32, 1.1, 1.49][j],
        23 + attack * 0.29,
        [(1, 1, 1), (1.66, 0.61, 0.8), (2.65, 0.36, 0.61), (4.04, 0.22, 0.29)],
        attack * 0.56,
    )
    s.rub(attack * 0.52, attack, 60, "pad" if j < 3 else "ink", 0.54)
    if second:
        s.rub(second, 23, 58, "ink>pad", 0.4)
        s.tone(second, 0.89 * pitch, 0.52, 25, [(1, 1, 1), (2.17, 0.54, 0.52)], 6)
    s.sources.add(parent)
    return s


def release(j):
    # Rebuild only the unchanged reversed G1 bed of 06A. Omit its point(0)
    # layer entirely so the leading tick can't return with higher gain.
    s = Take(600, "Plain lift", 20, 178)
    s.mark(-20, 178, 0.78, lift=True)
    return s


def field(j):
    s = Take(
        910 + j,
        ["Pen tip", "Inset button", "Blue border", "Soft detent", "Open key"][j],
        14,
        [107, 129, 163, 142, 209][j],
    )
    if j == 0:
        s.rub(5, 19, 76, "ink>tip", 0.75)
        s.point(0, 1.16, 0.5, 18)
    elif j == 1:
        s.button(0, 377, 0.68)
        s.rub(14, 26, 81, "pad", 0.49)
    elif j == 2:
        s.bell(0, 69, 0.65, 48)
        s.point(0, 1.21, 0.37, 21)
    elif j == 3:
        s.pin(0, 1.11, 0.42)
        s.button(31, 490, 0.65)
    else:
        s.tone(0, 393, 0.62, 60, attack=5.5)
        s.tone(34, 591, 0.47, 39, attack=6)
    return s


def typing(j):
    # One WAV per stroke. Placement and repetition belong to the scene.
    s = Take(
        920 + j,
        ["Fine click", "Low key", "Laptop", "Key travel", "Touchscreen"][j],
        6,
        [56, 80, 74, 116, 95][j],
    )
    if j == 0:
        s.point(0, 1.51, 0.7, 12)
        s.rub(2, 8, 35, "tip", 0.48)
    elif j == 1:
        s.button(0, 342, 0.65)
        s.rub(7, 13, 48, "pad", 0.55)
    elif j == 2:
        s.pin(0, 1.38, 0.67)
        s.rub(12, 13, 32, "edge", 0.37)
        s.pin(21, 0.92, 0.33)
    elif j == 3:
        s.pin(0, 0.92, 0.53)
        s.knock(4, 381, 0.7, "block", 0.31, grit=0.08)
        s.pin(58, 1.16, 0.29)
    else:
        s.tone(0, 706, 0.72, 18, attack=2)
        s.point(0, 1.37, 0.46, 13)
    return s


def record(j):
    s = Take(
        1000 + j,
        ["Receiver bell", "Tape deck", "On air", "Record key", "Ready chime"][j],
        [80, 132, 0, 78, 0][j],
        [647, 531, 367, 463, 483][j],
    )
    if j == 0:
        # A handset rocks off the cradle, exciting the bell spring once.
        s.button(-70, 274, 0.34)
        s.pin(-37, 0.88, 0.43)
        s.pin(-2, 1.25, 0.25)
        s.tone(
            0,
            857,
            1,
            143,
            [
                (1, 1, 1),
                (1.008, 0.35, 0.81),
                (1.515, 0.33, 0.79),
                (2.58, 0.22, 0.52),
                (3.84, 0.18, 0.26),
            ],
            1.3,
        )
    elif j == 1:
        s.pin(-121, 0.87, 0.73)
        s.rub(-73, 50, 59, "fold>pad", 0.17)
        s.knock(-37, 257, 0.84, "block", 0.54, grit=0.2)
        s.pin(-27, 1, 0.73)
        s.tone(0, 880, 0.65, 117, [(1, 1, 1), (3, 0.075, 0.68)], 5)
        s.tone(1, 1760, 0.09, 48)
    elif j == 2:
        s.bell(0, 79, 1, 101)
        s.tone(7, hz(72), 0.31, 76, attack=3)
    elif j == 3:
        # Small cassette recorder latching followed by a gated record tone.
        s.pin(-70, 1.25, 0.33)
        s.button(-22, 318, 0.69)
        s.pin(-5, 0.82, 0.29)
        t = axis(143)
        beep = np.sin(TAU * 741 * t) + 0.095 * np.sin(TAU * 3 * 741 * t)
        s.layer(8, beep * ramp(t / 0.008) * ramp((0.143 - t) / 0.034), 0.64)
        s.rub(131, 105, 227, "pad", 0.055)
    else:
        s.bell(0, 72, 0.72, 73)
        s.bell(88, 79, 0.9, 109)
    return s


def message(j, reply):
    # Complementary outgoing and incoming messages. Same instrument within
    # each pair, with a different rhythm or melodic answer.
    names = (
        ["Glass up", "Send bubble", "Two bells", "Lift off", "Short question"],
        ["Glass down", "Bubble back", "Answer chord", "Touch down", "Warm answer"],
    )
    s = Take(1100 + j + 10 * reply, names[reply][j], 0, [493, 342, 570, 378, 516][j])
    if j == 0:
        a, b = (79, 72) if reply else (72, 79)
        s.bell(0, a, 0.74, 89)
        s.bell(119 if reply else 87, b, 0.9, 121)
    elif j == 1:
        if reply:
            s.drop(0, 880, 483, 0.73, 152, curve=4)
            s.drop(108, 673, 348, 0.72, 172, curve=3)
        else:
            s.drop(0, 376, 876, 0.87, 181, curve=2.8)
            s.drop(72, 554, 1093, 0.49, 156, curve=3)
    elif j == 2:
        if reply:
            s.bell(0, 76, 0.77, 140)
            s.bell(32, 67, 0.63, 122)
            s.bell(171, 72, 0.88, 146)
        else:
            s.bell(0, 67, 0.51, 98)
            s.bell(78, 72, 0.72, 105)
            s.bell(155, 76, 0.91, 140)
    elif j == 3:
        s.glide(0, [947, 910, 572, 505] if reply else [429, 503, 850, 965], 165, 0.65)
        s.tone(111, 501 if reply else 962, 0.5, 54)
    else:
        if reply:
            s.note(0, 67, 0.62, "rose", 0.45)
            s.note(137, 60, 0.85, "bar", 0.53)
            s.note(147, 64, 0.43, "rose", 0.39)
        else:
            s.note(0, 64, 0.68, "bar", 0.41)
            s.note(80, 69, 0.87, "rose", 0.55)
    return s


def detail(j):
    s = Take(
        1300 + j,
        ["Lens detent", "Glass glint", "Soft shutter", "Pin on paper", "Muted pluck"][
            j
        ],
        [41, 0, 65, 10, 0][j],
        [154, 345, 239, 124, 242][j],
    )
    if j == 0:
        s.pin(-32, 1.3, 0.44)
        s.pin(0, 0.94, 0.71)
        s.button(2, 430, 0.48)
    elif j == 1:
        s.tone(
            0, 1166, 0.67, 82, [(1, 1, 1), (1.5, 0.36, 0.5), (2.719, 0.14, 0.35)], 3.7
        )
    elif j == 2:
        s.pin(-51, 1.35, 0.38)
        s.pin(-34, 0.8, 0.42)
        s.knock(0, 291, 0.69, "block", 0.38, grit=0.1)
        s.pin(3, 1.07, 0.6)
        s.pin(79, 1.12, 0.28)
    elif j == 3:
        s.point(0, 1.14, 0.56, 22)
        s.tone(2, 470, 0.43, 19, [(1, 1, 1), (1.86, 0.46, 0.54), (3.72, 0.14, 0.25)], 2)
    else:
        s.note(0, 72, 0.8, "rose", 0.25)
        s.note(5, 60, 0.44, "bar", 0.24)
    return s


def turn(j):
    # B isolates the wide swing. C–E keep D's two directions and band colors
    # at a fixed spectral pitch, with different travel and time between peaks.
    if j == 0:
        s = Take(1500, "Quick pivot", 103, 219)
        s.rub(-8, 95, 116, "tip>air", 0.77)
        s.rub(1, 54, 83, "ink", 0.47)
    elif j == 1:
        s = Take(1501, "Wide swing", 184, 375)
        s.rub(-27, 157, 174, "air>ink", 0.72, 0.22)
        s.rub(39, 155, 152, "ink>edge", 0.68, -0.22)
        s.rub(-4, 94, 114, "pad", 0.5)
    else:
        dur = [286, 436, 659][j - 2]
        k = dur / 484
        lead = round(245 * k)
        s = Take(1503, ["Quick return", "Round trip", "Long return"][j - 2], lead, dur)
        s.rub(-88 * k, lead - 88 * k, 105 * k, "air>ink", 0.71, 0.36)
        s.rub(-3 * k, 95 * k, 111 * k, "pad", 0.112)
        s.rub(82 * k, 102 * k, dur - lead - 82 * k, "ink>edge", 0.68, -0.36)
        s.sources.add("15D timing study")
    return s


FACTORY = {
    "03": placement,
    "06": release,
    "09F": field,
    "09T": typing,
    "10": record,
    "11": lambda j: message(j, False),
    "12": lambda j: message(j, True),
    "13": detail,
    "15": turn,
}


def make(key):
    for j, label in enumerate(LABELS.get(key, "ABCDE")):
        s = FACTORY[key](j)
        yield label, s, balance(s.finish(), LEVEL[key])
