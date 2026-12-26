# Market product illustrations

Recognise the item first, read the label for certainty. A shopper looking for olive oil should see a particular bottle. A shopper looking for the right shampoo may also have a photo of that exact product. Keep both options available. Reserve the golden apple and the illustrated shoppers for the brand and navigation.

## Find the art

Open `design/studio/out/market-illustrations.html` on a phone or laptop. Search in German or English, hide the names and use **32 px** to check recognition. Try related items side by side in light and dark. Flag guesses and export the review notes before closing. Nothing is sent to Snacklist. The versioned `out/Snacklist-Product-Illustrations-<revision>.zip` contains this offline gallery, `Index.csv`, one SVG and one transparent 384 px PNG per product. The smaller inline study is only a sample.

Use the same ID in the app, web, social, paid media and handoff. Preserve the ink, aspect ratio and clear space. For stills and video, enlarge the SVG or use the transparent PNG. For UI, preserve the written label and its actual behaviour. See [the brand skill](../../../.agents/skills/snacklist-brand-assets/SKILL.md) and [the design system](../SYSTEM.md).

## Every product in a video needs its own illustration

List what appears in the script, in speech and on screen, in each language. Include background and completed rows, suggestions when typing, shopping items used as props, references in chat, captions, covers and photos. Review every crop. An unfinished typed prefix is different from an item. Two spellings or quantities of a single product may share a master. Two different products need different drawings.

From the repository root, with Node 22 or later, use one name per argument or line. Keep free text and product details out of the name. Use only a fictional shot list. The checker names missing art in its output.

```sh
node design/studio/products/check.mjs '2 x milk' Bananas 'Olive oil'
node design/studio/products/check.mjs --scene squeeze --scene photo
node design/studio/products/check.mjs --scenario demo-family-en Cheddar
node design/studio/products/check.mjs --file items.txt --out take-art
```

`--scenario` also needs the project's fg CLI and Deno. It resolves fixtures, including trip history, without seeding a database. `--out` needs a new directory. It writes the SVGs and a bilingual inventory with image hashes, only after every name passed. `--receipt` prints the checked IDs and sheet hashes for recording tools.

- **Studio captures.** Use [recording_art.dart](../../../app/test/design/recording_art.dart) in the Flutter test. Preload the relevant sheets with `loadRecordingArt`. Call `checkRecordingArt` for each frame and `recordProducts` on its finished PNG. Keep the hidden `.products` folder alongside the frames. A row with a photo or hidden art at large type still needs a match. The encoder checks the exact PNG and its sheets. Re-record after a change to the associated images. Leave non-product transitions empty.
- **Editorial scenes.** Use [scenes.mjs](scenes.mjs) to name each product in both languages and supply the matching SVG. For the [three social sketches](../../../marketing/social/README.md), run `node marketing/social/render.mjs --cut=call --check-art`. Also check `camping` and `yogurt`. For Royal Errand, `--scene royal` in `check.mjs` checks the series inventory. Add each new episode's shot list. Keep the private production files outside Git.
- **Other recordings.** The [site loop recorder](../../../marketing/videos/README.md) and [how-to clips](../../../.cursor/skills/snacklist-howto-clips/SKILL.md) check the scenario plus scripted products. The Linux take stores its inventory in `take.json` for site and store reuse. A list of names cannot catch an unplanned suggestion. Inspect the filmed frames at delivery size against the inventory before signing off.

If the art is absent, looks wrong or was substituted with an emoji, a generic category or the bag, stop the take. Add a dedicated drawing and review it first. Live users can always add an unfamiliar item. Keep the name and normal fallback so an unsupported word never blocks shopping.

## Add a drawing

1. Start with **what distinguishes it**. Kernels go in a bag, ready-to-eat popcorn has already popped. A cherry pie needs its crust and filling. Test the contour and one distinguishing detail before adding anything else. Avoid writing, brand packaging, emoji, faces, gradients and perspective that disappears at 32 px.
2. Draw on the 48-unit square using [ink.mjs](ink.mjs). Leave room around the stroke after any rotation. Reuse shared details and packaging primitives. Check the real object, then compare siblings without labels. A change of colour on its own rarely distinguishes a product.
3. In the relevant family append `[stableId, 'German|English|further variants', geometry, optionalTilt]`. Family order determines tile position. Avoid moving shipped IDs. Register any new family in [catalogue.mjs](catalogue.mjs) and assign it to a department in [shelf.mjs](shelf.mjs). Group useful comparisons there. Use [spellings.tsv](spellings.tsv) for additional supported names. Do not copy lists, personal photos or analytics into this directory.
4. Keep names specific. Matching folds common separators and German spellings, recognises quantities and pack sizes and uses the project's known variants. Never infer a product from a substring or a department. Two intended illustrations for one spelling need a more specific name. The illustration lookup is separate from shopping, classification, user preferences and duplicate handling.
5. Regenerate the sheets, [lookup](../../../app/assets/market/products.txt) and [hashes](sheets.json). Commit them alongside the generated Dart constants and the source. A row in the lookup contains the product ID, sheet, sheet height in rows, zero-based tile position and every folded name separated by tabs. Let the build write all of these fields.

## Runtime

[ProductIndex](../../../app/lib/design/product_index.dart) loads on the first illustrated row using Flutter’s asset bundle. Keep the full set of names out of the compiled app. One pending read and one parsed index serve all rows in a bundle. A missing index or sheet must leave the name and touch targets usable. The recording check rejects missing pixels, an incorrect sheet or a different tile, including the bag.

The full gallery and source SVGs stay outside Flutter. At runtime a single tile uses 96 physical pixels for a 32-point drawing. The image cache shares each sheet across its visible products. Keep empty, loading and fallback states at the same size. The website studies embed a compressed lookup and lazily expand it for custom entries. Their scripted products are ready on the first frame.

## Rebuild and verify

Use the repository's Flutter SDK, the pinned Playwright in `e2e`, Chromium, WebKit and Firefox, Node 22 or later and `cwebp`. For a first install run `(cd e2e && npm ci && npx playwright install chromium webkit firefox)`.

```sh
node design/studio/products/build.mjs
node design/studio/products/build.mjs --check
node --test design/studio/products/products.test.mjs
(cd app && fvm flutter test test/design/market_test.dart test/design/product_index_test.dart test/design/recording_art_test.dart)
node design/studio/type/build.mjs
node design/studio/products/deliver.mjs --versioned
node design/studio/products/gallery-check.cjs
```

**Handing off an update.** Pass `--versioned` to leave the previously imported archive alone. The 16-character revision is the start of the SHA-256 of `SHA256SUMS`. It covers the gallery, usage notes, index, SVGs and PNGs. Keep both that revision and the full SHA-256 of the ZIP with a project. Verify `shasum -a 256 -c SHA256SUMS` in the extracted directory. Compare changed IDs with the shot list before replacing any private import. The default unversioned build is only for a new workspace.

The authoring build rasterises every drawing, checks bounds and duplicate pixels, then losslessly compresses changed sheets. Use `--fresh` to re-encode every sheet. CI uses `--check` with Node alone. The export validates PNG size, transparency, uniqueness and ZIP contents. Inspect any flagged drawings at 32 and 96 pixels and on the actual list.

## Measure coverage before rollout

- Run `node design/studio/products/audit.mjs --samples` to count each named catalogue or spelling set and list misses. These development sets include deliberate negative examples. They test regressions. They cannot establish 99.9% real-world coverage.
- Use `node design/studio/products/coverage.mjs /path/to/aggregate.tsv` locally with an independent, non-personal aggregate. One row per product, no header, with **store type**, **name** and an optional **positive frequency**, separated by tabs. Use a constant type when unknown. No purchases, notes, addresses, identifiers or customer lists. The report numbers store types in order of appearance and gives gap row numbers, keeping labels out of the output. Check the largest gaps first.
- Count distinct names and frequency separately, overall and within each shop type. Report the source, period, denominator, before and after results and any exclusions. Predefine the sample before tuning. Evaluate again on fresh data and check a sample of hits by eye. A wrong picture is a miss. A thousand aliases do not give a new drawing a thousand votes.
- Check a frozen sample with `node design/studio/products/coverage.mjs --require-target /path/to/aggregate.tsv`. Add `--reject=2,9` for a visual miss on lines 2 and 9. A repeated name with a rejected occurrence counts as missing in that store and overall. The checker returns 2 if the distinct-name target is missed overall or in any store, 1 for invalid input, and 0 on success. A passing sample alone cannot authorise release.
- See [the measurement notes](MEASUREMENT.md) for the public samples, the baseline and what to verify independently.
- Aim for **at least 99.9% of common items** before releasing the full system. Treat missing evidence for a shop type as an open question. The rule for a video is **every single shopping item**, regardless of its frequency.
