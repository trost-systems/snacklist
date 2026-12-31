# Private designer handoff

The packer is an offline assembly step. It reads reviewed files in `design/studio/out/`, requires an explicit product revision and writes one new `Snacklist-Handoff-<digest>.zip` there. It never invokes a component build or publishes anything. It needs Python 3.10+, `ffprobe` and `ffmpeg`. The tests also need the libx264 encoder. Keep the release decision separate from the design selection.

## Build and check

From the repository root, supply the exact paths printed by the [Sprig build](../review/README.md) with `--versioned` and the [product export](../products/README.md). Set `SPRIG` and `PRODUCTS` to those ZIP paths. Refresh the [platform draft](../platform/README.md) with the same Sprig revision before packing. This replaces the working Platform ZIP. Use a fresh checkout if you need to keep an earlier draft.

```sh
python3 -B design/studio/handoff/test_pack.py -v
node design/studio/platform/build.mjs --sprig "$SPRIG"
node design/studio/platform/build.mjs --check --sprig "$SPRIG"
python3 -B design/studio/handoff/pack.py --products "$PRODUCTS" --sprig "$SPRIG"
```

Set `HANDOFF` to the new ZIP path printed by the packer. Both checks compare each film’s 68 visible closing frames against the repository’s Dewdrop master. The second also compares the full Sprig ZIP digest and the selected identity files against the original.

```sh
python3 -B design/studio/handoff/pack.py --verify "$HANDOFF"
python3 -B design/studio/handoff/pack.py --verify "$HANDOFF" --sprig "$SPRIG"
```

Omit `--sprig` from all commands to use the pinned `Snacklist-Sprig.zip`. Every new handoff requires current SHA-256 values for the six shared Sprig originals in the Platform index. The packer checks each against the copy delivered in `Sprig/`. A missing or stale value stops the build. Only format 1 with the fixed Sprig name may have all six cells blank. Both formats require Dewdrop. Verify earlier handoffs with the packer from the revision that produced them.

Open `START-HERE.md` after extraction. The five component ZIPs keep their original names and exact bytes. A designer can extract only the kit they need. The identity originals and both films are ready to use directly. From the extracted folder, `shasum -a 256 -c SHA256SUMS` checks the manifest and all payloads.

The suffix is the first 16 hexadecimal digits of the finished ZIP’s SHA-256. Stable ordering, permissions and timestamps keep the same input bytes reproducible. Even a change inside a component ZIP’s metadata counts as a new input. A repeat run reuses an identical file and refuses to replace conflicting contents. The verifier works without the source archives. It checks paths, sizes, digests, the private draft designation, the catalogue, exported artwork and video streams. It does not test the UI, assess copy or grant release approval.

## Refresh the sources

- Keep the pinned `Snacklist-Sprig.zip` intact. The packer selects both sizes of Sprig, the two-leaf apple, whole-list foundations, the two colour-selection proofs, starter artwork and the complete Dewdrop kit. It checks all five files against the brand manifest. Only the two delivery MP4s have audio. It also keeps the Last drop stills, captions and source illustration. The earlier dinner scene, comparison notes, alternate treatments and previous indexes stay out.
- Use the [product workflow](../products/README.md) to prepare the current reviewed drawings. Run `node design/studio/products/deliver.mjs --versioned` for the named export. The packer checks the name against its internal checksum list and verifies every SVG and 384 px PNG pair. It never selects by date or falls back to the unversioned ZIP.
- Refresh the [web kit](../web/README.md) before the [social stills](../social/README.md). Both kitchen pages must carry exactly the selected product SVGs. Refresh the [store study](../listing/README.md) with its Flutter evidence and the [launcher kit](../platform/README.md) with its platform index.
- For [Last drop](../campaign/film/README.md) and [One more squeeze](../campaign/squeeze/README.md), complete local film and poster sets in `kitchen/` and `squeeze/` take priority. A partial set falls back as a whole to the corresponding Sprig or Squeeze Study archive. If both Squeeze sources are missing, the guide flags that gap. The Squeeze notes and illustration sources travel only when the archived cuts match the films. Raw tap rehearsals stay out. Last drop reuses matching feed and paid covers.
- Rebuild with the exact current product path and verify the printed revision. A changed input inventory requires review of the allowlists in `inventory.py` and `pack.py`. Preserve the previous revisions.
