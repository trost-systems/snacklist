"""Portable Pop study. Build from the repository's existing fonts, mark and cues."""

import csv
import json
import subprocess
import sys
import zipfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
STUDIO = HERE.parent
sys.path.insert(0, str(STUDIO))
from build import OUT, ROOT, data, ratio


def shared_assets(themes):
    fonts = ROOT / "site/public/fonts"
    faces = {
        "Bricolage": fonts / "bricolage-grotesque-latin-standard-normal.woff2",
        "Inter": fonts / "inter-latin-wght-normal.woff2",
    }
    css = "".join(
        "@font-face{font-family:"
        + name
        + ";font-weight:100 900;font-style:normal;src:url("
        + data(file, "font/woff2")
        + ') format("woff2")}\n'
        for name, file in faces.items()
    )
    brand = ROOT / "design/brand"
    with (brand / "cue-sheet.csv").open() as f:
        cues = {
            row["id"][:2]: [
                data(brand / row["file"], "audio/wav"),
                int(row["app_trial_db"]),
            ]
            for row in csv.DictReader(f)
            if row["id"][:2] in ("01", "02", "03")
        }
    current = json.loads((ROOT / "design/tokens/snacklist.tokens.json").read_text())
    motion = {
        k: v["$value"]["value"]
        for k, v in current["motion"]["duration"].items()
        if not k.startswith("$")
    }
    payload = {
        "themes": themes,
        "cues": cues,
        "motion": motion,
        "icons": json.loads((HERE / "material.json").read_text()),
        "mark": (STUDIO / "art/pop.svg").read_text(),
    }
    notices = [
        fonts / "OFL-bricolage-grotesque.txt",
        fonts / "OFL-inter.txt",
        HERE / "MaterialIcons_LICENSE.txt",
    ]
    credits = (
        "Material Icons by Google · https://fonts.google.com/icons · Outlines extracted from the Flutter SDK and scaled into SVG.\n"
        + "\n".join(path.read_text() for path in notices)
    )
    return payload, css, notices, credits


def build():
    OUT.mkdir(exist_ok=True)
    themes = json.loads((HERE / "themes.json").read_text())
    rows = []
    for name, palette in themes.items():

        def sample(foreground, background, label, theme=name):
            contrast = ratio(foreground, background)
            if contrast < 4.5:
                raise ValueError((theme, label, contrast))
            rows.append([theme, label, foreground, background, round(contrast, 2)])

        for area in ("cover", "action"):
            sample("#29151c", palette[area], area)
        for mode in ("light", "dark"):
            paper, ink, muted, tint = (
                palette[mode][role] for role in ("paper", "ink", "muted", "tint")
            )
            sample(ink, paper, mode + " row")
            sample(muted, paper, mode + " detail")
            sample(ink, tint, mode + " added")
            sample(muted, tint, mode + " added detail")
    with (OUT / "pop-contrast.csv").open("w", newline="") as f:
        csv.writer(f).writerows(
            [["theme", "use", "foreground", "background", "ratio"], *rows]
        )
    payload, css, notices, credits = shared_assets(themes)
    html = (
        (HERE / "page.html")
        .read_text()
        .replace(
            "/*STYLE*/",
            css + (HERE / "market.css").read_text() + (HERE / "pop.css").read_text(),
        )
        .replace("/*ART*/", (HERE / "art.js").read_text())
        .replace("/*SCRIPT*/", (HERE / "app.js").read_text())
        .replace(
            "/*DATA*/", json.dumps(payload, separators=(",", ":"), ensure_ascii=False)
        )
        .replace("</body>", '<template id="credits">' + credits + "</template></body>")
    )
    (OUT / "pop.html").write_text(html)
    print(f"{len(rows)} color pairs passed, {len(html):,} characters.")
    export_script = "\n".join(
        [
            "const themes = " + json.dumps(themes) + ";",
            (HERE / "art.js").read_text(),
            (HERE / "print-art.js").read_text(),
        ]
    )
    assets = json.loads(
        subprocess.run(
            ["node", "-"],
            input=export_script,
            capture_output=True,
            check=True,
            text=True,
        ).stdout
    )
    with zipfile.ZipFile(
        OUT / "Snacklist-Pop.zip", "w", compression=zipfile.ZIP_DEFLATED
    ) as z:
        for path in [
            OUT / "pop.html",
            OUT / "pop-contrast.csv",
            HERE / "themes.json",
            HERE / "NOTES.md",
            STUDIO / "art/pop.svg",
            *notices,
        ]:
            z.write(path, path.name)
        for key, svg in assets.items():
            if "var(" in svg:
                raise ValueError(f"Unresolved theme in {key}")
            z.writestr(key, svg)
    print(f"Packaged the study and {len(assets)} illustrations.")


if __name__ == "__main__":
    build()
