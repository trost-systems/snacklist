#!/usr/bin/env python3
"""Check a Royal Errand master and optionally extract a compact review sheet."""
import argparse
import json
import math
from pathlib import Path
import re
import subprocess


def run(*cmd):
    result = subprocess.run(cmd, capture_output=True, text=True)
    if result.returncode:
        raise SystemExit(result.stderr.strip() or f"{cmd[0]} failed")
    return result


def picture(path):
    return run("ffmpeg", "-v", "error", "-i", path, "-map", "0:v:0",
               "-c", "copy", "-f", "hash", "-hash", "sha256", "-").stdout.strip()


def sheet(path, target, frames, width, cols):
    select = "+".join(f"eq(n,{n})" for n in frames)
    rows = math.ceil(len(frames) / cols)
    layout = (f"select='{select}',scale={width}:-2,"
              f"tile={cols}x{rows}:padding=3:color=0x142636")
    run("ffmpeg", "-v", "error", "-xerror", "-n", "-i", path, "-an",
        "-vf", layout, "-frames:v", "1", "-q:v", "2", target)
    if not target.is_file() or not target.stat().st_size:
        raise SystemExit(f"No frames written to {target}")
    print(target, "at", ", ".join(f"{n / 25:.2f}" for n in frames), "s")


def media_bytes(path, *args):
    return subprocess.check_output(["ffmpeg", "-v", "error", "-xerror", "-i", path, *args, "-"])


def check_signoff(path, directory, count):
    """Compare the exported tail against the Dewdrop picture and lossless mix."""
    from array import array

    if count <= 60:
        raise SystemExit("Expected footage before the 60-frame sign-off")
    first = count - 60
    scale = "scale=108:135:flags=area,format=rgb24"
    raw = ("-an", "-frames:v", "60", "-f", "rawvideo")
    ref = media_bytes(directory / "dewdrop-4x5.mp4", "-vf", "fps=25:round=near," + scale, *raw)
    act = media_bytes(path, "-vf", f"trim=start_frame={first},setpts=PTS-STARTPTS," + scale, *raw)
    stride = 108 * 135 * 3
    if len(ref) != 60 * stride or len(act) != len(ref):
        raise SystemExit("Sign-off must last 60 frames")
    errors = [sum(abs(a - b) for a, b in zip(act[i:i + stride], ref[i:i + stride])) / stride
              for i in range(0, len(ref), stride)]
    if max(errors) > 2:
        raise SystemExit(f"Unexpected sign-off picture at frame {first + errors.index(max(errors))}")

    # Compare decoded samples at the exact join. AAC introduces small errors.
    # A missing tap, different gain or shifted phrase must fail this check.
    pcm = ("-vn", "-ac", "2", "-ar", "44100", "-f", "s16le")
    expected = array("h", media_bytes(directory / "dewdrop.wav", *pcm))
    received = array("h", media_bytes(path, "-af",
                     f"atrim=start_sample={first * 1764}:end_sample={count * 1764}", *pcm))
    if len(expected) != 2 * 60 * 1764 or len(received) != len(expected):
        raise SystemExit("Incomplete sign-off audio")
    power = sum(a * a for a in expected)
    noise = sum((a - b) ** 2 for a, b in zip(expected, received))
    if not power or noise / power > 0.01:
        raise SystemExit("Check Dewdrop timing, level and source at the end of the score")
    print(f"Sign-off matches at {first / 25:.2f} s, 60 frames and 2.4 s of stereo Dewdrop audio")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("film", type=Path)
    parser.add_argument("--signoff", type=Path, help="directory with the approved Dewdrop MP4 and WAV")
    parser.add_argument("--original", type=Path, help="require an unchanged video stream")
    parser.add_argument("--sheets", type=Path, help="new sheets in this directory")
    parser.add_argument("--at", type=float, nargs="+", help="seconds for close inspection")
    args = parser.parse_args()
    if args.at and not args.sheets:
        parser.error("--at requires --sheets")
    path = args.film.resolve()
    data = json.loads(run("ffprobe", "-v", "error", "-show_streams", "-of", "json", path).stdout)
    streams = data["streams"]
    if sorted(s["codec_type"] for s in streams) != ["audio", "video"]:
        raise SystemExit("Expected one picture and one soundtrack")
    video, sound = sorted(streams, key=lambda s: s["codec_type"], reverse=True)
    for stream, expected in [(video, dict(codec_name="h264", width=1080, height=1350,
                                          avg_frame_rate="25/1", pix_fmt="yuv420p")),
                             (sound, dict(codec_name="aac", channels=2, sample_rate="44100"))]:
        for key, value in expected.items():
            if stream.get(key) != value:
                raise SystemExit(f"{key} is {stream.get(key)}, expected {value}")
        if abs(float(stream["start_time"])) > .001:
            raise SystemExit("Stream does not start at zero")
    duration, count = float(video["duration"]), int(video["nb_frames"])
    if abs(duration - count / 25) > .001 or abs(float(sound["duration"]) - duration) > .04:
        raise SystemExit("Check duration, frame count and audio alignment")
    print(f"{count} frames, {duration:.2f} s, 1080 × 1350 at 25 fps, stereo AAC")
    if args.signoff:
        check_signoff(path, args.signoff, count)
    if args.original:
        if picture(path) != picture(args.original.resolve()):
            raise SystemExit("Picture differs from original")
        print("Video stream matches the original")
    log = run("ffmpeg", "-nostats", "-hide_banner", "-xerror", "-i", path,
              "-af", "ebur128=peak=true", "-f", "null", "-").stderr
    summary = log.rsplit("Summary:", 1)[-1]
    level = re.search(r"I:\s+([-\d.]+) LUFS", summary)
    peak = re.search(r"Peak:\s+([-\d.]+) dBFS", summary)
    if not level or not peak:
        raise SystemExit("Check for silence or missing EBU R128 measurements")
    print(f"Integrated {level[1]} LUFS, true peak {peak[1]} dBTP")
    if float(peak[1]) >= 0:
        raise SystemExit("True peak reaches full scale")
    if not -17 <= float(level[1]) <= -13 or float(peak[1]) > -1:
        print("Review by ear against an approved episode before delivery")
    if args.sheets:
        times = args.at or []
        if any(not 0 <= t < duration for t in times):
            parser.error("--at times must be inside the film")
        args.sheets.mkdir(parents=True, exist_ok=True)
        base = args.sheets / path.stem
        sheet(path, fpath(base, "story"), sorted({*range(0, count, 25), count-1}), 200, 6)
        if times:
            frames = sorted({n for t in times for n in range(round(t*25)-2, round(t*25)+3, 2)
                             if 0 <= n < count})
            sheet(path, fpath(base, "beats"), frames, 358, 3)


def fpath(base, label):
    return base.with_name(f"{base.name}-{label}.jpg")


if __name__ == "__main__":
    main()
