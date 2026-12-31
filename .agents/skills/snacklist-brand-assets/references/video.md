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

## Dewdrop

Use [the approved kit](../../../../design/brand/market/README.md) for all new productions. Give the close its own shot after the payoff. Check the export pipeline for an automatic ending before adding one.

| Destination | Master |
| --- | --- |
| Feed and ads | [1080 × 1350 MP4](../../../../design/brand/market/dewdrop/dewdrop-4x5.mp4) with sound |
| Reels and Shorts | [1080 × 1920 MP4](../../../../design/brand/market/dewdrop/dewdrop-9x16.mp4) with sound |
| Custom crop or score | [Transparent square MOV](../../../../design/brand/market/dewdrop/dewdrop.mov) and [17-DW WAV](../../../../design/brand/market/dewdrop/dewdrop.wav) |
| Musical reference | [MIDI score](../../../../design/brand/market/dewdrop/dewdrop.mid) |
| Reduced motion or less than 2.4 s available | [Stacked Sprig SVG](../../../../design/brand/market/lettering/sprig/stacked-full.svg) |

Play once at the original speed. Centre the entire square on light paper (`#fff8e9`). For custom edits, start the WAV and MOV at the same instant. An MP4 already includes that mix. End dialogue and music before the first note. Never layer another tick on the drawn check.

| Time | Frame at 30 fps | What to check |
| --- | --- | --- |
| 0 s | 0–3 | Four clear frames. A continuous paper background avoids a flash. |
| 128, 263 and 394 ms | 4, 8 and 12 | Each tap brings in a seed, first green, then gold, then ink. |
| 596 ms | 18 | All three paths meet at the start of the stationary check. |
| About 0.9 s | 27 | The chord lands on the upstroke. The apple fills around the check. |
| About 1.26 s | 38 | The high answer accompanies the leaves opening in succession. |
| 1.67–2.4 s | 50–71 | Hold the full name and listen through the decay. |

Watch the encoded ending on a phone. Keep the name clear of player controls. Inspect the join, listen for doubled audio and verify the last note can finish.

## Market examples

Lead with the moment someone notices the missing item. In [Last drop](../../../../design/studio/campaign/film/README.md), a person adds olive oil while cooking. Show an open box until someone buys it. Both silent campaign studies demonstrate how to carry a shot under the four clear frames of the transparent edit.

For a second story see [One more squeeze](../../../../design/studio/campaign/squeeze/README.md). Hold the saved row in place, keep the checkbox empty and bring the joke back around it. Keep an unedited tap for comparison when trimming a UI transition. Use the same approach in each language and crop.

For [the first list](../../../../design/studio/entry/FIRST.md), match the cooking illustration to the first real row. Hold on the local draft before any cut across sign-up. Label that cut in a tutorial. Keep an empty start separate from a finished shopping trip and show Undo only in a recovery story. Both review films are silent. Use an opt-in preview only in internal material until the depicted behavior is live.

When filming the [Market sharing preview](../../../../design/studio/entry/SHARING.md), hold on **Invited** before cutting to the other shopper’s phone. Use a consistent theme per device and show the recipient choosing to join before revealing the shared groceries. Identify the shopper in the shot or captions so the switch reads without colour. Use fictional names and groceries, and use only a non-redeemable code or QR. The private preview is for internal review until rollout.
