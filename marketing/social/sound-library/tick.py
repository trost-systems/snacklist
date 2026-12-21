"""Five single-gesture tick-offs. Timings are milliseconds from the start of each WAV."""

import csv
import json
import zipfile

import numpy as np
from auditions import BASE, HERE, b64, balance, slug, weighted
from sounds import R, decode, encode
from variations import ROOT, ms, ramp, source

OUT = ROOT / "tick-03"
CHOICES = [
    ("Soft press", 106, 8, "A silicone button gives gently under a thumb."),
    ("Ink glide", 161, 58, "One smooth stroke turns the corner and lifts away."),
    ("Magnetic catch", 115, 27, "A small pull ends in a close, muted click."),
    ("Padded tap", 139, 15, "A soft landing with a little air around the edges."),
    ("Fold in", 128, 46, "A small push tucks into a firmer finish."),
]


def voice(index, *, ink=(1, 1, 1, 1)):
    """Short, inharmonic contacts. No pitched oscillator or sliding note."""
    rng = np.random.default_rng(8153 + index)
    length = ms(CHOICES[index][1])
    y = np.zeros(length)
    t = np.arange(length) * 1000 / R
    # Extra space around the filters keeps impulses from wrapping at the cut.
    size = 1 << (length + 4096).bit_length()
    f = np.fft.rfftfreq(size, 1 / R)

    def spectrum(bands):
        return sum(
            amp * np.exp(-0.5 * ((f - center) / width) ** 2)
            for center, width, amp in bands
        ) * (1 - np.exp(-((f / 112) ** 4)))

    def place(x, gain):
        y[:] += gain * x / np.max(abs(x))

    def pressure(at, bands, v):
        # Rounded, phase-aligned pressure pulse from several broad resonances.
        x = np.fft.irfft(spectrum(bands) * np.exp(-2j * np.pi * f * at / 1000), size)
        place(x[:length], v)

    def breath(at, rise, fall, bands, v):
        u = (t - at) / np.where(t <= at, rise, fall)
        env = np.exp(-0.5 * u * u)
        texture = np.fft.irfft(
            np.fft.rfft(rng.normal(size=size)) * spectrum(bands), size
        )
        place(texture[:length] * env, v)

    def switch(at, rate, cutoff, v):
        # Only the close contact of the previously generated switch, softened
        # and blended into a second material. No release or room tail.
        x = source("switch")
        times = ms(236.8) + (t - at) * 48 * rate
        body = np.interp(times, np.arange(len(x)), x)
        filt = np.exp(-((f / cutoff) ** 4)) * (1 - np.exp(-((f / 235) ** 4)))
        x = np.fft.irfft(np.fft.rfft(body, size) * filt, size)[:length]
        place(x * ramp((t - at + 23) / 12) * ramp((at + 31 - t) / 21), v)

    if index == 0:
        pressure(7.8, [(340, 132, 0.72), (670, 176, 1), (1120, 287, 0.39)], 1)
        pressure(9.4, [(190, 76, 1), (382, 125, 0.53)], 0.44)
        breath(
            8.7, 2.7, 8.2, [(454, 158, 0.68), (912, 284, 0.52), (1930, 610, 0.23)], 0.42
        )
        breath(16, 6, 15, [(244, 121, 1), (469, 220, 0.41)], 0.25)
    elif index == 1:
        # Join the short downstroke and the upstroke with one continuous bed.
        start, middle, lift, contact = ink
        breath(31, 12, 16, [(460, 201, 0.95), (986, 365, 0.65)], 0.25 * start)
        breath(61, 17, 25, [(443, 167, 0.62), (810, 271, 0.64)], 0.48 * middle)
        breath(
            82,
            20,
            20,
            [(979, 290, 0.8), (1610, 410, 0.61), (2530, 610, 0.12)],
            0.42 * lift,
        )
        pressure(
            58, [(321, 127, 0.84), (691, 213, 0.49), (1240, 425, 0.22)], 0.68 * contact
        )
    elif index == 2:
        breath(15, 6, 9, [(400, 140, 1), (1380, 430, 0.34)], 0.18)
        switch(27.5, 0.94, 3370, 0.58)
        pressure(27, [(710, 277, 0.65), (331, 153, 1), (1340, 480, 0.28)], 0.69)
        breath(29, 2.6, 9.3, [(646, 320, 1), (1670, 679, 0.27)], 0.38)
        pressure(32.4, [(346, 111, 1), (542, 172, 0.72)], 0.28)
    elif index == 3:
        pressure(14, [(212, 97, 1), (408, 144, 0.36)], 0.67)
        breath(16, 5.6, 14, [(239, 113, 1), (420, 181, 0.44), (714, 315, 0.12)], 0.78)
        breath(16, 3.8, 9.5, [(999, 428, 0.64), (1843, 491, 0.35)], 0.29)
        breath(26, 12, 22, [(435, 206, 1), (783, 326, 0.25)], 0.22)
    else:
        pressure(9, [(347, 157, 1), (697, 235, 0.73)], 0.46)
        breath(12, 4.7, 14, [(367, 151, 0.91), (779, 240, 0.52)], 0.37)
        breath(32, 12, 10, [(856, 257, 1), (1560, 385, 0.33)], 0.2)
        pressure(46, [(445, 128, 0.87), (835, 164, 1), (1693, 419, 0.16)], 0.84)
        switch(46, 1.24, 2850, 0.42)
        breath(48, 4.3, 11, [(620, 294, 0.8), (1080, 356, 0.65)], 0.33)
    y *= ramp(t / 2) * ramp((t[-1] - t) / 13)
    # Centre the story action so the sound survives a single phone speaker.
    return balance(np.column_stack([y, y]), -23.0)


def build():
    OUT.mkdir(exist_ok=True)
    data = json.loads((BASE / "work/data.json").read_text())["items"][0]
    reel = np.zeros((ms(5450), 2))
    options = []
    sheet = []
    for i, (name, duration, anchor, detail) in enumerate(CHOICES):
        letter = "FGHIJ"[i]
        filename = "01-" + letter + "-" + slug(name) + ".wav"
        sound = voice(i)
        encode(sound, "-c:a", "pcm_s24le", OUT / filename)
        start = ms(190 + i * 1080)
        reel[start : start + len(sound)] = sound
        mono = np.rint(sound[:, 0] * 32767).astype("<i2")
        peaks = [np.max(np.abs(b)) for b in np.array_split(mono, 64)]
        bars = [round(85 * (x / max(peaks)) ** 0.55) + 3 for x in peaks]
        options.append(
            {
                "letter": letter,
                "name": name,
                "detail": detail,
                "duration": duration,
                "anchor": anchor,
                "audio": b64(mono.tobytes()),
                "bars": bars,
                "file": filename,
            }
        )
        sheet.append([letter, name, filename, anchor, duration, 190 + i * 1080, detail])
        print(letter, round(weighted(sound), 2), round(np.max(abs(sound)), 3))
    encode(reel, "-b:a", "224k", OUT / "01-F-to-J.mp3")
    with (OUT / "timing.csv").open("w", newline="", encoding="utf-8-sig") as file:
        csv.writer(file).writerows(
            [
                [
                    "ID",
                    "Name",
                    "WAV",
                    "Contact ms",
                    "Length ms",
                    "MP3 start ms",
                    "Description",
                ],
                *sheet,
            ]
        )
    player = HERE / "tick.html"
    if player.exists():
        data = {"options": options, "shots": [data["shots"][j] for j in [2, 0, 1]]}
        html = player.read_text().replace(
            "TICK_DATA", json.dumps(data, ensure_ascii=False, separators=(",", ":"))
        )
        (OUT / "listen.html").write_text(html)
        with zipfile.ZipFile(OUT / "tick-03.zip", "w", zipfile.ZIP_DEFLATED) as z:
            for name in [
                "listen.html",
                "timing.csv",
                "01-F-to-J.mp3",
                *[o["file"] for o in options],
            ]:
                z.write(OUT / name, name)
    assert np.max(abs(decode(OUT / "01-F-to-J.mp3"))) < 0.95


if __name__ == "__main__":
    build()
