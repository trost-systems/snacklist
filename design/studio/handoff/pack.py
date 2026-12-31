"""Bundle selected originals and reviewed drafts without rewriting any input."""

import argparse
import errno
import json
import os
import re
import shutil
import stat
import subprocess
import tempfile
from pathlib import Path
from zipfile import BadZipFile, ZIP_DEFLATED, ZIP_STORED, ZipFile, ZipInfo

from inventory import (
    DRAFTS, LANGUAGES, PRODUCT, archive, check_drafts, check_products, check_sprig,
    digest, exact, png_header, require, sprig,
)

HERE = Path(__file__).resolve().parent
OUT = HERE.parent / "out"
SPRIG = "Snacklist-Sprig.zip"
SPRIG_REVISION = re.compile(r"Snacklist-Sprig-([0-9a-f]{16})\.zip")
SQUEEZE = "Snacklist-Squeeze-Study.zip"
FORMATS = {"feed": (1080, 1350), "vertical": (1080, 1920), "x": (1600, 900)}
LAST = "Films/Last-drop/"
PASTE = "Films/One-more-squeeze/"
GUIDE = "START-HERE.md"
MANIFEST = "manifest.json"
SUMS = "SHA256SUMS"
CHOICES = {
    "identity": "Two-leaf apple with Sprig",
    "theme": "Whole list",
    "selection": "Colour with a check, dot or thumb",
    "motion": "Dewdrop with synced jingle",
    "lead": "Last drop",
}
STILLS = {"copy.json", "captions.md"} | {
    f"{shape}-a-{lang}.png" for shape in ("feed", "paid", "site", "x") for lang in LANGUAGES
}
SUPPORT = ("art/tooth.svg", "art/tube-and-brush.svg", "CAPTIONS.md", "DESCRIPTIONS.md")


def check_ending(path, source, frames):
    # Both campaigns hold the story under the four clear lead frames. The
    # remaining 68 frames use the same centred square in every aspect ratio.
    def picture(file, first):
        return subprocess.run([
            "ffmpeg", "-v", "error", "-xerror", "-protocol_whitelist", "file", "-i", file, "-an",
            "-vf", f"trim=start_frame={first},crop='min(iw,ih)':'min(iw,ih)':exact=1,"
                   "scale=108:108:flags=area,format=rgb24",
            "-fps_mode", "passthrough", "-f", "rawvideo", "-",
        ], check=True, capture_output=True, timeout=30).stdout

    expected = picture(HERE.parents[1] / "brand/market/dewdrop/dewdrop-4x5.mp4", 4)
    actual = picture(source, frames - 68)
    stride = 108 * 108 * 3
    require(len(actual) == len(expected) == 68 * stride, f"Incomplete Dewdrop ending in {path}")
    # Allow small H.264 and colour conversion differences in each frame.
    for offset in range(0, len(actual), stride):
        pair = zip(actual[offset:offset + stride], expected[offset:offset + stride])
        require(sum((a - b) ** 2 for a, b in pair) <= 5 ** 2 * stride,
                f"Expected Dewdrop at frame {frames - 68 + offset // stride} in {path}")


def movie_info(path, data):
    """Probe the exact bytes that will ship, including the transparent MOV."""
    with tempfile.NamedTemporaryFile(suffix=Path(path).suffix) as temp:
        temp.write(data)
        temp.flush()
        result = subprocess.run([
            "ffprobe", "-v", "error", "-protocol_whitelist", "file",
            "-show_entries", "stream=codec_type,codec_name,pix_fmt,width,height,avg_frame_rate,nb_frames,duration,sample_rate,channels",
            "-of", "json", temp.name,
        ], check=True, capture_output=True, timeout=30)
        info = stream_info(path, json.loads(result.stdout)["streams"])
        if path.startswith("Films/"):
            check_ending(path, temp.name, info["frames"])
        return info


def stream_info(path, streams):
    audible = path in ("Sprig/dewdrop/dewdrop-4x5.mp4", "Sprig/dewdrop/dewdrop-9x16.mp4")
    if audible:
        require(len(streams) == 2 and streams[0]["codec_type"] == "video", f"Missing Dewdrop mix in {path}")
        audio = streams[1]
        require(audio["codec_type"] == "audio" and audio["codec_name"] == "aac"
                and audio["channels"] == 2 and int(audio["sample_rate"]) == 48000
                and float(audio["duration"]) == 2.4, f"Unexpected Dewdrop mix in {path}")
    else:
        require(len(streams) == 1 and streams[0]["codec_type"] == "video", f"Expected one silent stream in {path}")
    stream = streams[0]
    mov = path.endswith(".mov")
    if path.startswith("Sprig/dewdrop/"):
        size = (1080, 1080) if mov else FORMATS["vertical" if path.endswith("-9x16.mp4") else "feed"]
        frames = 72
    else:
        size = FORMATS[Path(path).stem.split("-")[0]]
        frames = 300 if path.startswith(LAST) else 330
    require(
        (stream["width"], stream["height"]) == size and int(stream["nb_frames"]) == frames
        and stream["avg_frame_rate"] == "30/1"
        and stream["codec_name"] == ("qtrle" if mov else "h264")
        and stream["pix_fmt"] == ("argb" if mov else "yuv420p"),
        f"Unexpected film format in {path}",
    )
    return {"size": list(size), "frames": frames, "fps": 30, "audioStreams": int(audible), "alpha": mov}


def film_names(root):
    for shape in FORMATS:
        if root == LAST and shape == "x":
            continue
        for language in LANGUAGES:
            yield f"{shape}-{language}"


def film_rows(with_squeeze):
    def links(root, shape):
        return " · ".join(f"[{language.upper()}]({root}{shape}-{language}.mp4)" for language in LANGUAGES)

    rows = []
    for root, title in ((LAST, "Last drop"), (PASTE, "One more squeeze")):
        if root == PASTE and not with_squeeze:
            rows.append("| One more squeeze | Awaiting export | — | — |")
            continue
        cells = [title, links(root, "feed"), links(root, "vertical"), links(root, "x") if root == PASTE else "—"]
        rows.append("| " + " | ".join(cells) + " |")
    return "\n".join(rows)


def check_sprig_name(name, checksum):
    revision = SPRIG_REVISION.fullmatch(name)
    require(revision and revision[1] == checksum[:16],
            "Expected Snacklist-Sprig-<16 hex digits>.zip matching its SHA-256")


def selections(out, products, sprig_path=None):
    """Map each output to its exact source. Never walk the shared output tree."""
    require(PRODUCT.fullmatch(products.name), "Use --products with a versioned Product-Illustrations ZIP")
    files = {}
    origins = {}
    inputs = {}

    def add(target, data, source):
        require(target not in files and data, f"Duplicate or empty file {target}")
        files[target] = data
        origins[target] = source

    def read(path):
        data = path.read_bytes()
        inputs[path.name] = digest(data)
        return data

    product = read(products)
    count = len(check_products(products.name, product))
    add("Products/" + products.name, product, products.name)
    for kit in DRAFTS:
        name = f"Snacklist-{kit}.zip"
        add("Drafts/" + name, read(out / name), name)
    identity = sprig_path or out / SPRIG
    source = read(identity)
    if sprig_path:
        check_sprig_name(identity.name, inputs[identity.name])
    chosen = archive(source)

    def original(target, key):
        add(target, chosen[key], identity.name + "/" + key)

    for path in sprig():
        original("Sprig/" + path, path)
    original(LAST + "last-drop.svg", "artwork/scenes/last-drop.svg")
    for name in STILLS:
        original(LAST + "stills/" + name, "campaign/sprig/" + name)

    # A complete loose export takes priority. Otherwise keep a complete archived set.
    # Never splice a half-rendered language pair into an earlier export.
    def take_films(root, folder, fallback, archive_name):
        names = list(film_names(root))
        loose = all((out / folder / (name + suffix)).is_file()
                    for name in names for suffix in (".mp4", "-poster.png"))
        if not loose and not fallback:
            return False
        for name in names:
            for suffix in (".mp4", "-poster.png"):
                local = name + suffix
                if loose:
                    source = folder + "/" + local
                    data = (out / source).read_bytes()
                else:
                    key = "kitchen/" + local if root == LAST else (
                        "films/" + local if suffix == ".mp4" else "posters/" + name + ".png"
                    )
                    source = archive_name + "/" + key
                    data = fallback[key]
                if suffix == "-poster.png":
                    require(png_header(data)[:2] == FORMATS[name.split("-")[0]], f"Poster size for {source}")
                    if root == LAST:
                        shape, lang = name.split("-")
                        cover = f"{'feed' if shape == 'feed' else 'paid'}-a-{lang}.png"
                        if files[LAST + "stills/" + cover] == data:
                            continue
                add(root + local, data, source)
        return True

    take_films(LAST, "kitchen", chosen, identity.name)
    squeeze = archive(read(out / SQUEEZE)) if (out / SQUEEZE).is_file() else {}
    available = take_films(PASTE, "squeeze", squeeze, SQUEEZE)
    if squeeze and all(files[PASTE + name + ".mp4"] == squeeze["films/" + name + ".mp4"]
                       for name in film_names(PASTE)):
        for path in SUPPORT:
            add(PASTE + path, squeeze[path], SQUEEZE + "/" + path)

    guide = (HERE / GUIDE).read_text(encoding="utf-8").replace("{{products}}", products.name)
    guide = guide.replace("{{count}}", f"{count:,}").replace("{{film_rows}}", film_rows(available))
    sprig_arg = " --sprig PATH_TO_VERSIONED_SPRIG_ZIP" if sprig_path else ""
    note = (f"The selected source is `{identity.name}`. For each Sprig path in the platform kit, "
            "start in this kit’s `Sprig/` folder. All six shared files match the platform index.\n\n")
    guide = guide.replace("{{sprig_note}}", note if sprig_path else "").replace("{{sprig_arg}}", sprig_arg)
    add(GUIDE, guide.encode(), "handoff/" + GUIDE)
    manifest = {
        "format": 2, "private": True, "approvedForRelease": False, "selected": CHOICES,
        "products": {"file": products.name, "count": count},
        "refresh": "Refresh the reviewed exports, then python3 -B design/studio/handoff/pack.py --products "
                   "PATH_TO_VERSIONED_PRODUCT_ZIP" + sprig_arg,
        "sourceArchives": inputs,
        "files": records(files, origins),
    }
    files[MANIFEST] = (json.dumps(manifest, indent=2, ensure_ascii=False, sort_keys=True) + "\n").encode()
    files[SUMS] = checksums(files)
    return files


def records(files, origins):
    result = []
    for path, data in sorted(files.items()):
        status = "draft"
        if path.startswith(("Sprig/", "Products/")):
            status = "working asset"
        elif path == GUIDE:
            status = "instructions"
        entry = {"path": path, "source": origins[path], "bytes": len(data), "sha256": digest(data), "use": status}
        if path.endswith((".mp4", ".mov")):
            entry["video"] = movie_info(path, data)
        result.append(entry)
    return result


def checksums(files):
    return "".join(f"{digest(data)}  {path}\n" for path, data in sorted(files.items())).encode()


def write_zip(path, files):
    with ZipFile(path, "x") as bundle:
        for name, data in sorted(files.items()):
            entry = ZipInfo(name, (2000, 1, 1, 0, 0, 0))
            entry.create_system = 3
            entry.external_attr = (stat.S_IFREG | 0o644) << 16
            packed = name.endswith((".mp4", ".png", ".woff2", ".zip"))
            bundle.writestr(entry, data, compress_type=ZIP_STORED if packed else ZIP_DEFLATED, compresslevel=9)


def verify(path, sprig_path=None):
    data = path.read_bytes()
    require(path.name == f"Snacklist-Handoff-{digest(data)[:16]}.zip", "Handoff filename or content changed")
    files = archive(data)
    sums = files.pop(SUMS)
    require(checksums(files) == sums, "Handoff checksum list mismatch")
    manifest = json.loads(files.pop(MANIFEST))
    require(manifest["format"] in (1, 2), "Unknown handoff format")
    require(manifest["private"] is True and manifest["approvedForRelease"] is False
            and manifest["selected"] == CHOICES, "Private review designation missing")
    origins = {entry["path"]: entry["source"] for entry in manifest["files"]}
    require(records(files, origins) == manifest["files"], "Manifest or delivered media changed")
    product_name = manifest["products"]["file"]
    products = check_products(product_name, files["Products/" + product_name])
    require(manifest["products"]["count"] == len(products), "Incorrect product count")
    identity = {key[6:]: entry for key, entry in files.items() if key.startswith("Sprig/")}
    check_sprig(identity)
    sources = manifest["sourceArchives"]
    sprig_names = [name for name in sources if name.startswith("Snacklist-Sprig")]
    require(len(sprig_names) == 1, "Expected a single Sprig source")
    sprig_name = sprig_names[0]
    if sprig_name != SPRIG:
        check_sprig_name(sprig_name, sources[sprig_name])
    if sprig_path:
        original = sprig_path.read_bytes()
        require(sprig_name == sprig_path.name and sources[sprig_name] == digest(original),
                "Handoff uses a different Sprig archive")
        selected = archive(original)
        require(all(selected[key] == data for key, data in identity.items()), "Different Sprig source bytes")
    for key in identity:
        require(origins["Sprig/" + key] == sprig_name + "/" + key, f"Different Sprig source for {key}")
    legacy_platform = manifest["format"] == 1 and sprig_name == SPRIG
    check_drafts(files, identity, products, require_sources=not legacy_platform)
    for key, content in files.items():
        if key.endswith(".zip"):
            require(manifest["sourceArchives"][Path(key).name] == digest(content), f"Archive mismatch {key}")
    guide = files[GUIDE].decode()
    for target in re.findall(r"\]\(([^)]+)\)", guide):
        require(target in files or target == MANIFEST, f"Broken index target {target}")
    copy = json.loads(files[LAST + "stills/copy.json"])
    exact(copy, set(LANGUAGES), "Last drop languages")
    for language in LANGUAGES:
        exact(copy[language], {"a", "shared"}, "Last drop story")
    expected = {GUIDE, "Products/" + product_name, LAST + "last-drop.svg"}
    expected.update("Sprig/" + path for path in sprig())
    expected.update("Drafts/Snacklist-" + kit + ".zip" for kit in DRAFTS)
    expected.update(LAST + "stills/" + path for path in STILLS)
    expected.update(LAST + stem + ".mp4" for stem in film_names(LAST))
    for stem in film_names(LAST):
        poster = LAST + stem + "-poster.png"
        if poster in files:
            expected.add(poster)
    if any(key.startswith(PASTE) for key in files):
        expected.update(PASTE + stem + ending for stem in film_names(PASTE) for ending in (".mp4", "-poster.png"))
        if any(PASTE + path in files for path in SUPPORT):
            expected.update(PASTE + path for path in SUPPORT)
    exact(files, expected, "Handoff contents")
    films = sum(key.startswith("Films/") and key.endswith(".mp4") for key in files)
    print(f"Verified {len(files) + 2} entries, {len(products)} products, {films} silent films and the Dewdrop kit.")


def publish(staged, output):
    """Publish an already verified file without any replace or overwrite operation."""
    destination = output / staged.name
    try:
        try:
            os.link(staged, destination)
        except OSError as error:
            if error.errno != errno.EXDEV:
                raise
            # A separate temporary volume cannot link into the checkout.
            # Exclusive creation still leaves every older revision untouched.
            with staged.open("rb") as source, destination.open("xb") as target:
                shutil.copyfileobj(source, target)
    except FileExistsError:
        require(not destination.is_symlink() and destination.is_file()
                and digest(staged.read_bytes()) == digest(destination.read_bytes()),
                f"Existing file differs. Preserved {destination}")
        print("Reused identical revision.")
    return destination


def build(out, products, sprig_path=None):
    files = selections(out, products, sprig_path)
    with tempfile.TemporaryDirectory(prefix="snacklist-handoff-") as work:
        staged = Path(work) / "kit.zip"
        write_zip(staged, files)
        del files
        final = staged.with_name(f"Snacklist-Handoff-{digest(staged.read_bytes())[:16]}.zip")
        staged.rename(final)
        verify(final, sprig_path)
        return publish(final, out)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    action = parser.add_mutually_exclusive_group(required=True)
    action.add_argument("--products", type=Path, help="Exact versioned Product-Illustrations ZIP")
    action.add_argument("--verify", type=Path, help="Read back a previously created handoff")
    parser.add_argument("--sprig", type=Path, help="Exact Sprig revision used to build the platform draft")
    args = parser.parse_args()
    try:
        if args.verify:
            verify(args.verify, args.sprig)
        else:
            print(build(OUT, args.products, args.sprig))
    except (OSError, KeyError, ValueError, BadZipFile, subprocess.SubprocessError) as error:
        parser.error(str(error))


if __name__ == "__main__":
    main()
