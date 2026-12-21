"""Rebuild the local, two-view Market study."""

import json
import sys
import zipfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
POP = HERE.parent / "pop"
sys.path.insert(0, str(POP))
from compile_pop import OUT, data, shared_assets


def compose(page, styles, script, *, extra=None):
    OUT.mkdir(exist_ok=True)
    kit, css, licenses, credits = shared_assets(
        json.loads((POP / "themes.json").read_text())
    )
    kit["icons"].update(json.loads((HERE / "material.json").read_text()))
    kit["sample"] = data(HERE / "shampoo.webp", "image/webp")
    if extra:
        kit.update(extra)
    css += (
        (POP / "market.css")
        .read_text()
        .replace("#app", ".device")
        .replace("#scroller", ".scroll")
        .replace("#items", ".rows")
    )
    html = (
        page.replace("/*STYLE*/", css + (HERE / "lists.css").read_text() + styles)
        .replace(
            "/*SCRIPT*/",
            (POP / "art.js").read_text()
            + "\n"
            + (HERE / "lists.js").read_text()
            + "\n"
            + (HERE / "quick.js").read_text()
            + "\n"
            + (HERE / "edit.js").read_text()
            + "\n" + script + "\nreset();",
        )
        .replace("/*KIT*/", json.dumps(kit, separators=(",", ":"), ensure_ascii=False))
        .replace("</body>", '<template id="credits">' + credits + "</template></body>")
    )
    return html, licenses


def build():
    html, licenses = compose((HERE / "page.html").read_text(), "", "")
    dest = OUT / "lists.html"
    dest.write_text(html)
    with zipfile.ZipFile(OUT / "Snacklist-Market.zip", "w", zipfile.ZIP_DEFLATED) as z:
        for path in [
            dest,
            HERE / "REVIEW.md",
            HERE / "BEHAVIOR.md",
            HERE / "shampoo.webp",
            *licenses,
        ]:
            z.write(path, path.name)
    print(f"Compiled {len(html):,} characters.")


if __name__ == "__main__":
    build()
