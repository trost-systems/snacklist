#!/usr/bin/env python3
"""Verify the selected immutable Snacklist Sprig snapshot; Python 3.9+."""
import csv
import hashlib
import json
import re
import struct
import sys
import xml.etree.ElementTree as ET
from pathlib import Path

ROOT = Path(__file__).resolve().parent
SNAPSHOT_ROOTS = ('lettering', 'foundations', 'artwork', 'dewdrop')
# The selected brand files, including both audible edits and their source media.
SUMS_HASH = '3c52900638d42cba34d5106a39c7f2923565f41995774c810090a07bdfcb7e44'
THEMES = ('pickle', 'berry', 'lemon', 'tomato')
MODES = ('light', 'dark')


def check(condition, message):
    if not condition:
        raise ValueError(message)


def digest(data):
    return hashlib.sha256(data).hexdigest()


def approved_files():
    sums_path = ROOT / 'SHA256SUMS'
    check(not sums_path.is_symlink(), 'SHA256SUMS is a symlink')
    sums = sums_path.read_bytes()
    check(digest(sums) == SUMS_HASH, 'SHA256SUMS differs from the selected archive manifest')
    expected = {}
    for line in sums.decode('utf-8').splitlines():
        match = re.fullmatch(r'([0-9a-f]{64})  ([a-zA-Z0-9_./-]+)', line)
        check(match is not None, 'Malformed manifest line: ' + line)
        checksum, name = match.groups()
        check(name not in expected and '..' not in Path(name).parts,
              'Duplicate or unsafe path: ' + name)
        expected[name] = checksum
    return expected


def verify_files(expected):
    actual = set()
    allowed_dirs = set()
    for name in expected:
        parent = Path(name).parent
        while str(parent) != '.':
            allowed_dirs.add(parent.as_posix())
            parent = parent.parent
    for name in SNAPSHOT_ROOTS:
        base = ROOT / name
        check(base.is_dir() and not base.is_symlink(), 'Missing or symlinked directory: ' + name)
        for path in base.rglob('*'):
            relative = path.relative_to(ROOT).as_posix()
            check(not path.is_symlink(), 'Symlink: ' + relative)
            if path.is_dir():
                check(relative in allowed_dirs, 'Unexpected directory: ' + relative)
            else:
                check(path.is_file(), 'Not a regular file: ' + relative)
                actual.add(relative)
    check(actual == set(expected), 'Snapshot paths differ: ' + str(sorted(actual ^ set(expected))))
    for name, checksum in expected.items():
        check(digest((ROOT / name).read_bytes()) == checksum, 'Hash mismatch: ' + name)


def verify_media(expected):
    """Catch stray movies, scores, animation JSON and vector stills outside the kit."""
    extensions = {'.mp4', '.mov', '.wav', '.mid', '.midi', '.webm', '.lottie',
                  '.gif', '.json', '.svg', '.mp3', '.m4a', '.ogg'}
    assets = {ROOT / name for name in expected if Path(name).suffix.lower() in extensions}
    # The controls demo has its own product illustration outside the manifest.
    example = ROOT / 'components/oat-milk.svg'
    if example.is_file():
        assets.add(example)
    scope = ROOT
    sheet = ROOT.parent / 'cue-sheet.csv'
    if sheet.is_file():
        # A standalone Market export has no sibling cue sheet or action sounds.
        scope = ROOT.parent
        with sheet.open(encoding='utf-8-sig', newline='') as source:
            cues = list(csv.DictReader(source))
        close = [(r['id'], r['file'], r['anchor_ms'], r['duration_ms'])
                 for r in cues if r['id'].startswith('17-')]
        check(close == [('17-DW', 'market/dewdrop/dewdrop.wav', '128', '2400')],
              'Cue 17 must be the full Dewdrop WAV')
        assets.update(scope / r['file'] for r in cues)
        assets.update(scope / f'sounds/T10-B-{i}.wav' for i in (1, 2))
    actual = {file for file in scope.rglob('*') if file.suffix.lower() in extensions and file.is_file()}
    check(actual == assets, 'Unexpected or missing brand media: ' +
          str(sorted(str(path.relative_to(scope)) for path in actual ^ assets)))


def verify_images(expected):
    critical = (
        'lettering/sprig/horizontal-full.svg', 'lettering/sprig/stacked-reverse.svg',
        'lettering/symbol/apple-small-16.png', 'lettering/symbol/maskable-512.png',
        'dewdrop/dewdrop-4x5.mp4', 'dewdrop/dewdrop-9x16.mp4', 'dewdrop/dewdrop.mov',
        'dewdrop/dewdrop.wav', 'dewdrop/dewdrop.mid',
    )
    check(all(name in expected for name in critical), 'Missing selected variant')
    for name in expected:
        path = ROOT / name
        if name.endswith('.svg'):
            node = ET.fromstring(path.read_bytes())
            check(node.tag == '{http://www.w3.org/2000/svg}svg' and node.get('viewBox'),
                  'Invalid SVG: ' + name)
        if name.endswith('.png'):
            data = path.read_bytes()
            valid_header = (len(data) >= 24 and data[:8] == b'\x89PNG\r\n\x1a\n'
                            and data[12:16] == b'IHDR')
            check(valid_header, 'Invalid PNG: ' + name)
            width, height = struct.unpack('>II', data[16:24])
            check(width > 0 and height > 0, 'Empty PNG: ' + name)
            size = re.search(r'-(\d+)\.png$', name)
            check(size is None or max(width, height) == int(size.group(1)),
                  'Wrong PNG size: ' + name)


def verify_fonts_and_css(expected):
    css = (ROOT / 'foundations/market.css').read_text()
    selectors = re.findall(r'([^{}]+)\{[^{}]*\}', css)
    palette_selector = (r'\[data-market="whole"\]\[data-theme="(?:pickle|berry|lemon|tomato)"\]'
                        r'\[data-mode="(?:light|dark)"\]')
    for raw in selectors:
        selector = raw.strip()
        allowed = (selector in ('@font-face', ':root')
                   or re.fullmatch(r'\.market-type-[a-z-]+', selector)
                   or re.fullmatch(palette_selector, selector))
        check(allowed, 'Unexpected CSS selector: ' + selector)
    check(css.count('@font-face') == 2, 'Expected two font declarations')
    for name in ('bricolage-grotesque-latin-standard-normal.woff2',
                 'inter-latin-wght-normal.woff2'):
        check(name in css, 'Missing CSS font reference: ' + name)
    licence = (ROOT / 'foundations/fonts/LICENCES.txt').read_text()
    for text in ('SIL OPEN FONT LICENSE', 'Inter', 'Bricolage'):
        check(text in licence, 'Missing font licence text: ' + text)
    for name in expected:
        if name.endswith('.woff2'):
            check((ROOT / name).read_bytes()[:4] == b'wOF2', 'Invalid WOFF2: ' + name)


def luminance(hex_value):
    check(bool(re.fullmatch(r'#[0-9a-fA-F]{6}', hex_value)), 'Invalid color: ' + hex_value)
    rgb = [int(hex_value[i:i+2], 16) / 255 for i in (1, 3, 5)]
    linear = [v / 12.92 if v <= .04045 else ((v + .055) / 1.055) ** 2.4 for v in rgb]
    return sum(a * b for a, b in zip(linear, (.2126, .7152, .0722)))


def verify_contrast():
    tokens = json.loads((ROOT / 'foundations/market.tokens.json').read_text())['color']['whole']
    pairs = [
        ('on-cover', 'cover', 4.5), ('on-selection', 'selection', 4.5),
        ('on-action', 'action', 4.5), ('on-notice', 'notice', 4.5),
        ('focus-on-cover', 'cover', 3),
    ]
    for background in ('paper', 'highlight', 'field'):
        for foreground in ('text', 'detail', 'success', 'pending', 'error', 'boundary', 'focus'):
            minimum = 3 if foreground in ('boundary', 'focus') else 4.5
            pairs.append((foreground, background, minimum))
    with (ROOT / 'foundations/contrast.csv').open(newline='') as source:
        rows = list(csv.DictReader(source))
    check(len(rows) == 8 * len(pairs), 'Unexpected contrast table length')
    seen = set()
    for theme in THEMES:
        for mode in MODES:
            palette = tokens[theme][mode]
            for foreground, background, minimum in pairs:
                a = luminance(palette[foreground]['$value']['hex'])
                b = luminance(palette[background]['$value']['hex'])
                ratio = (max(a, b) + .05) / (min(a, b) + .05)
                label = '%s %s %s/%s' % (theme, mode, foreground, background)
                check(ratio + 1e-9 >= minimum, 'Contrast failure: %s %.4f' % (label, ratio))
                matches = [row for row in rows if
                           (row['approach'], row['theme'].lower(), row['mode'],
                            row['front'], row['back']) ==
                           ('whole', theme, mode, foreground, background)]
                check(len(matches) == 1, 'Missing or duplicate contrast row: ' + label)
                row = matches[0]
                check(float(row['min']) == minimum and abs(float(row['value']) - ratio) < .00002,
                      'Contrast CSV mismatch: ' + label)
                seen.add((theme, mode, foreground, background))
    check(len(seen) == len(rows), 'Duplicate contrast rows')


def main():
    expected = approved_files()
    verify_files(expected)
    verify_media(expected)
    verify_images(expected)
    verify_fonts_and_css(expected)
    verify_contrast()
    print(f'OK: {len(expected)} pinned files, SVG/PNG/fonts, CSS scope and 208 role contrasts across 8 palettes')


if __name__ == '__main__':
    try:
        main()
    except (ValueError, OSError, KeyError, ET.ParseError) as exc:
        print('FAIL:', exc, file=sys.stderr)
        sys.exit(1)
