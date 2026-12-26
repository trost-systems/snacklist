"""Reproduce the design review inventory. Run from any working directory."""

import csv
import json
import re
from collections import Counter
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
OUT = HERE / "out"
PATTERNS = {
    "Inline color": r"\bColor\(0x[0-9a-fA-F]{8}\)",
    "Literal type size": r"\bfontSize:\s*[0-9]+(?:\.[0-9]+)?\b",
    "Button style": r"\b(?:Text|Outlined|Elevated|Filled|Icon)Button\.styleFrom\(",
    "Standard density": r"\bvisualDensity:\s*VisualDensity\.standard",
    "Numeric corner": r"\b(?:BorderRadius|Radius)\.circular\(\d+(?:\.\d+)?\)",
    "Numeric inset": r"\bEdgeInsets\.(?:symmetric|only|all|fromLTRB)\((?:\w+:\s*)?\d+",
    "Fixed motion": r"\bDuration\(milliseconds:\s*\d+",
}


def inventory():
    data = json.loads((ROOT / "design/tokens/snacklist.tokens.json").read_text())
    colors = data["color"]
    assert colors["light"].keys() == colors["dark"].keys()

    def count(group):
        return sum(not k.startswith("$") for k in group)

    dart = sorted(
        p
        for p in (ROOT / "app/lib").rglob("*.dart")
        if not p.name.endswith((".g.dart", ".freezed.dart")) and "l10n" not in p.parts
    )
    print(
        f"{count(colors['light'])} color roles in each mode, {count(data['type'])} type roles, {len(data['$extensions']['com.snacklist']['contrastPairs'])} contrast rules"
    )
    print(
        len(dart),
        "Dart sources. Literal occurrences are review leads, not a defect count.",
    )
    OUT.mkdir(exist_ok=True)
    rows = []
    for path in dart:
        for i, line in enumerate(path.read_text().splitlines(), 1):
            code = line.split("//", 1)[0].strip()
            for category, rx in PATTERNS.items():
                for m in re.finditer(rx, code):
                    rows.append(
                        (
                            category,
                            path.relative_to(ROOT).as_posix(),
                            i,
                            m.group(),
                            code,
                        )
                    )
    with (OUT / "review-points.csv").open("w", newline="") as f:
        writer = csv.writer(f)
        writer.writerow(["review", "file", "line", "match", "context"])
        writer.writerows(rows)
    for category in PATTERNS:
        paths = Counter(r[1] for r in rows if r[0] == category)
        print(
            category,
            sum(paths.values()),
            "in",
            len(paths),
            "files",
            paths.most_common(2),
        )
    styles = (ROOT / "site/public/tokens.css").read_text()
    defined = set(re.findall(r"(--hl-[a-z0-9-]+):", styles))
    for file in ("styles.css", "landing.css"):
        css = (ROOT / "site/public" / file).read_text()
        uses = set(re.findall(r"var\((--hl-[a-z0-9-]+)", css))
        print(
            file,
            len(uses),
            "token references (distinct). Missing definitions:",
            sorted(uses - defined),
        )
    return rows


if __name__ == "__main__":
    inventory()
