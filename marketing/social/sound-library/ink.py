"""The G1 study. All times are milliseconds from the visible action."""

import runpy
from functools import cache
from pathlib import Path

import numpy as np
from sounds import R, decode
from variations import ROOT, Arrangement, ms, ramp

MASTER = ROOT / "strike-g/01-G1-clear.wav"
FAMILIES = ("Pen", "Soft pressure", "Paper", "Air", "Small touch")
# Low, middle and upper bands of a surface. Broad overlaps avoid whistle,
# scratch and pitched resonances. The order also describes a lifting pen.
SURFACES = {
    "pad": ((320, 127, 0.63), (690, 231, 1), (1390, 481, 0.41)),
    "ink": ((479, 175, 0.65), (966, 352, 1), (1690, 561, 0.59)),
    "tip": ((684, 247, 0.41), (1380, 457, 1), (2540, 796, 0.45)),
    "edge": ((895, 346, 0.37), (1820, 627, 1), (3300, 975, 0.54)),
    "air": ((1180, 427, 0.19), (2420, 859, 1), (3980, 1180, 0.43)),
    "fold": ((323, 101, 0.51), (995, 329, 1), (2560, 740, 0.65)),
    "sole": ((196, 74, 0.8), (441, 169, 1), (998, 338, 0.43)),
}


@cache
def ink():
    return decode(MASTER)[:, 0]


class Gesture(Arrangement):
    def mark(self, start, duration, level=1, *, lift=False, pan=0):
        """The chosen pen, reclocked or travelling back over the line."""
        x = ink()[::-1] if lift else ink()
        y = np.interp(np.linspace(0, len(x) - 1, ms(duration)), np.arange(len(x)), x)
        self.sources.add("01-G1")
        self.layer(start, y, level, pan)

    def rub(self, at, before, after, surface, level=1, pan=0):
        """One moving contact, with independent travel into and away from the peak."""
        start = at - before
        length = ms(before + after)
        size = 1 << (length + 1024).bit_length()
        f = np.fft.rfftfreq(size, 1 / R)
        noise = np.fft.rfft(self.rng.normal(size=size))

        def colour(name):
            bands = sum(
                gain * np.exp(-0.5 * ((f - center) / width) ** 2)
                for center, width, gain in SURFACES[name]
            )
            x = np.fft.irfft(noise * bands * (1 - np.exp(-((f / 145) ** 4))), size)[
                :length
            ]
            return x / np.std(x)

        a, _, b = surface.partition(">")
        x = colour(a)
        u = np.linspace(0, 1, length)
        if b:
            x += (colour(b) - x) * ramp((u - 0.16) / 0.68)
        t = u * (before + after) - before
        # A rounded envelope keeps the body continuous even over a long swipe.
        x *= np.cos(1.570796327 * t / np.where(t < 0, before, after)).clip(0) ** 2
        self.layer(start, x, level, pan)

    def point(self, at, size=1, level=1, tail=32, pan=0):
        """The pressure at a touch, with skin noise to disguise the impulse."""
        self.rub(
            at + 1,
            min(6, self.lead + at + 1),
            tail,
            "tip>pad" if size < 1.18 else "edge>ink",
            0.54 * level,
            pan,
        )
        # One broad pressure front. No resonant bar, snap or release echo.
        start = max(at - 5, -self.lead)
        t = (np.arange(ms(17)) / R - (at - start) / 1000) * size
        x = sum(
            a * np.cos(2 * np.pi * hz * t) * np.exp(-0.5 * (2 * np.pi * w * t) ** 2)
            for hz, w, a in [(454, 167, 0.73), (935, 315, 0.8), (1850, 640, 0.39)]
        )
        self.layer(start, x * ramp(np.arange(len(x)) / ms(0.56)), level, pan)

    def edge(self, at, spacing, weights, surface="fold", size=1):
        # A stack, fold or a turning wheel. Only the leading edges separate.
        for j, weight in enumerate(weights):
            self.rub(at + j * spacing, 12 * size, 33 * size, surface, weight)


def undo(g, j):
    if j == 0:
        s = g("Lift the ink", 88, 192)
        s.mark(-88, 192, lift=True)
        s.rub(20, 54, 74, "tip>air", 0.21)
    elif j == 1:
        s = g("Thumb release", 41, 174)
        s.rub(-3, 38, 101, "pad>tip", 0.74)
        s.point(0, 1.08, 0.73, 21)
        s.rub(51, 49, 80, "edge", 0.42)
    elif j == 2:
        s = g("Unfold", 136, 222)
        s.rub(-28, 108, 87, "fold>ink", 0.69)
        s.edge(-61, 58, [0.54, 0.82], "tip", 1.35)
        s.rub(13, 30, 71, "edge>air", 0.23)
    elif j == 3:
        s = g("Float back", 113, 256)
        s.rub(-9, 104, 151, "pad>air", 0.83)
        s.rub(17, 58, 97, "tip>edge", 0.52)
    else:
        s = g("Little lift", 47, 105)
        s.rub(-8, 39, 38, "ink>edge", 0.7)
        s.point(0, 1.43, 0.46, 22)
        s.rub(18, 19, 39, "air", 0.32)
    return s


def add(g, j, group):
    # A batch grows into the exact same ending as its single item.
    lengths = [142, 113, 154, 185, 90]
    leads = [47, 19, 69, 82, 15]
    names = ("First mark", "Set down", "Slip in", "Soft arrival", "Dot")
    names_many = (
        "Joined strokes",
        "Gather and press",
        "Fan together",
        "Wide arrival",
        "Three dots",
    )
    extra = [138, 106, 154, 117, 89][j] if group else 0
    s = g((names_many if group else names)[j], leads[j] + extra, lengths[j] + extra)
    if j == 0:
        if group:
            s.mark(-185, 112, 0.42, pan=-0.14)
            s.mark(-122, 114, 0.58, pan=0.14)
        s.rub(-2, 45, 93, "tip>ink", 0.78)
        s.point(2, 1.18, 0.64, 34)
        s.rub(16, 29, 66, "tip", 0.32)
    elif j == 1:
        if group:
            s.rub(-33, 92, 63, "tip>pad", 0.65)
            s.edge(-79, 45, [0.25, 0.41], "ink")
        s.point(0, 0.94, 1, 49)
        s.rub(13, 27, 79, "pad>ink", 0.46)
    elif j == 2:
        if group:
            s.rub(-118, 105, 127, "edge>fold", 0.49)
            s.edge(-169, 53, [0.31, 0.54, 0.74], "tip", 1.6)
        s.rub(-9, 60, 74, "edge>fold", 0.81)
        s.edge(-22, 27, [0.44, 0.73], "ink")
        s.rub(5, 15, 79, "pad", 0.38)
    elif j == 3:
        if group:
            s.rub(-88, 111, 90, "air>tip", 0.51, -0.21)
            s.rub(-67, 87, 100, "tip>ink", 0.58, 0.21)
        s.rub(-5, 77, 106, "air>ink", 0.76)
        s.rub(6, 40, 65, "ink>pad", 0.83)
    else:
        if group:
            s.edge(-92, 45, [0.36, 0.52], "tip", 0.88)
            s.point(-89, 1.52, 0.46, 15)
            s.point(-44, 1.38, 0.63, 19)
        s.point(0, 1.24, 1, 27)
        s.rub(9, 24, 64, "ink", 0.41)
    return s


def offer(g, j, release):
    # Matched pairs keep the material while shifting the weight to the other end.
    names = ("Underline", "Hold down", "Tuck a tab", "Meet in the middle", "Initial")
    lifted = ("Lift the line", "Let go", "Free the tab", "Drift apart", "Lift the tip")
    lead = ([20, 12, 39, 42, 12] if release else [108, 48, 96, 132, 39])[j]
    s = g((lifted if release else names)[j], lead, [178, 138, 169, 223, 105][j])
    if j == 0:
        s.mark(-lead, 178, 0.78, lift=release)
        s.point(0, 1.26 if release else 0.94, 0.64 if release else 0.81, 31)
    elif j == 1:
        s.point(0, 0.96 if release else 0.81, 1, 38)
        if release:
            s.rub(27, 39, 98, "ink>edge", 0.6)
        else:
            s.rub(-7, 41, 89, "tip>pad", 0.65)
            s.rub(23, 30, 61, "pad", 0.38)
    elif j == 2:
        if release:
            s.edge(0, 37, [0.87, 0.55], "fold")
            s.rub(42, 81, 87, "ink>edge", 0.63)
        else:
            s.rub(-27, 69, 69, "edge>ink", 0.63)
            s.edge(-40, 40, [0.55, 0.91], "fold")
            s.point(0, 1.04, 0.47, 24)
    elif j == 3:
        if release:
            s.rub(16, 58, 150, "ink>air", 0.69, -0.27)
            s.rub(57, 73, 123, "tip>air", 0.46, 0.27)
        else:
            s.rub(-43, 89, 102, "air>ink", 0.49, -0.27)
            s.rub(-33, 92, 109, "edge>pad", 0.51, 0.27)
            s.rub(0, 39, 89, "ink", 0.72)
    else:
        s.point(0, 1.31 if release else 1.07, 0.8, 19)
        if release:
            s.rub(24, 36, 68, "tip>air", 0.56)
        else:
            s.rub(-13, 26, 34, "tip", 0.48)
            s.rub(5, 16, 59, "ink", 0.51)
    return s


def sheet(g, j):
    if j == 0:
        s = g("Long line", 115, 248)
        s.mark(-115, 210, 0.67)
        s.rub(29, 109, 102, "tip>edge", 0.54)
    elif j == 1:
        s = g("Thumb slide", 82, 225)
        s.point(-71, 0.98, 0.42, 30)
        s.rub(0, 82, 141, "pad>tip", 0.74)
        s.rub(30, 52, 86, "tip", 0.36)
    elif j == 2:
        s = g("Turn a page", 158, 292)
        s.rub(4, 162, 130, "fold>edge", 0.82)
        s.edge(-88, 40, [0.3, 0.55, 0.42], "fold", 1.24)
    elif j == 3:
        s = g("Silk lift", 177, 355)
        s.rub(-20, 157, 191, "pad>air", 0.82)
        s.rub(43, 142, 134, "tip>air", 0.54)
    else:
        s = g("Peek", 62, 133)
        s.rub(-12, 50, 82, "tip>edge", 0.81)
        s.rub(4, 22, 44, "ink", 0.72)
    return s


def control(g, j, quantity):
    names = ("Fine tip", "Finger pad", "Crease", "Soft switch", "Pinpoint")
    counts = (
        "Two marks",
        "Count and press",
        "Fold twice",
        "Glide to a stop",
        "Last digit",
    )
    extra = [86, 74, 108, 77, 24][j] if quantity else 0
    s = g(
        (counts if quantity else names)[j],
        [24, 13, 28, 47, 9][j] + extra,
        [92, 106, 108, 126, 68][j] + extra,
    )
    if j == 0:
        if quantity:
            s.rub(-77, 33, 49, "tip", 0.55)
            s.point(-73, 1.31, 0.45, 18)
        s.rub(-3, 21, 53, "edge>ink", 0.69)
        s.point(0, 1.32, 0.71, 24)
    elif j == 1:
        if quantity:
            s.point(-75, 0.87, 0.65, 27)
            s.rub(-58, 23, 56, "pad", 0.28)
        s.rub(9, 22, 81, "pad", 0.49)
        s.point(0, 0.95, 1, 39)
    elif j == 2:
        if quantity:
            s.rub(-62, 74, 77, "edge>fold", 0.53)
            s.edge(-93, 44, [0.41, 0.56], "fold", 0.81)
        s.edge(-14, 21, [0.51, 0.83], "fold", 0.89)
        s.rub(7, 32, 72, "ink", 0.47)
    elif j == 3:
        if quantity:
            s.rub(-49, 75, 82, "air>tip", 0.67)
        s.rub(-4, 43, 78, "air>ink", 0.67)
        s.rub(5, 23, 46, "tip>pad", 0.61)
    else:
        if quantity:
            s.rub(-10, 23, 21, "edge", 0.4)
        s.point(0, 1.47 if quantity else 1.57, 0.9, 18)
        s.rub(7, 16, 42, "tip", 0.26)
    return s


def listen(g, j):
    # Film only. The gesture clears the way for the speaker.
    if j == 0:
        s = g("Uncap", 35, 142)
        s.rub(-4, 31, 45, "ink>tip", 0.67)
        s.point(0, 1.18, 0.67, 22)
        s.rub(33, 41, 73, "tip>air", 0.54)
    elif j == 1:
        s = g("Press in", 14, 131)
        s.point(0, 0.93, 0.69, 26)
        s.rub(9, 23, 106, "pad>tip", 0.48)
    elif j == 2:
        s = g("Open the fold", 70, 167)
        s.rub(-19, 51, 84, "fold>edge", 0.6)
        s.edge(-43, 47, [0.37, 0.68], "tip")
        s.rub(10, 22, 85, "fold", 0.4)
    elif j == 3:
        s = g("Inhale", 105, 211)
        s.rub(-5, 100, 110, "ink>air", 0.85)
        s.rub(7, 48, 72, "air", 0.35)
    else:
        s = g("Ready", 9, 72)
        s.rub(4, 13, 57, "ink>edge", 0.71)
        s.point(0, 1.21, 0.56, 19)
    return s


def letter(g, j, reply):
    names = ("Flick away", "Push out", "Slip through", "Breeze out", "Short send")
    arrivals = ("Settle in", "Catch", "Tuck inside", "Breeze in", "Short reply")
    lead = ([125, 88, 139, 172, 49] if reply else [32, 26, 52, 80, 18])[j]
    s = g((arrivals if reply else names)[j], lead, [211, 167, 241, 304, 119][j])
    if j == 0:
        if reply:
            s.rub(-46, 79, 107, "edge>tip", 0.57)
            s.rub(-11, 67, 96, "ink>pad", 0.69)
            s.point(0, 0.91, 0.72, 37)
        else:
            s.rub(8, 40, 130, "ink>tip", 0.74)
            s.mark(8, 120, 0.57, lift=True)
            s.rub(76, 51, 96, "air", 0.39)
    elif j == 1:
        if reply:
            s.rub(-25, 63, 73, "tip>pad", 0.64)
            s.point(0, 0.79, 0.87, 51)
            s.rub(18, 33, 60, "pad", 0.28)
        else:
            s.point(0, 1.04, 0.73, 31)
            s.rub(23, 49, 116, "pad>edge", 0.83)
    elif j == 2:
        if reply:
            s.rub(-43, 96, 98, "edge>fold", 0.72)
            s.edge(-51, 50, [0.36, 0.74], "fold", 1.3)
            s.rub(18, 31, 82, "pad", 0.5)
        else:
            s.rub(27, 79, 161, "fold>air", 0.69)
            s.edge(-13, 50, [0.78, 0.44], "fold")
            s.rub(82, 39, 89, "edge", 0.21)
    elif j == 3:
        if reply:
            s.rub(-49, 123, 128, "air>ink", 0.65, 0.18)
            s.rub(-5, 98, 136, "tip>pad", 0.81, -0.08)
        else:
            s.rub(16, 96, 171, "ink>air", 0.78, -0.1)
            s.rub(86, 83, 137, "edge>air", 0.41, 0.2)
    else:
        if reply:
            s.rub(-11, 38, 77, "edge>ink", 0.55)
            s.point(0, 1.05, 0.79, 31)
        else:
            s.rub(11, 29, 89, "tip>air", 0.62)
            s.point(0, 1.34, 0.66, 21)
    return s


def focus(g, j):
    if j == 0:
        s = g("Underline the detail", 116, 202)
        s.mark(-116, 173, 0.76)
        s.rub(5, 37, 77, "tip", 0.53)
    elif j == 1:
        s = g("Find the stop", 92, 161)
        s.rub(-35, 57, 79, "pad>tip", 0.42)
        s.point(0, 1.07, 0.91, 38)
    elif j == 2:
        s = g("Lift a corner", 134, 199)
        s.rub(-42, 92, 98, "ink>fold", 0.74)
        s.edge(-73, 35, [0.29, 0.43, 0.65], "edge")
    elif j == 3:
        s = g("Pull into focus", 189, 269)
        s.rub(-63, 126, 129, "pad>edge", 0.66)
        s.rub(-14, 45, 91, "edge", 0.65)
    else:
        s = g("Fine point", 23, 92)
        s.rub(-3, 20, 68, "tip", 0.61)
        s.point(0, 1.42, 0.65, 20)
    return s


def wipe(g, j):
    if j == 0:
        s = g("Across the page", 169, 334)
        s.rub(-32, 137, 123, "ink>tip", 0.59, -0.23)
        s.mark(-83, 184, 0.65)
        s.rub(34, 63, 130, "edge>ink", 0.43, 0.2)
    elif j == 1:
        s = g("Push across", 149, 286)
        s.rub(-32, 117, 129, "pad>ink", 0.76)
        s.rub(8, 55, 127, "ink>pad", 0.65)
        s.rub(-5, 39, 60, "edge", 0.31)
    elif j == 2:
        s = g("Wide page turn", 221, 443)
        s.rub(-55, 166, 128, "tip>fold", 0.63, -0.25)
        s.rub(45, 133, 175, "fold>edge", 0.73, 0.26)
        s.edge(-48, 52, [0.38, 0.59, 0.22], "tip", 1.55)
    elif j == 3:
        s = g("Silk across", 252, 522)
        s.rub(-66, 186, 197, "ink>air", 0.57, -0.44)
        s.rub(2, 189, 211, "tip>edge", 0.81)
        s.rub(71, 170, 197, "edge>ink", 0.6, 0.44)
    else:
        s = g("Quick cut", 79, 176)
        s.rub(0, 79, 95, "edge>tip", 0.81)
        s.rub(-4, 27, 64, "ink", 0.58)
    return s


def turn(g, j):
    if j == 0:
        s = g("Turn the pen", 178, 368)
        s.mark(-178, 213, 0.62)
        s.rub(0, 39, 66, "pad", 0.55)
        s.mark(0, 190, 0.7, lift=True)
    elif j == 1:
        s = g("Rubber sole", 111, 284)
        s.rub(-23, 88, 83, "sole>ink", 0.74)
        s.point(0, 0.71, 0.67, 48)
        s.rub(54, 56, 117, "tip>pad", 0.55)
    elif j == 2:
        s = g("Caster pivots", 165, 354)
        s.rub(-18, 147, 141, "fold>pad", 0.58)
        s.edge(-103, 34, [0.19, 0.28, 0.46, 0.74, 0.38], "ink", 1.12)
        s.rub(70, 87, 118, "ink>tip", 0.41)
    elif j == 3:
        s = g("Swing around", 245, 484)
        s.rub(-79, 166, 117, "air>ink", 0.71, 0.36)
        s.rub(-3, 95, 111, "pad", 0.5)
        s.rub(74, 116, 164, "ink>edge", 0.68, -0.36)
    else:
        s = g("Heel turn", 53, 172)
        s.rub(-19, 34, 41, "tip", 0.55)
        s.point(0, 0.87, 0.82, 35)
        s.rub(33, 44, 84, "pad>tip", 0.62)
    return s


def landing(g, j):
    # The lemon hits at the first contact, then at +510 and +790 ms.
    names = (
        "Roll to rest",
        "Cushioned bounce",
        "On a folded bag",
        "Soft landing",
        "Little skips",
    )
    lead = [51, 19, 64, 99, 10][j]
    s = g(names[j], lead, lead + [979, 947, 984, 1010, 900][j])
    for h, at in enumerate((0, 510, 790)):
        gain = (1, 0.62, 0.34)[h]
        length = (1, 0.86, 0.72)[h]
        if j == 0:
            s.rub(at - 4, 47, 114 * length, "tip>pad", 0.7 * gain)
            s.point(at, 0.87 + 0.11 * h, 0.69 * gain, 35)
            s.mark(at + 12, 165 * length, 0.35 * gain, pan=0.06 * h)
        elif j == 1:
            s.point(at, 0.68 + 0.085 * h, 1 * gain, 55 * length)
            s.rub(at + 16, 35, 131 * length, "sole>pad", 0.63 * gain)
            s.rub(at + 8, 26, 81 * length, "sole", 0.62 * gain)
        elif j == 2:
            s.rub(at - 3, 61, 97 * length, "edge>fold", 0.61 * gain)
            s.point(at, 0.82 + 0.07 * h, 0.78 * gain, 31)
            s.edge(at + 13, 42, [0.47 * gain, 0.29 * gain], "fold", 1.54 * length)
        elif j == 3:
            s.rub(at - 5, 94, 105 * length, "air>ink", 0.54 * gain)
            s.rub(at + 14, 44, 137 * length, "pad>sole", 0.81 * gain)
            s.point(at, 0.77 + 0.15 * h, 0.51 * gain, 38)
        else:
            s.point(at, 1.02 + 0.11 * h, 0.89 * gain, 29 * length)
            s.rub(at + 7, 17, 93 * length, "ink>tip", 0.45 * gain)
    return s


@cache
def instrument():
    return runpy.run_path(str(Path(__file__).resolve().parents[1] / "musical-notes.py"))


def signature(g, j):
    # Play the selected melody with its exact seven note onsets and five
    # motion beats. Only articulation, balance and pen accompaniment change.
    music = instrument()
    skip, hands = music["marimba_studies"]()[2:4]
    taps, chord = skip[3][:-1], hands[3][-3:]
    name, shape, firmness, weights, tail = [
        ("Ink on the check", [122, 108, 143, 121], 0.60, [45, 53, 77], 0.43),
        ("Short taps", [61, 53, 70, 82], 0.42, [42, 51, 76], 0.34),
        ("Lower hand", [116, 108, 129, 160], 0.36, [63, 66, 68], 0.23),
        ("Three pen strokes", [93, 91, 100, 144], 0.31, [49, 53, 70], 0.4),
        ("Long finish", [125, 126, 166, 181], 0.17, [40, 55, 80], 0.13),
    ][j]
    s = g(name, 127, 2400)
    opening = [(k, t, d, v) for (k, t, _, v), d in zip(taps, shape)]
    end = [
        (k, t, d if j != 4 else d + 176, v) for (k, t, d, _), v in zip(chord, weights)
    ]
    score = music["marimba_part"](opening, firmness) + music["marimba_part"](end, tail)
    if j == 4:
        t = np.arange(len(score)) / R
        score *= np.exp(1.74 * np.clip(t - 0.96, 0, 0.49))[:, None]
    s.audio[:] = score / np.max(abs(score))
    if j == 0:
        s.mark(471, 161, 0.079)
    if j == 3:
        for i, t in enumerate([0, 134, 265]):
            s.rub(t + 18, 18, 87, "tip>ink", 0.056, [-0.3, 0, 0.3][i])
        s.mark(471, 204, 0.105)
        s.rub(743, 85, 96, "ink>edge", 0.050)
    return s


def compose(number):
    if number == 1:
        selected = Gesture(1, "Clear", 0, 161)
        selected.audio[:] = ink()[:, None]
        yield "Chosen pen", selected
        return
    for j, family in enumerate(FAMILIES):

        def g(name, lead, length, seed=number * 100 + j):
            return Gesture(seed, name, lead, length)

        if number in (3, 4):
            sound = add(g, j, number == 4)
        elif number in (5, 6):
            sound = offer(g, j, number == 6)
        elif number in (8, 9):
            sound = control(g, j, number == 9)
        elif number in (11, 12):
            sound = letter(g, j, number == 12)
        else:
            sound = {
                2: undo,
                7: sheet,
                10: listen,
                13: focus,
                14: wipe,
                15: turn,
                16: landing,
                17: signature,
            }[number](g, j)
        yield "Marimba" if number == 17 else family, sound
