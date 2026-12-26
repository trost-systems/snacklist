# Snacklist · Social stills

Open **market-social.html** offline. Choose **Last drop** or **One more squeeze**, then **EN** or **DE**. Each PNG link saves the picture at the size printed beside it, even on a phone. Choose **Check vertical crop** to see a centred 4∶5 cut inside the taller ad. The guides stay out of the picture.

- **Edit copy** updates all four layouts in the current language. Use line breaks for the headline. The wide panel chooses its own break. Long or empty lines pause image downloads until they fit.
- **Captions & alt text** has separate posts for LinkedIn and X, one ad caption and one description of the illustration and shopping row. The visible headline and action are included in the exported alt text. Download the matching notes by filename.
- **Save copy.json** keeps the words for both stories and languages. **Reset this version** restores only the selected story and language, including the captions. Reloading clears all edits. Everything stays on this device.

## What to look for

1. See the last drop of oil over the hot pan, then try the joke about one tooth.
2. Keep the two-leaf apple and compact Sprig beside a short headline.
3. Put the next bottle or tube on the shared list while the empty one is still in hand.
4. Look for Mia’s name beside the same product. The open box means someone still has to buy it.
5. Leave out platform chrome, links, sound and purchase claims.

| Placement | PNG size | Framing at 358 px wide |
| --- | --- | --- |
| LinkedIn | 1080 × 1350 | Large headline beside the pour. The action and the result sit together below the pan. |
| X | 1600 × 900 | A side panel keeps the open row readable beside the full-height illustration. |
| Square ad | 1080 × 1080 | Move the action beside the illustration to leave the bottom edge for the open item. |
| Vertical ad | 1080 × 1920 | Keep the mark and result inside the centred 4∶5 guide. Reserve the bottom fifth for controls. |

These are private drafts. The shopping rows are captures of the working Market web example with fictional shoppers. The checker types the exact item and presses Enter. It applies the Berry or Lemon whole-list theme and verifies the open box, name, illustration and attribution before cropping. The example uses a local list. Check the shipping product, live placement overlays, copy and accessibility before any publication.

## Rebuild in the repository

Use Node 22 or later, the locked Playwright install in `e2e`, Chromium, WebKit and Firefox, plus `zip` and `unzip`. From the repository root, prepare the shared foundations and kitchen example once, and again if their inputs change.

```sh
node design/studio/type/build.mjs
node design/studio/web/landing/build.mjs
```

For a new set of words, replace `design/studio/social/copy.json` with the reviewed download. Then run

```sh
node design/studio/social/build.mjs
node design/studio/social/check.mjs --export
```

The check opens the local file offline in three engines. It checks all PNG sizes and filenames, compares native downloads with embedded data, measures space around the lettering and tests editing and keyboard, touch and narrow layouts. The output under `design/studio/out/` includes the standalone page, the 16 PNGs and writing in `social/`, review screenshots in `social-frames/` and the checked `Snacklist-Social.zip`. Omit `--export` to run only the checks.

For another story, start with the illustration groups in `design/studio/campaign/` and exact bilingual names in `design/studio/products/scenes.mjs`. Reuse the web example and its product drawings. Check that the added item and unchecked state agree with the artwork at 358 px before sharing for review.
