# Last drop or back to dinner?

Two working campaign directions for Snacklist. Nothing in this study is live.

## Five-line art plan

- Place the same kitchen moment on a feed, in a wide post, on a small landing page and in a paid vertical placement.
- A starts with the very last drop of olive oil. B starts with Pickle twirling pasta.
- Add olive oil to the shared shopping list while dinner cooks.
- The new item is there for the next shopper. The cook can turn back to the pan.
- Leave out app chrome, rival brands, audio and calls to action on social stills. Keep the olive oil unchecked until it is bought.

## What to decide

Should someone first recognise the empty bottle or recognise the cook?

**A · Last drop** was selected to introduce Snacklist on 20 December 2026. The tilted bottle,
the drop and the saved item tell the story at thumbnail size. The caption
gives the reader a useful habit even if they never click. Put the next
bottle on the shared list before the empty one goes in the recycling.

**B · Back to dinner** makes Pickle a recurring cook. The joke goes in
the post. The picture gets the relief of turning back to the pasta. Try
this as a returning series with a new ingredient and a new dish each time.

Look at the image for a couple of seconds without its caption. Ask what
happened and who will remember the oil at the store. A good answer mentions
adding it when it runs out. If someone thinks the oil was bought or the
app spotted an empty bottle on its own, revise the cue. These concepts
vary the illustration, palette and copy together. Audience response is
still untested.

For a second story, [One more squeeze](squeeze/README.md) follows the last of the toothpaste through a real Quick Add interaction. Try the film at feed size before comparing the wide and tall versions. Last drop remains the lead.

## Review and export

From the repo root, use Node and the installed Playwright from `e2e/`.
The export step also uses the local `zip` executable. No server is needed.

```sh
node design/studio/campaign/build.mjs
node design/studio/campaign/check.cjs --export
node design/studio/campaign/check.cjs --webkit
node design/studio/campaign/check.cjs --firefox
```

Open `../out/campaign-review.html` offline. Pick a placement and language.
The directions sit side by side from 601 px. Below that, switch A and B
without changing the placement. All visual examples are static. Only the
review controls take input.

The default export uses Market lettering. Repeat the commands with `--sprig` appended to each for the Sprig edition in `../out/campaign-sprig/`. Keep a whole set in one style for a campaign. The **Story** tab in the [combined review](../review/README.md) shows the chosen lettering directly.

The [motion study](film/README.md) combines the bottle and the cook in one ten-second film. Its moving parts use the same SVGs as the stills. Retain the named `data-part` groups and their pivots when editing these illustrations.

The Chromium export writes 16 PNGs into `../out/campaign-review/` and
packages them in `../out/campaign-review.zip` with the original vector
scenes, the review, font notices, editable text and `captions.md` indexed
by filename. Use the matching caption and alt text separately. Review
each file at the actual placement size before publishing.

| File prefix | Pixels | Composition |
| --- | --- | --- |
| `feed` | 1080 × 1350 | LinkedIn. One clear beat above the shared-list row. |
| `x` | 1600 × 900 | Landscape. Text on the left and the kitchen on the right. |
| `site` | 1080 × 1761 | A 360 px mobile hero at 3×. Illustrative header and primary action. |
| `paid` | 1080 × 1920 | Vertical. Leave room for placement controls and use the platform action. |

The suffix gives direction and language, e.g. `feed-a-de.png`. The QA
screenshots in `../out/campaign-frames/` include review controls. Keep
those out of campaign material.

## Make the next one

1. Pick a real moment. An empty salt shaker works for A. Pickle finishing
   pancakes after adding the last carton of milk works for B. Check the
   product claim against `.cursor/skills/verify-snacklist/features/FEATURES-FOR-WRITERS.md`.
2. Change `copy.json`. Headline arrays set the line breaks. X reuses
   the feed headline and gets its own short caption. Write the German
   line for the space. The `alt` field describes the drawing only.
3. Keep the top left clear on the 360-unit illustration grid. A fills a
   square. B leaves room underneath for two lines. Edit `last-drop.svg`
   and `dinner.svg` here. The build inserts the shared Pickle portrait
   at `<!--PICKLE-->` with a small eye adjustment for the large outline.
   Update the matching grocery illustration in `build.mjs` as well.
4. The receipt is editorial shorthand for a newly added item. Mia is
   fictional. The app’s production UI, final lettering, audio and paid
   destination are separate decisions. The default comes from
   `../lettering/signatures.mjs` and uses the small Market signature.
5. Rebuild and inspect both languages. The checks exercise 384 layout
   states per engine at 12 viewport widths in light and dark modes,
   touch, keyboard, offline loading and 32 pixel masks for clearance
   between lettering and the illustration. Inspect the framing, crop
   and native interface overlays by eye too.
