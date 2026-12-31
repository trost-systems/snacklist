"""Checked input inventories for the private Snacklist handoff."""

import base64
import csv
import gzip
import hashlib
import io
import json
import re
import stat
import struct
from pathlib import Path
from zipfile import ZipFile

PRODUCT = re.compile(r"Snacklist-Product-Illustrations-([0-9a-f]{16})\.zip")
DRAFTS = ("Web-Study", "Listing", "Platform", "Social")
LANGUAGES = ("en", "de")
THEMES = ("pickle", "berry", "lemon", "tomato")
FONTS = {
    "fonts/bricolage-grotesque-latin-standard-normal.woff2",
    "fonts/inter-latin-wght-normal.woff2",
    "fonts/LICENCES.txt",
}
LOGOS = {
    f"{cut}-{edition}.svg"
    for cut in ("horizontal", "horizontal-small")
    for edition in ("full", "ink", "reverse")
}
PLATFORM_SOURCES = {
    "lettering/symbol/" + name for name in (
        "avatar-180.png", "avatar-512.png", "maskable-192.png",
        "maskable-512.png", "tab.svg", "tab-48.png",
    )
}


def require(condition, message):
    if not condition:
        raise ValueError(message)


def digest(data):
    return hashlib.sha256(data).hexdigest()


def png_header(data):
    require(data.startswith(b"\x89PNG\r\n\x1a\n") and data[12:16] == b"IHDR" and len(data) >= 26,
            "Missing PNG header")
    return struct.unpack_from(">IIBB", data, 16)  # width, height, bit depth, colour type


def archive(source):
    """Read files by their original names. Never extract paths from a source ZIP."""
    if isinstance(source, bytes):
        source = io.BytesIO(source)
    with ZipFile(source) as bundle:
        names = set()
        for item in bundle.infolist():
            name = item.orig_filename
            require(
                name == item.filename
                and all(re.fullmatch(r"[a-zA-Z0-9][a-zA-Z0-9._-]*", bit) for bit in name.split("/"))
                and stat.S_IFMT(item.external_attr >> 16) in (0, stat.S_IFREG)
                and not item.flag_bits & 1,
                f"Unsafe or unsupported ZIP entry {name!r}",
            )
            key = name.lower()
            require(key not in names, f"Colliding ZIP entry {name}")
            names.add(key)
        for key in names:
            parts = key.split("/")
            for end in range(1, len(parts)):
                require("/".join(parts[:end]) not in names, f"ZIP file shadows directory in {key}")
        return {entry.filename: bundle.read(entry) for entry in bundle.infolist()}


def exact(files, expected, label):
    missing = sorted(expected - set(files))
    extra = sorted(set(files) - expected)
    require(not missing and not extra, f"{label} changed. Missing {missing[:3]}, unexpected {extra[:3]}")


DEWDROP = {f"dewdrop/dewdrop{suffix}" for suffix in ("-4x5.mp4", "-9x16.mp4", ".mov", ".wav", ".mid")}


def check_dewdrop(files):
    """Reject stale local exports, even if a copy was renamed."""
    manifest = Path(__file__).resolve().parents[2] / "brand/market/SHA256SUMS"
    expected = {name: sha for sha, name in (line.split("  ", 1) for line in manifest.read_text().splitlines())}
    for path in DEWDROP:
        require(path in files and digest(files[path]) == expected[path], f"Refresh {path} from the brand kit")


def sprig():
    """Only the chosen cuts, whole-list foundations and colour selection proofs."""
    names = {
        "foundations/market.css", "foundations/market.tokens.json", "foundations/contrast.csv",
        *DEWDROP,
        "proofs/controls/pickle-light-colour-en-1.png", "proofs/controls/pickle-dark-colour-en-1.png",
    }
    names.update("foundations/" + font for font in FONTS)
    for cut, width in (
        ("horizontal", 1280), ("horizontal-small", 360), ("stacked", 940),
        ("word", 1280), ("word-small", 360),
    ):
        for edition in ("ink", "reverse", "full"):
            if cut.startswith("word") and edition == "full":
                continue
            stem = f"lettering/sprig/{cut}-{edition}"
            names.add(stem + ".svg")
            if edition != "ink":
                names.add(f"{stem}-{width}.png")
    for symbol, sizes in {
        "apple-full": (48, 96, 256), "apple-small": (16, 20, 24), "apple-ink": (),
        "apple-reverse": (), "maskable": (192, 512), "avatar": (180, 512, 640, 1024),
        "tab": (16, 32, 48),
    }.items():
        stem = f"lettering/symbol/{symbol}"
        names.add(stem + ".svg")
        names.update(f"{stem}-{size}.png" for size in sizes)
    names.update(f"artwork/characters/{theme}{cut}.svg" for theme in THEMES for cut in ("", "-face"))
    starters = "bag banana basil bread cheese dough eggs flour milk oil olives pasta paste salt tomato yogurt"
    names.update(f"artwork/groceries/{item}.svg" for item in starters.split())
    return names


def check_sprig(files):
    exact(files, sprig(), "Sprig")
    check_dewdrop(files)
    branches = json.loads(files["foundations/market.tokens.json"])["color"]
    exact(branches, {"whole"}, "Colour branch")
    exact(branches["whole"], set(THEMES), "Themes")
    for theme in THEMES:
        exact(branches["whole"][theme], {"light", "dark"}, theme)
    css = files["foundations/market.css"]
    require(css.count(b'[data-market="whole"]') == css.count(b"[data-market=") == 8,
            "Expected only the eight Whole list palettes")
    contrasts = files["foundations/contrast.csv"].splitlines()[1:]
    require(contrasts and all(row.startswith(b"whole,") for row in contrasts), "Unexpected contrast table")


def check_products(name, data):
    revision = PRODUCT.fullmatch(name)
    require(revision, "Pass the explicit versioned Product-Illustrations ZIP printed by deliver.mjs --versioned")
    files = archive(data)
    sums = files.pop("SHA256SUMS")
    require(digest(sums)[:16] == revision[1], "Product filename does not match SHA256SUMS")
    actual = sorted(digest(content) + "  " + path + "\n" for path, content in files.items())
    require("".join(actual).encode() == sums, "Product files do not match SHA256SUMS")
    rows = csv.DictReader(io.StringIO(files["Index.csv"].decode("utf-8-sig")))
    expected = {"Index.csv", "Start-here.html", "Use.md"}
    vectors = {}
    for row in rows:
        key = row["ID"]
        vector = row["SVG"]
        raster = row["PNG 384 px"]
        require(key and key not in vectors and row["English"] and row["Deutsch"], f"Check product {key}")
        require(re.fullmatch(r"SVG/[a-z0-9-]+/" + re.escape(key) + r"\.svg", vector)
                and raster == "PNG/" + vector[4:-4] + ".png", f"Check product pair {key}")
        require(files[vector].startswith(b"<svg ") and png_header(files[raster]) == (384, 384, 8, 6),
                f"Expected an SVG and a transparent 384 px PNG for {key}")
        vectors[key] = files[vector].decode()
        expected.update((vector, raster))
    require(vectors, "Empty product catalogue")
    exact(files, expected, "Product catalogue")
    return vectors


def check_library(page, vectors, language):
    # The offline study embeds the complete catalogue as one gzip resource.
    # Compare every original rather than trusting matching product counts.
    encoded = page.partition(b',study.art.bag,"')[2].partition(b'");')[0]
    require(encoded, f"Missing offline catalogue in the {language} kitchen page")
    library = json.loads(gzip.decompress(base64.b64decode(encoded, validate=True)))
    require(library["drawings"] == vectors,
            f"Different {language} kitchen artwork. Refresh web/make.sh and use the matching product revision")


def check_web(files, identity, vectors):
    expected = {"WEB.md", "market.css", "controls.css", "example.html", "art/oat-milk.svg", "art/last-drop.svg"}
    expected.update(FONTS)
    expected.update("logos/" + logo for logo in LOGOS)
    expected.update(f"art/{theme}.svg" for theme in THEMES)
    expected.update(f"market-kitchen-{language}.html" for language in LANGUAGES)
    exact(files, expected, "Web study")
    require(files["art/oat-milk.svg"].decode() == vectors["oat-milk"], "Different oat milk artwork")
    for language in LANGUAGES:
        check_library(files[f"market-kitchen-{language}.html"], vectors, language)
    for file in FONTS | {"market.css"}:
        require(files[file] == identity["foundations/" + file], f"Different foundation {file}")
    for logo in LOGOS:
        require(files["logos/" + logo].strip() == identity["lettering/sprig/" + logo].strip(),
                f"Different Sprig lockup {logo}")


def check_listing(files):
    manifest = json.loads(files["manifest.json"])
    require(manifest["status"] == "draft", "Missing listing draft status")
    common = {"FONT-LICENCES.txt", "README.md", "captions.md", "copy.json", "index.html", "manifest.json"}
    images = set()
    for locale in ("en-US", "de-DE"):
        for target in ("appstore-iphone69", "play-phone"):
            for name in ("1-squeeze", "2-suggestion", "3-stops", "4-share"):
                images.add(f"{locale}/{target}/{name}.png")
            common.update(f"proofs/{locale}-{target}-{size}.png" for size in (112, 358))
    exact([entry["file"] for entry in manifest["images"]], images, "Listing images")
    frames = {entry["frame"] for entry in manifest["images"]}
    exact(manifest["sources"], frames, "Flutter evidence")
    require(len(frames) == 8, "Missing language-specific Flutter evidence")
    for entry in manifest["images"]:
        require(digest(files[entry["file"]]) == entry["sha256"], "Listing digest mismatch")
    for name in frames:
        frame = "evidence/" + name
        note = "evidence/receipts/" + name + ".json"
        proof = manifest["sources"][name]
        require(digest(files[note]) == proof["sha256"] and json.loads(files[note]) == proof["receipt"]
                and digest(files[frame]) == proof["receipt"]["frame"], f"Broken capture receipt for {name}")
        common.update((frame, note))
    exact(files, common | images, "Listing study")


def check_platform_sources(sources, identity, require_sources):
    exact(sources, PLATFORM_SOURCES, "Platform Sprig references")
    # The original fixed-name platform draft listed six paths with empty
    # checksum cells. Only that legacy format can omit all six digests.
    if not require_sources and all(checksum == "" for checksum in sources.values()):
        return
    for path, checksum in sources.items():
        require(checksum == digest(identity[path]),
                f"Stale Platform source {path}. Rebuild Platform with the same Sprig ZIP")


def check_platform(files, identity, require_sources):
    targets = {"Index.csv", "Proof.png", "Start-here.html", "Use.md", "web/icons/Icon-192.png"}
    icon = "ios/Runner/AppIcon.icon/"
    targets.update(icon + path for path in ("Assets/Apple.png", "Assets/Reverse.png", "icon.json"))
    catalog = "ios/Runner/Assets.xcassets/AppIcon.appiconset/"
    targets.add(catalog + "Contents.json")
    targets.update(catalog + "AppIcon-1024" + slot + ".png" for slot in ("", "-dark", "-tinted"))
    res = "android/app/src/main/res/"
    targets.update(res + f"drawable/ic_launcher_{layer}.xml" for layer in ("background", "foreground", "monochrome"))
    for shape in ("", "_round"):
        targets.add(res + f"mipmap-anydpi-v26/ic_launcher{shape}.xml")
        for size in ("m", "h", "xh", "xxh", "xxxh"):
            targets.add(res + f"mipmap-{size}dpi/ic_launcher{shape}.png")
    exact(files, targets, "Platform study")
    indexed = {"Index.csv"}
    sources = {}
    for row in csv.DictReader(io.StringIO(files["Index.csv"].decode("utf-8-sig"))):
        path = row["File"]
        if row["Kit"] == "Sprig":
            require(path in identity and path not in sources, f"Missing or duplicate Sprig reference {path}")
            sources[path] = row["SHA-256"]
        else:
            require(row["Kit"] == "Platform" and digest(files[path]) == row["SHA-256"], f"Check {path}")
            indexed.add(path)
    exact(files, indexed, "Platform index")
    check_platform_sources(sources, identity, require_sources)


def check_drafts(files, identity, vectors, require_sources):
    check_web(archive(files["Drafts/Snacklist-Web-Study.zip"]), identity, vectors)
    check_listing(archive(files["Drafts/Snacklist-Listing.zip"]))
    check_platform(archive(files["Drafts/Snacklist-Platform.zip"]), identity, require_sources)
    social = archive(files["Drafts/Snacklist-Social.zip"])
    expected = {"FONT-LICENCES.txt", "README.md", "captions.md", "copy.json", "market-social.html"}
    for story in ("oil", "paste"):
        for shape in ("linkedin", "square", "vertical", "x"):
            expected.update(f"snacklist-{story}-{shape}-{lang}.png" for lang in LANGUAGES)
    exact(social, expected, "Social stills")
    exact(json.loads(social["copy.json"]), {"oil", "paste"}, "Social copy")
