"""Compile a portable design review, keeping all new tokens outside production."""

import base64
import csv
import json
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
OUT = HERE / "out"


def data(path, mime):
    return "data:" + mime + ";base64," + base64.b64encode(path.read_bytes()).decode()


def ratio(hex1, hex2):
    def luminance(code):
        channels = [int(code[i : i + 2], 16) / 255 for i in [1, 3, 5]]
        return sum(
            w * (c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4)
            for c, w in zip(channels, [0.2126, 0.7152, 0.0722])
        )

    l, h = sorted([luminance(hex1), luminance(hex2)])
    return (h + 0.05) / (l + 0.05)


def build():
    OUT.mkdir(exist_ok=True)
    directions = json.loads((HERE / "directions.json").read_text())
    contrast = []
    for name, d in directions.items():
        for mode in ("light", "dark", "campaign"):
            pairs = (
                [("ink", "ground"), ("onCta", "cta")]
                + ([("accent", "ground")] if name != "A" else [])
                if mode == "campaign"
                else [
                    (fg, bg)
                    for fg in ("ink", "quiet", "accent")
                    for bg in ("paper", "card")
                ]
                + [("onAction", "action"), ("ink", "tint")]
            )
            for fg, bg in pairs:
                result = ratio(d[mode][fg], d[mode][bg])
                contrast.append([name, mode, fg, bg, round(result, 2)])
                assert result >= 4.5, contrast[-1]
    with (OUT / "contrast.csv").open("w", newline="") as f:
        csv.writer(f).writerows(
            [["direction", "mode", "foreground", "background", "ratio"], *contrast]
        )
    fonts = ROOT / "site/public/fonts"
    faces = {
        "Bricolage": fonts / "bricolage-grotesque-latin-standard-normal.woff2",
        "Inter": fonts / "inter-latin-wght-normal.woff2",
        "Fraunces": HERE / "fonts/fraunces-latin.woff2",
    }
    css = "".join(
        "@font-face{font-family:"
        + name
        + ";font-weight:100 900;font-style:normal;src:url("
        + data(file, "font/woff2")
        + ') format("woff2")}\n'
        for name, file in faces.items()
    )
    licenses = "\n".join(
        path.read_text()
        for path in [
            fonts / "OFL-bricolage-grotesque.txt",
            fonts / "OFL-inter.txt",
            HERE / "fonts/OFL-fraunces.txt",
        ]
    )
    marks = {
        key: (HERE / "art" / f"{d['name'].lower()}.svg").read_text()
        for key, d in directions.items()
    }
    stories = ["oil", "yogurt"]
    art = {k: (HERE / "art" / f"{k}.svg").read_text() for k in stories}
    photo = {k: data(HERE / "art" / f"{k}.webp", "image/webp") for k in stories}
    brand = ROOT / "design/brand"
    cues = {
        row["id"].split("-")[0]: data(brand / row["file"], "audio/wav")
        for row in csv.DictReader((brand / "cue-sheet.csv").open())
        if row["id"][:2] in ("01", "02", "03")
    }
    current = json.loads((ROOT / "design/tokens/snacklist.tokens.json").read_text())
    shared = {
        k: v["$value"]["value"]
        for k, v in current["motion"]["duration"].items()
        if not k.startswith("$")
    }
    gold = ROOT / "app/test/design/goldens"
    samples = [
        data(gold / name, "image/png")
        for name in ["components-light.png", "rd1/components-de-light-x0.85.png"]
    ]
    marks["original"] = (ROOT / "app/web/splash/mark-light.svg").read_text()
    payload = {
        "samples": samples,
        "directions": directions,
        "marks": marks,
        "art": art,
        "photo": photo,
        "cues": cues,
        "motion": shared,
    }
    html = (HERE / "board.html").read_text()
    html = html.replace(
        "</body>", '<template id="font-licenses">' + licenses + "</template></body>"
    )
    html = (
        html.replace("/*STYLES*/", css + (HERE / "board.css").read_text())
        .replace("/*SCRIPT*/", (HERE / "board.js").read_text())
        .replace(
            "/*DATA*/", json.dumps(payload, separators=(",", ":"), ensure_ascii=False)
        )
    )
    (OUT / "review.html").write_text(html)
    print(f"{len(contrast)} contrast samples checked. Wrote {len(html):,} characters.")


if __name__ == "__main__":
    build()
