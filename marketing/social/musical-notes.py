"""Render short, editable Snacklist scores. Run from marketing/social on the music Mac."""

import argparse
import base64
import functools
import json
import struct
import subprocess
import zipfile
from pathlib import Path

import numpy as np

OUT = Path("out/notes")
RATE = 48000
LENGTH = 1.6
LEAD = 0.045
LOGIC = Path("/Library/Application Support/Logic")
PIANO = (
    "01 Acoustic Pianos/Steinway Grand Piano 2",
    "01 Acoustic Pianos/Steinway Piano",
    2,
)
GUITAR = (
    "08 Guitars/Acoustic Guitar",
    "07 Guitars/02 Acoustic Guitars/Acoustic Guitar",
    1,
)
PROGRAMS = {"Piano": 0, "Marimba": 12, "Guitar": 25, "Synth": 80}
VOICES = list(PROGRAMS)
NAMES = {48: "C3", 52: "E3", 55: "G3", 60: "C4", 64: "E4", 67: "G4", 72: "C5"}
# Key, onset in milliseconds, duration to key release, MIDI velocity.
CHECK = [(67, 0, 170, 72), (64, 180, 170, 63), (72, 360, 390, 80)]
SCORES = {
    "Checkmark": CHECK,
    "Bounce": [(67, 0, 170, 72), (64, 95, 170, 63), (72, 360, 390, 80)],
    "Staccato": [(p, t, 65 if t else 55, v) for p, t, _, v in CHECK],
    "Octave down": [(p - 12, t, d, v) for p, t, d, v in CHECK],
    "Upward": [(64, 0, 170, 72), (67, 180, 170, 63), (72, 360, 390, 80)],
    "Chord": [(64, 0, 390, 72), (67, 0, 390, 63), (72, 0, 390, 80)],
}
# The two hands meet on the last beat. The first notes leave space for the reply.
DUET = {
    "Marimba": [(67, 0, 108, 78), (64, 103, 95, 62), (72, 318, 256, 83)],
    "Piano": [
        (48, 312, 370, 50),
        (55, 321, 355, 44),
        (64, 327, 360, 56),
        (72, 333, 378, 49),
    ],
}
GUIDE = (
    [(voice, "Checkmark") for voice in VOICES]
    + [("Piano", phrase) for phrase in list(SCORES)[1:]]
    + [("Duet", "Together")]
)


def frames(seconds):
    return round(RATE * seconds)


def ramp(v):
    u = np.clip(v, 0, 1)
    return u * u * (3 - 2 * u)


def keyname(voice, phrase):
    return (voice + "-" + phrase).lower().replace(" ", "-")


def eq(x, points):
    """Gentle tonal shaping. Zero pad the note to keep its ends separate."""
    size = 1 << (len(x) + 4095).bit_length()
    f = np.fft.rfftfreq(size, 1 / RATE)
    curve = np.interp(f, *zip(*points))
    spectrum = np.fft.rfft(x, size, axis=0)
    return np.fft.irfft(spectrum * (10 ** (curve / 20))[:, None], axis=0)[: len(x)]


@functools.cache
def bank(instrument):
    """Read zone boundaries from the local Logic instruments. No source audio is exported."""
    preset, sound, channels = instrument
    data = (LOGIC / "Sampler Instruments" / (preset + ".exs")).read_bytes()
    audio = LOGIC / "EXS Factory Samples" / (sound + "_consolidated.caf")
    with audio.open("rb") as file:
        header = file.read(4096)
    if (
        header[4080:4084] != b"data"
        or header[28:32] != b"lpcm"
        or struct.unpack_from(">d", header, 20)[0] != 44100
        or struct.unpack_from(">II", header, 44) != (channels, 16)
    ):
        raise ValueError(f"Unexpected audio format for {audio.name}")
    samples = np.memmap(audio, dtype=">i2", mode="r", offset=4096).reshape(-1, channels)
    zones = {}
    i = 0
    while i + 84 <= len(data):
        size = 84 + int.from_bytes(data[i + 4 : i + 8], "little")
        record = data[i : i + size]
        i += size
        if record[3] & 15 != 1:
            continue
        group = int.from_bytes(record[172:176], "little")
        start, stop = struct.unpack_from("<II", record, 96)
        for key in range(record[90], record[91] + 1):
            zones[group, key] = (record[85], start, stop)
    return samples, zones


@functools.cache
def acoustic(voice, key, gentle, *, sustained=False):
    # The local grand has two useful middle velocity layers. Group 6 on the
    # guitar is its normal plucked voice, separate from fret mutes and taps.
    piano = voice == "Piano"
    samples, zones = bank(PIANO if piano else GUITAR)
    group = 10 if piano and not gentle else 6
    if sustained:
        # The grand has separate pedal-down recordings with sympathetic resonance.
        group = 17 if gentle else 18
    root, start, stop = zones[group, key]
    pitch = 44100 * 2 ** ((key - root) / 12)
    indices = np.arange(frames(2.78 if sustained else 1.05)) * pitch / RATE
    if start + indices[-1] + 1 >= stop:
        raise ValueError(f"Short zone for {voice} {key}")
    window = samples[start : start + int(indices[-1]) + 2].astype(float) / 32768
    i = indices.astype(int)
    a = window[i] + (window[i + 1] - window[i]) * (indices - i)[:, None]
    shape = [
        (0, -55),
        (65, -4),
        (120, 0),
        (850, 0),
        (2600, -1.5),
        (4900, -4),
        (15000, -13),
    ]
    if piano:
        # The wide piano sample loses the top C in a mono fold. Center the
        # stronger mic for each key, retaining a little of the stereo spread.
        close = np.argmax(np.mean(a[: frames(0.18)] ** 2, axis=0))
        a = 0.73 * a[:, [close]] + 0.27 * a
    else:
        shape = [
            (0, -55),
            (90, -2),
            (220, 1),
            (960, 0),
            (3200, -4),
            (7000, -6),
            (16000, -18),
        ]
    return eq(a, shape)


def model(voice, key, t, firmness=0):
    phase = 2 * np.pi * 440 * 2 ** ((key - 69) / 12) * t
    if voice == "Marimba":
        # A tuned bar has a strong fourth harmonic and much shorter upper modes.
        y = sum(
            g * np.sin(m * phase) * np.exp(-t / decay)
            for m, g, decay in (
                (1, 1, 0.185),
                (3.997, 0.30, 0.047),
                (9.94, 0.106, 0.016),
                (17.63, 0.046, 0.009),
            )
        )
        noise = np.random.default_rng(key).standard_normal(len(t))
        y += 0.068 * np.exp(-t * 210) * np.convolve(noise, np.ones(5) / 3, "same")
        if firmness:
            # A firmer mallet excites higher bar modes and makes shorter contact.
            # Keep their attack synchronous with the note. No second impact.
            modes = [(3.997, 0.50, 0.031), (9.94, 0.36, 0.012), (17.63, 0.18, 0.007)]
            y += firmness * sum(
                gain * np.sin(m * phase) * np.exp(-t / decay)
                for m, gain, decay in modes
            )
            y += (
                firmness
                * 0.29
                * np.exp(-t * 315)
                * np.convolve(noise, [0.25, 0.5, 0.25], "same")
            )
            y *= np.exp(-firmness * 1.65 * t)
        y *= ramp(t / (0.0018 - 0.0012 * firmness))
    else:
        # A soft, rounded synth pluck with a small pitch scoop at the front.
        p = phase + 1.45 * (np.exp(-t / 0.011) - 1)
        y = np.sin(p + 0.44 * np.exp(-t * 9) * np.sin(p))
        y += 0.10 * np.cos(3 * p) * np.exp(-t * 16)
        y *= ramp(t / 0.011) * (0.41 + 0.59 * np.exp(-t * 11))
    return y[:, None]


def note(voice, key, duration, velocity, *, sustained=False, firmness=0):
    short = duration < 90
    hold = duration / 1000
    release = 0.046 if short else 0.145 if duration < 210 else 0.272
    t = np.arange(frames(hold + release)) / RATE
    if voice in ("Piano", "Guitar"):
        y = acoustic(voice, key, velocity < 60, sustained=sustained)[: len(t)]
    else:
        y = model(voice, key, t, firmness)
    amplitude = np.sqrt(np.mean(y[: frames(0.075)] ** 2))
    env = ramp(t / 0.0008) * ramp((hold + release - t) / release) ** 2
    pan = 0.016 * (key - 64)
    return (
        y
        / amplitude
        * env[:, None]
        * (velocity / 78) ** 1.45
        * np.sqrt([1 - pan, 1 + pan])
    )


@functools.cache
def room(fft_size):
    # Short stereo reflections on all examples, kept well below the direct notes.
    t = np.arange(frames(0.47)) / RATE
    noise = np.random.default_rng(3182).standard_normal((len(t), 2))
    ir = noise * (np.exp(-t * 15) * ramp((t - 0.018) / 0.025))[:, None]
    ir = eq(ir, [(0, -25), (220, 0), (2600, -2), (5500, -11), (16000, -35)])
    ir *= 0.091 / np.sqrt((ir**2).sum(axis=0))
    for delay, gain, channel in [
        (0.011, 0.062, 0),
        (0.014, 0.06, 1),
        (0.026, 0.039, 1),
        (0.031, -0.032, 0),
    ]:
        ir[frames(delay), channel] += gain
    return np.fft.rfft(ir, fft_size, axis=0)


def render(
    parts, *, check_off=False, pedal=None, opening=None, seconds=LENGTH, firmness=0
):
    duration = seconds if not pedal else LEAD + pedal[1] / 1000 + 0.8
    out = np.zeros((frames(duration), 2))
    for voice, events in parts.items():
        for key, ms, length, velocity in events:
            sustained = (
                voice == "Piano" and pedal is not None and pedal[0] <= ms < pedal[1]
            )
            if sustained:
                length = max(length, pedal[1] - ms)
            y = note(
                voice, key, length, velocity, sustained=sustained, firmness=firmness
            )
            if opening and ms == 0 and voice == "Marimba":
                y = opening(y)
            if sustained:
                # Ease the bass back as the chord rings, then lift the pedal gently.
                t = np.arange(len(y))[:, None] / RATE
                if key < 60:
                    y *= np.exp(-0.4 * np.maximum(t - 0.24, 0))
                elif key == 72:
                    y *= np.exp(0.34 * ramp((t - 0.18) / 0.45))
                y *= np.exp(-1.35 * ramp((t - length / 1000 + 0.63) / 0.88))
                if check_off:
                    # Preserve A's soft entry, then let the strings decay on their own.
                    y *= np.exp(-1.45 * np.minimum(t, 0.28))
            elif check_off:
                # Damp the two low bars by hand. Let the high C outlast the
                # piano so the chord supports the check without taking over.
                t = np.arange(len(y)) / RATE
                if voice == "Piano":
                    y *= np.exp(-1.45 * t[:, None])
                elif key == 72:
                    # Lengthen the bar's natural decay from 185 to 300 ms.
                    y *= np.exp((1 / 0.185 - 1 / 0.300) * t[:, None])
                else:
                    y *= ramp((length / 1000 + 0.026 - t[:, None]) / 0.026) ** 1.25
            pos = frames(LEAD + ms / 1000)
            out[pos : pos + len(y)] += y
    size = 1 << (len(out) + frames(0.47) - 1).bit_length()
    wet = np.fft.irfft(np.fft.rfft(out, size, axis=0) * room(size), axis=0)[: len(out)]
    out += wet * (
        0.38 if all(events == SCORES["Staccato"] for events in parts.values()) else 1
    )
    out *= ramp(np.arange(len(out))[::-1] / frames(0.06))[:, None]
    return out


def ff(raw, *args):
    return subprocess.run(
        [
            "ffmpeg",
            "-hide_banner",
            "-nostats",
            "-y",
            "-f",
            "f32le",
            "-ar",
            str(RATE),
            "-ac",
            "2",
            "-i",
            "-",
            *args,
        ],
        input=raw.astype("<f4").tobytes(),
        capture_output=True,
        check=True,
    )


def measure(y):
    log = ff(y, "-af", "loudnorm=print_format=json", "-f", "null", "-").stderr
    report = json.loads(log[log.rindex(b"{") : log.rindex(b"}") + 1])
    return float(report["input_i"]), float(report["input_tp"])


def master(y):
    y = y / np.max(abs(y))
    loudness, peak = measure(y)
    return y * 10 ** (min(-21.0 - loudness, -3.2 - peak) / 20)


def midi(parts, *, pedal=None, controls=()):
    """Standard MIDI type 0, 120 BPM and 500 ticks per beat put events on a 1 ms grid."""

    def delta(num):
        b = [num & 127]
        while num > 127:
            num >>= 7
            b.insert(0, 128 | (num & 127))
        return bytes(b)

    msgs = list(controls)
    for channel, (voice, notes) in enumerate(parts.items()):
        msgs.append((0, 0, bytes([192 + channel, PROGRAMS[voice]])))
        if pedal and voice == "Piano":
            # CC64 holds the piano after key-up, leaving the mallet notes dry.
            msgs.append((pedal[0], 0, bytes([176 + channel, 64, 127])))
            msgs.append((pedal[1], 0, bytes([176 + channel, 64, 0])))
        for key, at, duration, velocity in notes:
            msgs.append((at, 2, bytes([144 + channel, key, velocity])))
            msgs.append((at + duration, 1, bytes([128 + channel, key, 0])))
    track = bytearray.fromhex("00 ff 51 03 07 a1 20")
    last = 0
    for at, _, msg in sorted(msgs):
        track.extend(delta(at - last) + msg)
        last = at
    track.extend(bytes.fromhex("00 ff 2f 00"))
    return struct.pack(">4sIHHH4sI", b"MThd", 6, 0, 1, 500, b"MTrk", len(track)) + track


def b64(data):
    return base64.b64encode(data).decode("ascii")


def publish(sounds):
    clips = []
    voices = VOICES + ["Duet"]
    phrases = list(SCORES) + ["Together"]
    guide = [[voices.index(v), phrases.index(p)] for v, p in GUIDE]
    for (voice, phrase), audio in sounds.items():
        key = keyname(voice, phrase)
        mp3 = ff(audio, "-c:a", "libmp3lame", "-b:a", "192k", "-f", "mp3", "-").stdout
        separator = " + " if phrase == "Chord" else " → "
        events = DUET["Marimba"] if voice == "Duet" else SCORES[phrase]
        notes = separator.join(NAMES[k] for k, *_ in events)
        if voice == "Duet":
            notes += "  ·  C major on the last note"
        elif phrase != "Checkmark":
            notes = voice + "  ·  " + notes
        clips.append(
            {
                "key": key,
                "v": voices.index(voice),
                "p": phrases.index(phrase),
                "notes": notes,
                "mp3": b64(mp3),
                "mid": b64((OUT / "midi" / (key + ".mid")).read_bytes()),
            }
        )
    page = Path("musical-notes.html").read_text()
    fonts = Path("../../site/public/fonts")
    for name, file in [
        ("DISPLAY", fonts / "bricolage-grotesque-latin-standard-normal.woff2"),
        ("UI", fonts / "inter-latin-wght-normal.woff2"),
        ("MARK", Path("../../app/web/splash/mark-light.svg")),
    ]:
        page = page.replace(f"__{name}__", b64(file.read_bytes()))
    music = {"clips": clips, "guide": guide, "voices": VOICES}
    (OUT / "listen.html").write_text(page.replace("__MUSIC__", json.dumps(music)))
    index = [
        "Snacklist · What sounds like “done”?",
        "",
        "Open listen.html to hear examples and try a different instrument.",
        "The same ten examples play in listen.mp3, two seconds apart.",
        "",
    ]
    for i, example in enumerate(GUIDE):
        index.append(f"{i + 1:02}   0:{i * 2:02}   {keyname(*example)}")
    index += [
        "",
        "WAV files contain the finished stereo sound with a 45 ms lead-in.",
        "MIDI files start on the beat. They hold editable notes, timing and dynamics.",
        "The sound of a MIDI file depends on the instruments in your music software.",
    ]
    (OUT / "guide.txt").write_text("\n".join(index) + "\n")
    with zipfile.ZipFile(
        OUT / "snacklist-notes.zip", "w", zipfile.ZIP_DEFLATED
    ) as archive:
        for item in ["listen.html", "listen.mp3", "guide.txt"]:
            archive.write(OUT / item, item)
        for clip in clips:
            for folder, ext in [("wav", "wav"), ("midi", "mid")]:
                item = f"{folder}/{clip['key']}.{ext}"
                archive.write(OUT / item, item)


def check_score(second, first_hold, second_hold, finish, ring, piano_extension, trim):
    """Keep 10's pitches and the small roll of its piano chord. All times are ms."""
    return {
        "Marimba": [
            (67, 0, first_hold, 78),
            (64, second, second_hold, 65),
            (72, finish, ring, 83),
        ],
        "Piano": [
            (key, at - 318 + finish, duration + piano_extension, vel - trim)
            for key, at, duration, vel in DUET["Piano"]
        ],
    }


CRISP = check_score(66, 27, 34, 185, 640, 262, 4)


def stroke_audition():
    folder = Path("out/legato")
    folder.mkdir(exist_ok=True, parents=True)
    first, second, last = DUET["Marimba"]
    change = second[1]
    stop = change + second[2]
    held = (first[0], first[1], stop, first[3])
    original = render(DUET)
    gain = np.max(abs(master(original))) / np.max(abs(original))

    def sustain(y):
        # Let G ring throughout E, then damp the bar before the piano enters.
        t = np.arange(len(y))[:, None] / RATE
        return y * np.exp(2.07 * np.minimum(t, 0.125)) * ramp((0.309 - t) / 0.108)

    def bend(ms):
        return ramp((ms - change + 48) / 48)

    def glide(y):
        # Read the same strike continuously, reaching E at its original onset.
        t = np.arange(len(y)) / RATE
        speed = 2 ** ((second[0] - first[0]) * bend(t * 1000) / 12)
        pos = np.cumsum(speed) - speed
        bar = np.column_stack([np.interp(pos, np.arange(len(y)), ch) for ch in y.T])
        return sustain(bar) * (1 + 0.22 * ramp((t[:, None] - 0.065) / 0.08))

    # Set a three-semitone MIDI bend range on the marimba channel only.
    rpn = [(101, 0), (100, 0), (6, 3), (38, 0), (101, 127), (100, 127)]
    controls = [(0, i - 6, bytes([176, cc, v])) for i, (cc, v) in enumerate(rpn)]
    for ms in range(change - 48, change + 1):
        value = round(8192 * (1 - bend(ms)))
        controls.append((ms, 0, bytes([224, value & 127, value >> 7])))
    controls.append((last[1] - 1, 0, bytes([224, 0, 64])))

    demo, files = [], []
    for name, opening, notes, automation in [
        ("a-overlap", sustain, [held, second, last], []),
        ("b-glide", glide, [held, last], controls),
    ]:
        score = {**DUET, "Marimba": notes}
        y = render(score, opening=opening) * gain
        demo.extend([y, np.zeros((frames(0.4), 2))])
        wav, mid = folder / (name + ".wav"), folder / (name + ".mid")
        ff(y, "-c:a", "pcm_s24le", str(wav))
        mid.write_bytes(midi(score, controls=automation))
        files.extend([wav, mid])
    preview = folder / "compare.mp3"
    ff(
        np.concatenate(demo),
        "-c:a",
        "libmp3lame",
        "-b:a",
        "256k",
        "-metadata",
        "title=Snacklist · A Overlap / B Glide",
        str(preview),
    )
    with zipfile.ZipFile(
        folder / "snacklist-legato.zip", "w", zipfile.ZIP_DEFLATED
    ) as archive:
        for item in [preview, *files]:
            archive.write(item, item.name)


def pedal_audition():
    folder = Path("out/sustain")
    folder.mkdir(exist_ok=True, parents=True)
    demo = []
    files = []
    for name, score, crisp in [("10-original", DUET, False), ("a-crisp", CRISP, True)]:
        chord = score["Piano"][0][1]
        pedal = (chord - 22, chord + 2450)
        # Match the original attack level independently of the longer decay.
        original = render(score, check_off=crisp)
        gain = np.max(abs(master(original))) / np.max(abs(original))
        y = render(score, check_off=crisp, pedal=pedal) * gain
        demo.extend([y, np.zeros((frames(4) - len(y), 2))])
        wav = folder / (name + "-sustain.wav")
        mid = wav.with_suffix(".mid")
        ff(y, "-c:a", "pcm_s24le", str(wav))
        mid.write_bytes(midi(score, pedal=pedal))
        files.extend([wav, mid])
    preview = folder / "sustain.mp3"
    ff(
        np.concatenate(demo),
        "-c:a",
        "libmp3lame",
        "-b:a",
        "256k",
        "-metadata",
        "title=Snacklist · Sustain pedal · Original 10 / A",
        str(preview),
    )
    with zipfile.ZipFile(
        folder / "snacklist-sustain.zip", "w", zipfile.ZIP_DEFLATED
    ) as archive:
        for item in [preview, *files]:
            archive.write(item, item.name)


def check_audition():
    folder = Path("out/duet")
    folder.mkdir(exist_ok=True, parents=True)
    scores = {
        "a-crisp": CRISP,
        "b-flick": check_score(48, 18, 21, 132, 510, 172, 5),
        "c-linger": check_score(79, 39, 44, 318, 740, 358, 5),
    }
    silence = np.zeros((frames(0.4), 2))
    demo = [master(render(DUET)), silence]
    listing = ["Snacklist · Layered checkmark", "", "0:00   Original 10"]
    files = []
    for i, (name, parts) in enumerate(scores.items(), 1):
        y = master(render(parts, check_off=True))
        demo.extend([y, silence])
        wav, mid = folder / (name + ".wav"), folder / (name + ".mid")
        ff(y, "-c:a", "pcm_s24le", str(wav))
        mid.write_bytes(midi(parts))
        files.extend([wav, mid])
        first, second, last = parts["Marimba"]
        listing.append(
            f"0:0{2 * i}   {name}   G and E start {second[1]} ms apart, "
            f"held {first[2]} and {second[2]} ms. C starts at {last[1]} ms and rings for {last[2]} ms before release."
        )
        print(name, measure(y))
    guide = folder / "guide.txt"
    guide.write_text("\n".join(listing) + "\n")
    preview = folder / "compare.mp3"
    ff(
        np.concatenate(demo),
        "-c:a",
        "libmp3lame",
        "-b:a",
        "256k",
        "-metadata",
        "title=Snacklist · Original 10 / A / B / C",
        str(preview),
    )
    with zipfile.ZipFile(
        folder / "snacklist-duets.zip", "w", zipfile.ZIP_DEFLATED
    ) as archive:
        for item in [preview, guide, *files]:
            archive.write(item, item.name)


B_MARIMBA = [(64, 238, 152, 64), (60, 592, 189, 57), (72, 889, 376, 75)]


def connection_scores():
    """Three synchronized cues, interchangeable under any of the three drawings."""
    root = Path("out/connection")
    root.mkdir(exist_ok=True, parents=True)
    # One shared gesture at 30 fps. First contact on frame 18, upstroke on 27.
    # Give the two instruments slightly different attacks, as two hands would.
    scores = {
        "A": {
            "Marimba": [(67, 94, 238, 70), (64, 593, 230, 60), (72, 897, 323, 73)],
            "Piano": [
                (64, 298, 342, 52),
                (55, 600, 408, 40),
                (48, 885, 441, 45),
                (64, 904, 472, 48),
                (72, 916, 397, 40),
            ],
        },
        "B": {
            "Guitar": [
                (60, 77, 269, 60),
                (67, 394, 365, 61),
                (64, 589, 320, 49),
                (60, 882, 490, 60),
                (67, 899, 532, 51),
                (72, 911, 509, 43),
            ],
            "Marimba": B_MARIMBA,
        },
        "C": {
            "Piano": [
                (64, 140, 540, 52),
                (60, 591, 525, 47),
                (48, 886, 543, 41),
                (55, 903, 561, 35),
                (67, 912, 574, 49),
            ],
            "Marimba": [(55, 300, 372, 46), (60, 605, 321, 41), (67, 896, 344, 49)],
        },
    }
    for name, parts in scores.items():
        aligned = {
            voice: [(k, at - round(1000 * LEAD), d, v) for k, at, d, v in events]
            for voice, events in parts.items()
        }
        y = master(render(aligned, seconds=2.4))
        print("Connection", name, measure(y))
        ff(y, "-c:a", "pcm_s24le", str(root / f"{name}.wav"))
        (root / f"{name}.mid").write_bytes(midi(parts))


def marimba_studies():
    # First isolate B's exact marimba performance, then change only the mallet.
    # The other edits move freely around contact (600 ms) and lift (900 ms).
    return [
        ("Solo", "The marimba from B on its own", 0, B_MARIMBA),
        ("Firm touch", "Same notes, a sharper wooden tap", 0.94, B_MARIMBA),
        (
            "Skip",
            "Three quick taps lead into the check",
            0.60,
            [
                (60, 127, 122, 67),
                (64, 261, 108, 61),
                (67, 392, 143, 69),
                (64, 598, 121, 55),
                (72, 895, 390, 78),
            ],
        ),
        (
            "Two hands",
            "A lower part joins the last note",
            0.43,
            [
                (67, 300, 204, 73),
                (64, 590, 190, 62),
                (55, 877, 361, 45),
                (60, 890, 394, 53),
                (72, 899, 440, 77),
            ],
        ),
        (
            "Just the check",
            "Two notes at the merge and lift",
            0.75,
            [
                (60, 591, 162, 65),
                (67, 897, 316, 77),
            ],
        ),
    ]


def marimba_part(events, firmness):
    aligned = [(k, at - round(1000 * LEAD), d, v) for k, at, d, v in events]
    return render({"Marimba": aligned}, seconds=2.4, firmness=firmness)


def marimba_scores(*, combined=False):
    """Compare one instrument under the selected three-stroke animation."""
    root = Path("out/marimba-check" if combined else "out/marimba")
    root.mkdir(exist_ok=True, parents=True)
    playlist = {}
    audio = []
    studies = marimba_studies()
    if combined:
        # Keep Skip through the E4 at the merge (598 ms). Replace only its
        # final C5 with the complete three-note ending from Two hands.
        skip, hands = studies[2:4]
        taps, chord = skip[3][:-1], hands[3][-3:]
        mix = marimba_part(taps, skip[2]) + marimba_part(chord, hands[2])
        y = master(mix)
        print("3 + 4", measure(y))
        ff(y, "-c:a", "pcm_s24le", str(root / "mix.wav"))
        (root / "mix.mid").write_bytes(midi({"Marimba": taps + chord}))
        playlist["mix"] = {
            "title": "One list",
            "sound": "Three taps, E on the check, then the chord",
        }
        audio.append(y)
        studies = [skip, hands]
    for index, (name, description, firmness, events) in enumerate(studies, 1):
        # Leading zeros preserve the source labels and JS insertion order.
        i = f"{index + 2:02}" if combined else str(index)
        y = master(marimba_part(events, firmness))
        print(i, name, measure(y))
        ff(y, "-c:a", "pcm_s24le", str(root / f"{i}.wav"))
        (root / f"{i}.mid").write_bytes(midi({"Marimba": events}))
        playlist[str(i)] = {"title": name, "sound": description}
        audio.append(y)
    (root / "scores.json").write_text(json.dumps(playlist))
    ff(
        np.concatenate(audio),
        "-c:a",
        "libmp3lame",
        "-b:a",
        "256k",
        str(root / "compare.mp3"),
    )


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    variants = parser.add_mutually_exclusive_group()
    variants.add_argument(
        "--duet",
        action="store_true",
        help="Render the three check-off edits of example 10",
    )
    variants.add_argument(
        "--sustain",
        action="store_true",
        help="Play 10 and A with the piano sustain pedal",
    )
    variants.add_argument(
        "--legato", action="store_true", help="Connect only the opening notes of 10"
    )
    variants.add_argument(
        "--connection", action="store_true", help="Score the connection studies"
    )
    variants.add_argument(
        "--marimba", action="store_true", help="Marimba variations for motion B"
    )
    variants.add_argument(
        "--marimba-mix",
        action="store_true",
        help="Play the first four notes of 3 with the chord from 4",
    )
    args = parser.parse_args()
    if args.marimba_mix:
        marimba_scores(combined=True)
        return
    if args.marimba:
        marimba_scores()
        return
    if args.connection:
        connection_scores()
        return
    if args.legato:
        stroke_audition()
        return
    if args.sustain:
        pedal_audition()
        return
    if args.duet:
        check_audition()
        return
    for folder in ("wav", "midi"):
        (OUT / folder).mkdir(exist_ok=True, parents=True)
    sounds = {}
    for voice, phrase in [(v, p) for v in VOICES for p in SCORES] + [GUIDE[-1]]:
        parts = DUET if voice == "Duet" else {voice: SCORES[phrase]}
        y = master(render(parts))
        key = keyname(voice, phrase)
        sounds[voice, phrase] = y
        ff(y, "-c:a", "pcm_s24le", str(OUT / "wav" / (key + ".wav")))
        (OUT / "midi" / (key + ".mid")).write_bytes(midi(parts))
    demo = []
    for i, example in enumerate(GUIDE, 1):
        y = sounds[example]
        print(i, *example, measure(y))
        demo.extend([y, np.zeros((frames(0.4), 2))])
    ff(
        np.concatenate(demo),
        "-c:a",
        "libmp3lame",
        "-b:a",
        "256k",
        "-metadata",
        "title=Snacklist • Ten ways to play a checkmark",
        str(OUT / "listen.mp3"),
    )
    publish(sounds)


if __name__ == "__main__":
    main()
