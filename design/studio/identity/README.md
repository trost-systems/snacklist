# A recognisable Snacklist across themes

**B is the working symbol.** Keep the two-leaf apple and **2 · Orchard** for its three incoming strokes. Keep A as the current reference. Set C aside because the smiling bag felt too familiar alongside another shopping app. Lettering is under review. The sound for the new close is deferred. Use the [brand masters](../../brand/README.md) for published work. The app icon, website, app audio policy, release jobs and existing video close are unchanged by this study.

For the [current silent comparison](../lettering/README.md), use **Play both** to compare the names on one timeline. The earlier palette comparison below keeps its reference soundtrack for the archive.

## Apple motion

Open `design/studio/out/apple-motion.html` after the [build](#build-and-check). The visual decision is recorded below. To revisit the comparison, try **Compare all** at **½×**. Pause near 0.43 s and tap a swatch to compare just the incoming strokes. Scrubbing pauses playback. A selection made from the final still starts a fresh pass unless reduced motion is enabled. In that case use Play.

| Study | Three taps, in order | What to look for |
| --- | --- | --- |
| 1 · Original | Cobalt, coral, mint | Does the familiar colour sequence earn its place alongside the new yellow and green? |
| 2 · Orchard | Leaf green, gold, ink | A darker version of the fruit colours stays legible against cream. The third tap is already the colour of the check. |
| 3 · Outlined | Pale green, yellow, ink | The exact apple fills need an ink edge on cream. Check whether the edge feels too busy at phone size. |
| 4 · Ink only | Ink throughout | The eye can follow one line. Colour first appears when the apple forms. |

The [motion drawing](apple.js) uses the same [apple paths](marks.mjs) as the still. The check occupies its final size and position from its first point. Colour is the only difference between the four cuts. After frame 17 even the artwork is identical. Leave the first four frames for the lead-in to the [marimba recording](../../brand/sounds/17-R-on-the-taps.wav).

| Frames at 30 fps | Action |
| --- | --- |
| 4, 8, 12 | Enter on the three taps. Aim each curve at the exact start of the final check. |
| 17–27 | The tips meet in ink. Trace the check once with no sideways shift or rebound. |
| 25–37 | Grow the yellow fruit behind the check. Draw its outline up from the base on both sides. |
| 35–50 | Lift the letters into position. Open the leaves only after the outline closes. |
| 50–72 | Hold the finished mark and name. The review rests on this frame and plays once on request. |

**Orchard selected, 19 December 2026.** Keep the stroke palette independent of the shopper’s personal theme. Its green and gold foreshadow the two areas of colour in the fruit. The third stroke is already the colour of the check. The name uses the Market outlines for comparison. The audio in the previous films is a timing reference only. Revisit cue 17 for the new close later. Leave the existing master and all other cues intact.

![The current tile, the two-leaf apple check and the bag with a check for a smile, all with the proposed Market lettering](lineup.svg)

## Original symbol and lettering study

1. **Start small.** In Sizes, look at the 16 px and 24 px rows at 100% zoom. Try Reversed. Look away and describe what you remember.
2. **Change everything around the symbol.** Select a mark at the top. In use, hide the name with the eye control, switch from Pickle to Berry and then to Lemon or Tomato. Check the post, site header and app icon. In App, compare the same groceries on two phones in light and dark. Look first at the items to buy. The logo should stay easy to find without winning that first glance.
3. **Choose lettering separately.** In Lettering, compare the same symbol with the current Bricolage Grotesque outlines and the new hand-drawn Market name. Pick one and revisit the examples. Switch EN and DE to check the longer lines.
4. **Watch the close.** In Motion, play once silently. Turn sound on and play again. Drag the timeline to see where the three taps become the check. The controls work with the keyboard. Every study opens on a still.

These are design judgements. To measure recognition, show a person one example without explaining it. Later, mix it with unfamiliar marks at toolbar size and ask which one they saw. Rotate the first example between people. Record what they thought the product did before naming Snacklist. This review stores no choices or analytics.

## What stays the same

The idea is to get a need out of your head the second you notice it. The toothpaste story pairs the last squeeze with a visible addition to the list. An added item stays unchecked. A check on an item means someone bought it.

Keep a single shape, a fixed wordmark and the three-stroke rhythm across media. Give the shopper their choice of shop-sign colour, character and supporting palette. Use the same scalloped edge where the sign meets the list or receipt. In the app, use the character in available header space and leave the field and the item names in charge of the interaction.

| Direction | Design rationale | What to check |
| --- | --- | --- |
| A · Tile | The current cobalt and yellow squares have the most continuity with the shipped icon. | The one-colour version can look like a checkbox. |
| B · Apple | The two leaves frame a clear check. This echoes the first Market study and leaves room for the character. | Does it suggest groceries broadly enough for a list that also holds toothpaste? |
| C · Bag | The final check becomes a smile. Shopping is legible even without a food illustration. | The face needs more separation at 16 px. The runner already carries a second bag. |

**Test the lettering separately.** The cut corners of the stems and the square dot of the i carry the button shapes into the name. The display and reading fonts can remain Bricolage Grotesque and Inter. Reserve the nine Market outlines for the name Snacklist.

## Drawing and playback rules for these proofs

- Draw the symbol from its own master. Use the small drawing through 24 px. The bag loses its side fold and its eyes have more separation from the tick. One-ink artwork has transparent counters. Use the reversed version on a dark field.
- Judge the 72 px round crop separately from the launcher mask. The asymmetric bag occupies 65.7% of the round diameter and sits one pixel high at this size. The apple occupies 73%. The current tile keeps its existing full-bleed colour treatment.
- The [approved animation](../../brand/motion/on-the-taps.json) supplies the tap and letter timings. A and C keep the original paths for comparison. B uses the new fixed check and Orchard strokes. Hold to frame 72 at 30 fps.
- The preview opens silent. Play is deliberate, never automatic. The small MP3 is for listening in the review. The optional films use the [stereo WAV](../../brand/sounds/17-R-on-the-taps.wav) once. A plus Current is an SVG interpretation of the original motion. For a live edit use the approved master.
- The shopping pair, website, post and home screen are illustrations of proposed placements. They have no account, shopping or navigation actions. The theme choice is local. No authenticity, trademark clearance, accessibility conformance or audience lift has been established by these drawings.

## Build and check

From the repository root, use Node, FFmpeg with libmp3lame and libx264, and zip. For the browser checks and optional film export, use the repo’s e2e Playwright install with Chromium.

```sh
node design/studio/identity/build.mjs
node design/studio/identity/check.cjs --frames
node design/studio/identity/film.cjs --apple
node design/studio/identity/film.cjs
```

Open `design/studio/out/identity.html` or `design/studio/out/apple-motion.html` directly. Both files embed artwork, type, licences and audio. `Snacklist-identity-study.zip` contains both reviews and the transparent SVG studies.

The `--apple` film step creates `Snacklist-apple-motion.zip` with the offline colour comparison, four 1080 × 1350 films, a synchronised 1536 × 1536 comparison and a transparent final SVG. Inspect the 72-frame sheets in `out/apple-motion/`. The geometry test samples each treatment every quarter frame, checks every input path against the start of the check, and compares the reveal across treatments.

The optional film step creates `Snacklist-identity-review.zip` with the study, six 1080 × 1350 post proofs and four films. The comparison places A, B and C left to right with the same Market name and one soundtrack. Individual files live in `out/identity-posters/` and `out/identity-films/`. Keep the review drafts out of publishing pipelines.

The drawing source is [marks.mjs](marks.mjs) and [market.mjs](market.mjs). [squeeze.svg](squeeze.svg) is the original campaign illustration. The [existing Market artwork](../pop/art.js) supplies the characters and product row drawings. After intentional artwork changes, rebuild with `--preview` and inspect the tracked [lineup](lineup.svg). Normal builds check that it is current. No generated review, video or package is needed by a release build.
