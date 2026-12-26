"""One suggested sequence across all 17 actions, using the original picture cuts."""

import json

import numpy as np
from auditions import INK
from build import reel_picture
from sounds import R, decode, encode, n
from variations import ms


def main():
    work = INK / "work"
    data = json.loads((work / "data.json").read_text())
    cuts = data["items"]
    track = np.zeros((n(sum(c["shots"][0]["time"] for c in cuts)), 2))
    labels, checks = [], []
    start = 0
    for cue, letter in zip(cuts, data["flow"], strict=True):
        shot = cue["shots"][0]
        option = next(o for o in cue["options"] if o["letter"] == letter)
        labels.append(letter + "    ·    " + option["title"])
        wav = decode(INK / option["filename"])
        for hit in shot["hits"]:
            at = start + n(hit) - ms(option["lead"])
            assert start <= at and at + len(wav) <= start + n(shot["time"])
            track[at : at + len(wav)] += wav
            checks.append((at, wav))
        start += n(shot["time"])
    assert np.max(abs(track)) < 0.9 and start == len(track)
    picture = work / "one-pass.mp4"
    reel_picture(cuts, labels, picture, work / "one-pass.txt")
    movie = INK / "one-pass.mp4"
    encode(
        track,
        "-i",
        picture,
        "-map",
        "1:v:0",
        "-map",
        "0:a:0",
        "-c:v",
        "copy",
        "-c:a",
        "aac",
        "-b:a",
        "208k",
        "-movflags",
        "+faststart",
        movie,
    )
    actual = decode(movie)
    assert abs(len(actual) - len(track)) < 1024
    matches = [
        np.corrcoef(actual[start : start + len(w), 0], w[:, 0])[0, 1]
        for start, w in checks
    ]
    assert min(matches) > 0.97, matches
    print(
        len(matches),
        "cues verified,",
        start / R,
        "seconds",
        movie.stat().st_size,
        "bytes",
    )


if __name__ == "__main__":
    main()
