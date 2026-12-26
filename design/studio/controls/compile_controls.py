"""Build the portable review. Optionally bundle the Flutter captures alongside it."""

import json
import sys
import zipfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
POP = HERE.parent / "pop"
sys.path.insert(0, str(POP))
from compile_pop import OUT, ROOT, shared_assets


def build():
    OUT.mkdir(exist_ok=True)
    kit, css, notices, credits = shared_assets(json.loads((POP / "themes.json").read_text()))
    del kit["mark"], kit["cues"]
    kit["roles"] = json.loads((HERE / "roles.json").read_text())
    tokens = json.loads((ROOT / "design/tokens/snacklist.tokens.json").read_text())
    kit["depth"] = {
        key: tokens["depth"][key]["$value"]["value"] for key in ("edge", "lift")
    }
    keys = (
        "done", "cancel", "quantityMinus", "quantityPlus", "itemQuantity",
        "claimMine", "retry", "editSheet",
    )
    for language in ("en", "de"):
        arb = json.loads((ROOT / f"app/l10n/app_{language}.arb").read_text())
        kit[language] = {key: arb[key] for key in keys}
    page = (
        (HERE / "page.html").read_text()
        .replace("/*CSS*/", css + (HERE / "controls.css").read_text())
        .replace("/*DATA*/", json.dumps(kit, separators=(",", ":"), ensure_ascii=False))
        .replace("/*ART*/", (POP / "art.js").read_text())
        .replace("/*JS*/", (HERE / "controls.js").read_text())
        .replace("</body>", '<template id="credits">' + credits + "</template></body>")
    )
    dest = OUT / "controls.html"
    dest.write_text(page)
    print(dest)
    if len(sys.argv) > 1:
        frames = sorted(Path(sys.argv[1]).glob("*.png"))
        if not frames:
            raise ValueError("No Flutter captures found")
        with zipfile.ZipFile(OUT / "Snacklist-Controls.zip", "w", zipfile.ZIP_DEFLATED) as z:
            for file in (dest, HERE / "REVIEW.md", *notices):
                z.write(file, file.name)
            for file in frames:
                z.write(file, "flutter/" + file.name)
            catalog = ROOT / "app/widgetbook/build/.widgetbook"
            for name in kit["themes"]:
                for mode in ("Hell", "Dunkel"):
                    image = catalog / name / "Aktionen" / f"{mode}.png"
                    if image.is_file():
                        z.write(image, f"actions/{name}-{mode}.png")
        print(f"Packaged the review and {len(frames)} Flutter captures")


if __name__ == "__main__":
    build()
