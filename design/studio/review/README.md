# Snacklist Market · selected direction

The 20 December 2026 selection is **Sprig / Whole list / Colour / Last drop**. Use the two-leaf apple and the green, gold and ink strokes in **2 · Orchard**. Keep the new ending silent. The app launcher, existing productions and public site retain the current masters pending rollout.

Start with the selected Sprig ZIP for new Market work. The original is `design/studio/out/Snacklist-Sprig.zip`. For a refreshed identity, use the exact revision printed by the build below. It contains the chosen files, captions, fonts, licences and theme roles. The kit is for internal use until publication is approved.

For the comparison archive, open `design/studio/out/market-review.html` or unzip the [full study](START-HERE.md). It starts in **Kit** with all four choices selected. Preview the other options on each tab. Picks and notes stay in memory and reload restores the December selection. Copy changes before leaving.

The small kit contains fifteen starter products and the fallback bag. Each drawing is checked against the [full product library](../products/README.md). For new videos or artwork, use `out/Snacklist-Product-Illustrations.zip` alongside Sprig. Every item in a recording needs its own illustration. Check recognition in the [pantry study](../web/pantry/README.md) and open an exact product reference in [the shampoo exercise](../web/photo/README.md).

## Design decisions

| Study | Selected direction | What would warrant revisiting it |
| --- | --- | --- |
| [Lettering](../lettering/README.md) | B · Sprig. The slight lean suggests speed and the leaf recalls the apple. Use **Play both**, then read the name in a small header. | A · Market if the upright version is easier to recognise on a quick glance. |
| [Theme](../colour/README.md) | B · Whole list. Let a shopper keep their own theme even on a list they share. Try Pickle, Berry and dark mode. | A · Sign only if the tinted paper makes the groceries harder to scan or draws attention away from errors. |
| [Controls](../selection/README.md) | B · Colour. Put the accent on selected rows. Check the same trip in both versions. | A · Ink if shoppers notice it faster. The check, dot and thumb position must read in grayscale either way. |
| [Story](../campaign/README.md) | A · Last drop. Introduce the habit of adding the next bottle as you empty this one. | B · Back to dinner if the cook makes the moment clearer. Keep the character for a recurring series. |

Use the [writing guide](VOICE.md) for captions and ways to test these ideas. The question for the story is whether someone recognises both the household problem and the saved item before reading the caption. Audience response, device readability and use with assistive technology still need a real-world check.

After comparing the stills, try [the silent film](../campaign/film/README.md). It uses the empty bottle for recognition and the cook for relief. Watch at normal speed before scrubbing. Can you tell who added the oil and whether it still needs buying?

The interactive controls are browser examples. Compare them with the captured Flutter states or use the widgets directly in Widgetbook. The checked groceries in **Kit** stay in place so you can inspect the strike-through. The actual list removes a checked item and offers Undo. The review does not change a real list or save a theme.

## Reproduce the handoff

Use Flutter from the root `.fvmrc`, Node 24, ImageMagick with AVIF, FFmpeg with `libx264` and `qtrle`, ffprobe, Info-ZIP zip and unzip. Prepare the locked dependencies and three Playwright browsers from the repository root.

```sh
(cd app && fvm flutter pub get --enforce-lockfile && fvm flutter gen-l10n)
(cd app/widgetbook && fvm flutter pub get --enforce-lockfile)
(cd e2e && npm ci && npx playwright install chromium firefox webkit)
bash design/studio/review/make.sh --versioned
```

The versioned build leaves `Snacklist-Sprig.zip` and `Snacklist-Market.zip` in place. It still refreshes the working files and campaign archives. Use a fresh checkout to keep all earlier working exports intact. With a complete set of verified working files, `node design/studio/review/package.mjs --versioned` repeats only the packaging step.

The new Sprig filename ends in the first 16 lowercase hex digits of the ZIP’s SHA-256. Packaging fixes entry order, timestamps and permissions. Identical inputs with the same zip tool reuse the file. A conflicting file stops the build. Renderer and encoder versions can change the input bytes. Keep the printed path for the [platform draft](../platform/README.md) and [designer handoff](../handoff/README.md). The designer handoff filters out the earlier dinner artwork and comparison notes.

The original command `bash design/studio/review/make.sh` **replaces both fixed-name ZIPs**. Use it only to regenerate the full comparison and original kit together.

The script checks [shared type roles](../type/README.md), analyses Widgetbook, captures real Flutter samples and runs the browser, export and archive checks. It puts the following files under `design/studio/out/`.

| Result | Use |
| --- | --- |
| `Snacklist-Sprig-<revision>.zip` with `--versioned`, otherwise `Snacklist-Sprig.zip` | Open `index.html` for the working identity, fonts and silent Orchard close. |
| `market-review.html`, `market-library.html` | Compare the four decisions or save a specific mark, drawing or theme. Each file opens offline. |
| `Snacklist-Market.zip` without `--versioned` | Unzip and open `START-HERE.md`. This is a review package with both alternatives, captions, fonts, licences, transparent video files and stills. |
| `foundations/`, `selection.html`, `type-frames/` | Inspect draft CSS and tokens beside enlarged Flutter text and control proofs. |
| `campaign-review/`, `campaign-sprig/`, `orchard/` | Check each lettering treatment in English and German placements and watch the silent endings. |
| `last-drop.html`, `kitchen/` | Play the ten-second story, choose language and framing or get the four video drafts and matching posters. |
| `review-frames/` | Inspect narrow and wide layouts, the small artwork and the individual frames of the closing movement. |

After changing type or colours, run `node design/studio/type/build.mjs --update-flutter` and review both generated Dart files. `node design/studio/controls/assets.cjs` renders the original starter illustrations, characters and compact Sprig editions. For Flutter’s list, rebuild the illustrated sheets with `node design/studio/products/build.mjs`. Use `--study-only` to refresh only Widgetbook’s yoghurt drawing. See [the app review](../entry/FIELD.md) for the separate Flutter captures.

## Design brief

1. Place the review beside the discussion and in a portable offline file. Test both 712 and 358 px wide.
2. Keep the same yellow apple in view. Let the name, interface and household story take turns as the focus.
3. Give each comparison a single question. Show the difference at real size before expanding the details.
4. Save the decisions together so the next round can build on them.
5. Keep sound, old symbol studies, platform chrome and release defaults out of this round.
