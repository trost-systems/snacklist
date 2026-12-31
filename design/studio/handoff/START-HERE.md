# Snacklist · Private design kit

**Working identity for design. Every application and film is a draft. Nothing here is approved for release.**

{{sprig_note}}Start with the two-leaf apple and [Sprig lettering](Sprig/lettering/sprig/horizontal-full.svg). Use the compact cut at 116–159 px, the regular cut from 160 px and the [apple](Sprig/lettering/symbol/apple-full.svg) below that. Leave a quarter of the apple width free on every side. Use reverse artwork on dark paper.

- [Whole list themes](Sprig/foundations/market.css) cover Pickle, Berry, Lemon and Tomato in light and dark. Keep the fonts and licences alongside the CSS. Set display text in Bricolage Grotesque and everyday text in Inter. The [tokens](Sprig/foundations/market.tokens.json) use the same roles.
- Pair colour with a tick, dot or thumb position on [light paper](Sprig/proofs/controls/pickle-light-colour-en-1.png) and [dark paper](Sprig/proofs/controls/pickle-dark-colour-en-1.png). Keep the grocery unchecked until someone buys it.
- Use **Dewdrop** once. Choose the [feed MP4](Sprig/dewdrop/dewdrop-4x5.mp4) or [vertical MP4](Sprig/dewdrop/dewdrop-9x16.mp4) with sound. For overlays, start the [transparent MOV](Sprig/dewdrop/dewdrop.mov) and [WAV](Sprig/dewdrop/dewdrop.wav) together. The [MIDI](Sprig/dewdrop/dewdrop.mid) preserves note timing. Allow 2.4 s or use the [stacked still](Sprig/lettering/sprig/stacked-full.svg) for reduced motion.

## Open a kit

Unzip the file you need. Keep its folders together. The original filenames, evidence and licences stay inside each ZIP.

| File | First stop |
| --- | --- |
| [Product illustrations](Products/{{products}}) | Open `Start-here.html` to search {{count}} products in English and German. Use this revision for current drawings. `Sprig/artwork` holds the starter set. |
| [Platform draft](Drafts/Snacklist-Platform.zip) | `Start-here.html` and `Use.md` cover launcher icons and device checks. Sprig references in the CSV point to the outer `Sprig/` folder. |
| [Web draft](Drafts/Snacklist-Web-Study.zip) | Try `market-kitchen-en.html` or `market-kitchen-de.html`. Use `example.html` and `WEB.md` for the reusable controls. |
| [Store draft](Drafts/Snacklist-Listing.zip) | Open `index.html` for the two stores. Keep `evidence/` with the original Flutter images. |
| [Social draft](Drafts/Snacklist-Social.zip) | Open `market-social.html` for editable posts and ads. Match the PNGs to `captions.md`. |

## Watch the silent drafts

Lead with **Last drop**. Notice the empty bottle at home, add oil and leave it open for the next shopper. **One more squeeze** tries the same idea with toothpaste. Test data and illustrated scenes serve creative review. Check the shipping app and platform crop before any public use.

| Story | Feed | Vertical | X |
| --- | --- | --- | --- |
{{film_rows}}

For Last drop, match the `feed` and `paid` covers to the [still captions](Films/Last-drop/stills/captions.md). Other posters sit beside their films. Direction comparisons and raw tap rehearsals stay outside this kit.

## Check and refresh

[manifest.json](manifest.json) records the source, revision and SHA-256 for each delivered file. From the extracted folder, run `shasum -a 256 -c SHA256SUMS`. For a new revision, refresh the reviewed component exports in the studio checkout, then run `python3 -B design/studio/handoff/pack.py --products PATH_TO_VERSIONED_PRODUCT_ZIP{{sprig_arg}}`. Keep the prior file. The new name follows the new contents.
