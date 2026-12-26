"""Build the Quick Add comparison from the working Market list study."""
import argparse
import json
import subprocess
import sys
import zipfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / "lists"))
from compile_lists import OUT, compose


def build():
    parser = argparse.ArgumentParser()
    study = parser.add_mutually_exclusive_group()
    study.add_argument("--mobile", action="store_true")
    study.add_argument("--focus", action="store_true")
    parser.add_argument("frames", nargs="?", type=Path)
    args = parser.parse_args()
    roles = json.loads((HERE.parent / "controls/roles.json").read_text())

    def source(name, extension):
        body = (HERE / f"{name}.{extension}").read_text()
        if args.mobile or args.focus:
            body += "\n" + (HERE / f"mobile.{extension}").read_text()
        if args.focus:
            body += "\n" + (HERE / f"focus.{extension}").read_text()
        return body

    products = json.loads(subprocess.check_output(
        ["node", str(HERE.parent / "products/scenes.mjs"), "focus"],
        text=True,
    ))
    html, licenses = compose(
        (HERE / "page.html").read_text(),
        source("entry", "css"),
        source("entry", "js"),
        extra={"roles": roles, "products": products},
    )
    suffix = "focus" if args.focus else "mobile" if args.mobile else ""
    dest = OUT / ("quick-add" + ("-" + suffix if suffix else "") + ".html")
    dest.write_text(html)
    if args.frames:
        frames = sorted(args.frames.glob("*.png"))
        if not frames:
            raise ValueError("No Quick Add frames found")
        archive = "Snacklist-Quick-Add" + ("-" + suffix.title() if suffix else "") + ".zip"
        notes = HERE / ((suffix.upper() if suffix else "REVIEW") + ".md")
        with zipfile.ZipFile(OUT / archive, "w", zipfile.ZIP_DEFLATED) as z:
            for file in [dest, notes, *licenses]:
                z.write(file, file.name)
            for frame in frames:
                z.write(frame, ("browser/" if args.focus else "flutter/") + frame.name)
    print(dest)


if __name__ == "__main__":
    build()
