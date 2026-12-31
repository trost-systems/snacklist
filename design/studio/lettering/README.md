# Lettering and Dewdrop

Use the two-leaf apple, **B · Sprig** and the **Dewdrop** outro. A · Market is a lettering comparison only.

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

## Dewdrop

The offline study opens on a still. Press Play to compare lettering without sound. Use the approved media in `design/brand/market/dewdrop/` for production. The two finished MP4s already include the jingle. For an overlay, play the transparent MOV and WAV together from frame zero.

| At 30 frames per second | Intent |
| --- | --- |
| 0–3 | Leave four clear frames for the preceding shot. Cut over the live image with the transparent file. |
| 4, 8, 12 | Enter on three separate beats. The last line is already in ink. |
| 17–27 | Draw the check at its final position. |
| 26–45 | Grow the apple behind it. Finish the outline, then open both leaves. |
| 35–50 | Lift the letters in sequence. Hold through frame 71. |

Centre the 1080 × 1080 transparent square as one unit. Keep the four-frame lead when aligning shots. Use the stacked Sprig SVG for a still. Allow 2.4 s for the entire phrase.

## Build and check

From the repository root, with the local e2e Playwright install, FFmpeg and ffprobe available, run

```sh
node design/studio/lettering/build.mjs
node design/studio/lettering/check.cjs --frames
node design/studio/lettering/film.cjs --all --export
```

The build writes `out/lettering.html` and `out/lettering/` in the studio. The checks rasterise the SVGs, test clipping and mask boundaries, sample both animations every quarter-frame, compare both versions before the lettering enters and verify the final hold. `--export` checks all 72 decoded RGBA frames against the approved MOV and writes the contact sheet to `out/review-frames/dewdrop.png`. It never writes an alternative master.
