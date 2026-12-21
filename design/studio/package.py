"""Bundle the portable review, exported artwork and supporting notes."""

from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile

HERE = Path(__file__).resolve().parent
OUT = HERE / "out"


def bundle():
    posters = sorted((OUT / "campaign").glob("*.png"))
    assert len(posters) == 12
    files = [HERE / name for name in ("REVIEW.md", "SYSTEM.md", "directions.json")]
    files += [
        OUT / name for name in ("review.html", "contrast.csv", "review-points.csv")
    ]
    dest = OUT / "Snacklist-draft.zip"
    with ZipFile(dest, "w", compression=ZIP_DEFLATED) as archive:
        for path in files:
            archive.write(path, path.name)
        for path in posters:
            archive.write(path, "campaign/" + path.name)
        for path in sorted((HERE / "art").glob("*")):
            if path.suffix in (".webp", ".svg"):
                archive.write(path, "art/" + path.name)
        for folder in (HERE / "fonts", HERE.parents[1] / "site/public/fonts"):
            for path in sorted(folder.glob("OFL-*.txt")):
                archive.write(path, "licenses/" + path.name)
    with ZipFile(dest) as archive:
        assert archive.testzip() is None
        print(f"Verified {len(archive.namelist())} files in {dest.name}")


if __name__ == "__main__":
    bundle()
