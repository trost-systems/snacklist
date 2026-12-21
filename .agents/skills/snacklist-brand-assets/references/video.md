# Films, social posts and ads

Give the story one clear payoff. For a shopper who keeps doubling back, let the shared update land, show the uninterrupted trip and hold the smile. Keep the headline and product detail readable before introducing the name. Use everyday language and let the situation carry the joke.

Choose [the action sounds](sound.md) against the final picture. Check for existing effects in the recording first. Keep dialogue clear and let the score make room for the close. In a themed series the scene can have its own score and prop sounds. Keep familiar app actions consistent when cutting to the phone.

For [private social and paid stills](../../../../design/studio/social/README.md), edit the selected story in its own language, fit the words at each aspect ratio and export matching captions and alt text. Use the same illustration ID as the film. Keep the final action visible in the small crop.

## Product art

Every shopping item in every video needs a dedicated illustration. This includes app captures, site loops, ads, animations, tutorial GIFs and themed series. Count both what viewers see and what they hear.

1. Make a list of the individual products in the script and the real interface. Include neighbouring rows during a scroll, suggestions, results, recent purchases, completed rows, props that are shopping items, the cover and anything shown or mentioned by an assistant. Check each localised take. Keep variants like penne and lasagna sheets distinct.
2. Run `node design/studio/products/check.mjs --file items.txt --out take-art` with one product per line. Use a new folder for the shot. Use `--scenario` to include seeded items. Compare the exported drawings to the actual items. Product photos still need a matching illustration ready.
3. Add a [new master](../../../../design/studio/products/README.md) before filming a product without a correct match. A category picture, generic bag, platform emoji or unrelated variant fails this check. Exact aliases and quantities of the same product can share a master. A typed prefix is not a product.
4. Inspect a frame at every material change, including the first moment each row appears. Check at phone size with and without text and on every delivery crop. Recheck the inventory when anything changes. A passing inventory tells you the named drawings exist. Only the recorded pixels can show that the shot uses them correctly.

## Orchard · Market studies

Lead with the moment someone notices the missing item. In Last drop, a person adds olive oil while cooking. Show an open box until someone buys it. Use the Sprig take for the ending (`orchard-sprig.mov` for editing).

Use the [silent Orchard exports](../../../../design/studio/lettering/README.md#silent-motion) for the two-leaf apple. Centre the square MOV as one unit. Green, gold and ink converge at the fixed check. Keep its four transparent lead frames over the preceding shot to avoid a flash. Use the settled stacked SVG for reduced motion. Leave automatic “On the taps” endings and cue 17 off this cut. [Last drop](../../../../design/studio/campaign/film/README.md) shows the transition in both formats.

For a second story see [One more squeeze](../../../../design/studio/campaign/squeeze/README.md). Hold the saved row in place, keep the checkbox empty and bring the joke back around it. Keep an unedited tap for comparison when trimming a UI transition. Use the same approach in each language and crop.

For [the first list](../../../../design/studio/entry/FIRST.md), match the cooking illustration to the first real row. Hold on the local draft before any cut across sign-up. Label that cut in a tutorial. Keep an empty start separate from a finished shopping trip and show Undo only in a recovery story. Both review films are silent. Use an opt-in preview only in internal material until the depicted behavior is live.

When filming the [Market sharing preview](../../../../design/studio/entry/SHARING.md), hold on **Invited** before cutting to the other shopper’s phone. Use a consistent theme per device and show the recipient choosing to join before revealing the shared groceries. Identify the shopper in the shot or captions so the switch reads without colour. Use fictional names and groceries, and use only a non-redeemable code or QR. The private preview is for internal review until rollout.

## On the taps · existing productions

Use Motion B, Round 5 when a branded ending fits. Blue, tomato and mint represent people or ways of adding to one list. They converge into one check. Play the close once, in its own shot. Check the export pipeline first. The Royal Errand studio can append the animation and sound itself.

| Asset under `design/brand/` | Use |
| --- | --- |
| `motion/on-the-taps.mp4` | Ready-to-edit 1080 × 1350, 4:5, 30 fps, 2.4 s with marimba. It already includes audio. |
| `motion/on-the-taps.json` | Silent transparent Lottie, 256 × 256 composition, 72 frames. Center on light paper #f7f7f2. Play once. |
| `sounds/17-R-on-the-taps.wav` | Stereo master for a silent render or separate audio mix. Start at the same instant as frame zero. |
| `motion/on-the-taps-still.svg` | Settled light-background logo and name. Use for a poster, reduced motion or a short static ending. |
| `motion/on-the-taps.mid` | Editable note timing. The WAV preserves the approved marimba sound. |

For a 9:16 or landscape export, fit the square composition inside the frame without stretching it. Extend the paper to fill the canvas. Check the wordmark against platform controls at final display size. A feed MP4 placed over a different background may show a rectangular edge. Use the transparent composition for that case. If the shot cannot hold the full phrase, use the still or omit the close.

| Time | Frame at 30 fps | Sync check |
| --- | --- | --- |
| 0 | 0 | Start picture and WAV together. Four quiet frames of paper. |
| 127, 261, 392 ms | 4, 8, 12 | Blue, tomato and mint enter on C4, E4, G4. |
| 598 ms | 18 | The paths meet on E4 and the check starts. |
| 877–899 ms | 27 | G3, C4 and C5 support the nested squares and the upstroke. |
| 1.67–2.4 s | 50–71 | Hold the finished name and let the chord decay. |

Watch the encoded ending through the final frame. Listen for all three staggered taps, the fourth note, and the low part of the chord. An extra check-off sound, duplicate ending or clipped decay is a mixing error.
