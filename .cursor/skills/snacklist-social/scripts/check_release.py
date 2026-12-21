#!/usr/bin/env python3
"""Check local organic video files and optionally compare two private receipt exports."""

import argparse
import datetime as dt
import hashlib
import json
from pathlib import Path
import re
import subprocess
import sys
from urllib.parse import urlsplit
from zoneinfo import ZoneInfo

CHANNELS = {"YouTube Shorts": "youtube", "Instagram": "instagram", "TikTok": "tiktok"}
LIVE = {"Live", "Reviewed"}
PENDING = {"Draft", "Review", "Approved", "Submitted", "Hold"}
BERLIN = ZoneInfo("Europe/Berlin")


def require(ok, message):
    if not ok:
        raise ValueError(message)


def read(path):
    return json.loads(path.read_text(encoding="utf-8"))


def local(root, name):
    require(not Path(name).is_absolute(), "Use a relative file name")
    path = (root / name).resolve(strict=True)
    require(path.is_relative_to(root) and path.is_file(), "Use a file inside the packet folder")
    return path


def verify_file(root, item):
    path = local(root, item["file"])
    with path.open("rb") as f:
        digest = hashlib.sha256()
        for block in iter(lambda: f.read(1024 * 1024), b""):
            digest.update(block)
    require(digest.hexdigest() == item["sha256"], f"Checksum mismatch for {path.name}")
    return path


def probe(movie):
    info = subprocess.check_output(
        [
            "ffprobe", "-v", "error", "-protocol_whitelist", "file",
            "-format_whitelist", "mov", "-show_entries",
            "stream=codec_type,codec_name,width,height,avg_frame_rate,duration",
            "-of", "json", str(movie),
        ],
        timeout=30,
    )
    streams = json.loads(info)["streams"]
    videos = [s for s in streams if s["codec_type"] == "video"]
    audio = [s["codec_name"] for s in streams if s["codec_type"] == "audio"]
    require(len(videos) == 1 and audio in ([], ["aac"]), "Check the video and audio tracks")
    v = videos[0]
    w, h = v["width"], v["height"]
    require(
        v["codec_name"] == "h264" and w >= 1080 and 16 * w == 9 * h,
        "Expected vertical H.264, 9:16, at least 1080 × 1920",
    )
    seconds = float(v["duration"])
    require(0 < seconds < float("inf"), "Invalid video duration")
    sound = "AAC" if audio else "silent"
    return f"{w} × {h}, {seconds:g}s, {v['avg_frame_rate']} fps, H.264, {sound}"


def check_packet(path):
    data = read(path)
    root = path.resolve().parent
    for field in ("version", "brand_version", "language", "evidence",
                  "disclosure_notes", "prepared_youtube_title"):
        require(isinstance(data[field], str) and data[field].strip(), f"Missing {field}")
    sources = data["sources"]
    require(
        isinstance(sources, list) and sources and all(
            isinstance(u, str) and re.fullmatch(r"https://[^/\s]+/\S+", u) for u in sources
        ),
        "Supply original links",
    )
    local(root, data["provenance"])
    m = data["master"]
    movie = verify_file(root, m)
    require(movie.suffix.lower() == ".mp4" and movie.stat().st_size == m["bytes"] > 0,
            "Check MP4 and byte count")
    require(re.fullmatch(r"https://drive\.google\.com/file/d/[\w-]+/view", m["drive"]),
            "Use the restricted original's stable Drive file link")
    caption = verify_file(root, data["caption"]).read_text(encoding="utf-8")
    require(caption.strip(), "Empty caption")
    copy = caption + "\n" + data["prepared_youtube_title"]
    ask = r"(?i)\bsnacklist\b|https?://|\b(link in bio|follow us|download now|save this|comment below)\b"
    require(not re.search(ask, copy), "Check organic copy for a brand, link or ask")

    dest = data["destinations"]
    require(set(dest) == set(CHANNELS), "Expect the three brand destinations in the packet")
    pages = [data["campaign"]]
    for channel, tag in CHANNELS.items():
        row = dest[channel]
        require(re.fullmatch(r"@[\w.-]+", row["account"]), f"Check handle on {channel}")
        require(len(row["key"]) <= 48 and re.fullmatch(r"[a-z0-9_-]+_" + tag, row["key"]),
                f"Check Content key on {channel}")
        pages.append(row["page"])
    require(
        len(set(pages)) == 4 and all(
            re.fullmatch(r"https://app\.notion\.com/p/[a-f0-9]{32}", u) for u in pages
        ),
        "Use four distinct canonical Notion page URLs",
    )
    return data, caption, probe(movie)


def timestamp(value):
    t = dt.datetime.fromisoformat(value.replace("Z", "+00:00"))
    require(t.utcoffset() is not None, "UTC offset missing")
    return t.astimezone(dt.timezone.utc)


def post_id(tag, account, url):
    # Shortcodes are case-sensitive. An Instagram link can omit the account.
    u = urlsplit(url)
    handle = re.escape(account[1:])
    patterns = {
        "instagram": rf"/(?:{handle}/)?(?:reels?|p)/([A-Za-z0-9_-]+)/?",
        "tiktok": rf"/@{handle}/video/([0-9]+)/?",
        "youtube": r"/shorts/([A-Za-z0-9_-]{11})/?",
    }
    match = re.fullmatch(patterns[tag], u.path)
    require(u.scheme == "https" and u.netloc.removeprefix("www.") == tag + ".com" and match,
            f"Check {tag} permalink and handle")
    return match.group(1)


def content_row(rows, campaign, name, dest):
    key, page = dest["key"], dest["page"]
    # The Notion export can escape underscores in text fields.
    matches = [
        row for row in rows
        if (row.get("Key") or "").replace(r"\_", "_") == key or row.get("url") == page
    ]
    require(len(matches) == 1, f"{key} missing or duplicated in Content")
    row = matches[0]
    campaigns = row["Campaign"]
    if isinstance(campaigns, str):
        campaigns = json.loads(campaigns)
    require(
        row["Key"].replace(r"\_", "_") == key and row["url"] == page
        and row["Channel"] == name and campaigns == [campaign],
        f"{key} linked to another record",
    )
    return row


def reconcile(data, rows, ledger):
    result = []
    for name, tag in CHANNELS.items():
        dest = data["destinations"][name]
        key, account = dest["key"], dest["account"]
        row = content_row(rows, data["campaign"], name, dest)
        stored = ledger.get(key, {})
        stage = row["Stage"]
        link = row.get("Live URL")
        published = row.get("date:Published:start")
        if stage in PENDING:
            require(
                not (stored.get("live_at") or stored.get("status") == "live" or link or published),
                f"{key} has conflicting publication evidence",
            )
            result.append(f"{name} · {stage} · no confirmed receipt. Check the publisher before any action.")
            continue

        require(stage in LIVE, f"{key} unknown channel stage")
        require(link and published, f"{key} incomplete receipt")
        require(
            stored.get("status") == "live" and stored.get("channel") == tag
            and stored.get("account") == account and stored.get("language") == data["language"],
            f"{key} has no matching local live record",
        )
        t = timestamp(published)
        require(
            t == timestamp(stored["live_at"]) and t <= dt.datetime.now(dt.timezone.utc)
            and post_id(tag, account, link) == post_id(tag, account, stored["url"]),
            f"{key} conflicting URL or time",
        )
        # Add elapsed hours in UTC before crossing any local clock change.
        start, first, second = [
            (t + dt.timedelta(hours=n)).astimezone(BERLIN).isoformat() for n in (0, 48, 168)
        ]
        result.append(f"{name} · {stage} · {link} · {start} · 48h {first} · 7d {second}")
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("packet", type=Path)
    parser.add_argument("--caption-only", action="store_true")
    parser.add_argument("--rows", type=Path, help="Local Notion query JSON containing results")
    parser.add_argument("--ledger", type=Path, help="Local JSON ledger keyed by Content key")
    args = parser.parse_args()
    require(bool(args.rows) == bool(args.ledger), "Supply both --rows and --ledger or neither")
    data, caption, media = check_packet(args.packet)
    if args.rows:
        status = reconcile(data, read(args.rows)["results"], read(args.ledger))
    else:
        status = ["Receipts unchecked. Check Content, the publisher, drafts, queue and live feeds."]
    if args.caption_only:
        sys.stdout.write(caption)
        return
    m = data["master"]
    print("READ ONLY · No publishing authority. Do not retry an uncertain upload.")
    print(data["version"], data["language"], data["brand_version"], data["campaign"])
    print(f"{m['file']} · {m['bytes']:,} bytes")
    print("SHA-256 ·", m["sha256"])
    print(m["drive"])
    print(media)
    for channel, dest in data["destinations"].items():
        print(channel, dest["account"], dest["key"], dest["page"])
    print("Prepared YouTube title ·", data["prepared_youtube_title"])
    print(data["disclosure_notes"])
    print("\n".join(status))
    print("\nShared caption\n")
    print(caption)


if __name__ == "__main__":
    try:
        main()
    except (ValueError, KeyError, TypeError, AttributeError, OSError, subprocess.SubprocessError) as err:
        sys.exit(f"Hold and reconcile · {err}")
