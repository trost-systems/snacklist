"""List Snacklist cues, calculate film placements or render a stereo effects track."""

import argparse
import csv
import subprocess
from fractions import Fraction
from pathlib import Path

BRAND = Path(__file__).resolve().parents[4] / "design" / "brand"
RATE = 48000


def catalog():
    with (BRAND / "cue-sheet.csv").open(encoding="utf-8-sig", newline="") as src:
        for row in csv.DictReader(src):
            cue = row["id"]
            # The editor supplies the shot start for the logo, not its first tap.
            lead = 0 if cue.startswith("17-") else int(row["anchor_ms"])
            yield cue, row["action"], lead, BRAND / row["file"]
    for k in (1, 2):
        yield f"key{k}", f"Single T10-B stroke {k}", 10, BRAND / f"sounds/T10-B-{k}.wav"


def render(events, output):
    args = ["ffmpeg", "-nostdin", "-v", "error", "-n"]
    delays = []
    for i, (path, start) in enumerate(events):
        args.extend(["-i", str(path)])
        delays.append(f"[{i}:a]adelay={start}S:all=1[a{i}]")
    inputs = "".join(f"[a{i}]" for i in range(len(events)))
    mix = f"{inputs}amix=inputs={len(events)}:normalize=0:duration=longest"
    args.extend(["-filter_complex", ";".join([*delays, mix])])
    args.extend(["-ar", str(RATE), "-c:a", "pcm_s24le", str(output.resolve())])
    subprocess.run(args, check=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "events",
        nargs="*",
        metavar="ID@TIME",
        help="Contact in seconds or frame/fps, e.g. 04@3 09F@95/30. For 17 use the shot start.",
    )
    parser.add_argument("--out", type=Path, help="Write a new .wav using FFmpeg")
    args = parser.parse_args()
    if args.out:
        if not args.events or args.out.suffix.lower() != ".wav":
            parser.error("--out needs at least one event and a .wav destination")
        # Some FFmpeg builds exit successfully when -n refuses an existing file.
        if args.out.exists() or args.out.is_symlink():
            parser.error(f"{args.out} already exists. Choose a new filename.")
    by_id = {}
    for cue, action, lead, path in catalog():
        if not path.is_file():
            parser.error(f"Missing master {path}")
        by_id[cue] = by_id[cue.split("-", 1)[0]] = (path, lead)
        if not args.events:
            print(f"{cue:12} {action:22} {path.relative_to(BRAND)}")
    events = []
    for event in args.events:
        name, _, time = event.partition("@")
        if name == "16":
            parser.error(
                "Choose a landing for this object in the edit. 16 has no shared sound."
            )
        if name not in by_id:
            parser.error(f"Unknown cue {name!r}. Run without arguments to list cues.")
        path, lead = by_id[name]
        try:
            contact = Fraction(time)
        except (ValueError, ZeroDivisionError):
            parser.error(f"Use ID@seconds or ID@frame/fps, got {event!r}")
        start = round(contact * RATE) - lead * (RATE // 1000)
        if start < 0:
            parser.error(f"{event} needs {lead} ms of lead before contact")
        print(f"{start:9} samples  {start / RATE:10.6f} s  {path.relative_to(BRAND)}")
        events.append((path, start))
    if args.out:
        try:
            render(events, args.out)
        except (OSError, subprocess.CalledProcessError) as error:
            parser.exit(1, f"Could not render {args.out}: {error}\n")


if __name__ == "__main__":
    main()
