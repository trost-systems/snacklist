# Lettering and the Orchard close

The two-leaf apple and the green, gold and ink strokes in **2 · Orchard** are the working direction. B · Sprig was selected on 20 December 2026. A · Market is retained for comparison. Published work continues to use the existing brand masters.

## Name treatment

**A · Market** uses the asymmetric corners of the buttons. The letters have a steady baseline and a compact, upright silhouette. **B · Sprig** leans forward by six degrees. Its rounder stroke endings and leaf over the i echo the apple. Use Sprig throughout the redesign. At small sizes, judge how quickly you can read the entire name.

Open `lettering.html` and try **Play both**. Both versions use one timeline. In **In use**, compare the site header and the list title. In **Detail**, compare the k, l and i at large size with a 96 px sample. Both sets are original outlines. The small versions add three units per letter gap. Sprig’s small i has a shorter, rounder dot because the diagonal leaf could read as an accent.

## Working placement guide

| Placement | Draft asset | Sizing to try |
| --- | --- | --- |
| Site navigation, poster or header | `horizontal-full.svg` | 160 px wide and up |
| Compact header | `horizontal-small-full.svg` | 116–159 px wide |
| A closing shot or cover | `stacked-full.svg` | 160 px and up, centred as one unit |
| Name close to an existing apple | `word-ink.svg` or `word-small-ink.svg` | Regular from 160 px, small from 96 px |
| Apple alone | `symbol/apple-full.svg` or `symbol/apple-small.svg` | Full from 25 px, simplified at 16–24 px |
| Square account picture | `symbol/avatar.svg` | Leave the background square and let the platform crop it |
| Masked launcher study | `symbol/maskable.svg` | The leaves fit inside the central 80% circle |
| Tab icon | `symbol/tab.svg` | Check actual sizes including 16 px |

Use the full-colour files on a light, quiet surface. Use **ink** for one-colour reproduction on light backgrounds and **reverse** on dark surfaces. Protect clear space on all sides of at least one quarter of the apple width or one lowercase n height for the word alone. At a narrow header, choose the compact asset or a single apple. Keep the fruit, check and lettering together across personal themes. The working size thresholds still need real-device checks.

## Silent motion

The review opens on the final still, including with reduced motion. A deliberate play runs once. The apple uses the same paths and timings as the selected Orchard study. The lettering previews blend the green and gold directly into ink on frames 14–17 to avoid the brief dark outline seen at frame 16. The original palette comparison keeps its original rendering. Both names share the same nine lifts.

| At 30 frames per second | Intent |
| --- | --- |
| 0–3 | Leave four clear frames for the preceding shot. Cut over the live image with the transparent file. |
| 4, 8, 12 | Enter on three separate beats. The last line is already in ink. |
| 17–27 | Draw the check at its final position. |
| 25–43 | Grow the apple behind it. Finish the outline, then open both leaves. |
| 35–50 | Lift the letters in sequence. Hold through frame 71. |

Both **2.4 s** drafts have no audio track. The MP4 has a 1080 × 1350 cream background for review. The square 1080 × 1080 QuickTime Animation MOV carries a lossless alpha channel for editing. Centre the entire square on the destination. Keep the four-frame lead when aligning shots. Use the final stacked SVG for a still. The sound for the new close is deferred. The live app launch and the existing video close are separate decisions.

## Build and check

From the repository root, with the local e2e Playwright install, FFmpeg and ffprobe available, run

```sh
node design/studio/lettering/build.mjs
node design/studio/lettering/check.cjs --frames
node design/studio/lettering/film.cjs --all --export
```

The build writes `out/lettering.html` and `out/lettering/` in the studio. The checks rasterise the SVGs, test clipping and mask boundaries, sample both animations every quarter-frame, compare both versions before the lettering enters and verify the final hold. The export checks duration, channel count and sample RGBA frames after decoding. Find the takes in `out/orchard/` and the contact sheets in `out/review-frames/`.
