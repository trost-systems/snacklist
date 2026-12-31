# Last drop · silent motion study

1. Place an illustrated short in a 4∶5 social feed and in a 9∶16 vertical frame. Keep the idea legible at 358 px wide.
2. Start with one reluctant drop of olive oil over a pan of tomatoes and garlic.
3. Show someone typing and tapping **Olive oil**. Let the same bottle and words carry into the shared list.
4. Hold the unchecked result while Pickle gets back to dinner. Give Dewdrop a separate closing shot.
5. Omit sound, dialogue, a drawn keyboard, device chrome and any suggestion of automatic detection or purchase.

## Watch

Open `last-drop.html` in the kit’s `kitchen/` folder or under `design/studio/out/` after the build. Press **Play film**. The second row is the tap. The oil travels to the shared list and the box stays open. Scrub or use a scene button to inspect the handoff. Try both name treatments at the end. The cover and four MP4 drafts use Sprig. Sprig and Last drop are the selected designs. The cuts remain internal drafts.

The film combines the hook in **Last drop** with the cook in **Back to dinner**. First see whether the idea makes sense without a caption. Someone should be able to say who added the oil, what the next shopper sees and whether anyone has bought it. Test each still separately if you want to compare the two story ideas.

The illustrations simplify the Market picker and the list. The film cuts from the tap to the shared result. Real Quick Add keeps correction controls available. Use a current product recording to teach that flow. Check the actual platform crop, product behaviour and copy before publishing. The MP4s have no audio track.

## Captions to try

**English** · When do you remember you’re out of olive oil? Usually when the pan’s already hot. Try putting the next bottle on your shared list before the empty one goes in the recycling. What always runs out in your kitchen?

**Deutsch** · Wann fällt dir ein, dass das Olivenöl alle ist? Wenn die Pfanne schon heiß ist. Probier mal, die nächste Flasche auf eure gemeinsame Liste zu setzen, bevor die leere im Altglas landet. Was geht bei euch ständig aus?

**English video description** · A bottle squeezes its last drop into a pan. Someone types “oli” and taps “Olive oil”. Mia’s addition appears unchecked on a shared shopping list. Pickle lifts a forkful of spaghetti. Three strokes draw a check inside the yellow Snacklist apple.

**Deutsche Videobeschreibung** · Der letzte Tropfen Öl fällt in die Pfanne. Jemand tippt „oli“ ein und wählt „Olivenöl“. Auf der gemeinsamen Einkaufsliste steht „Von Mia hinzugefügt“. Das Kästchen ist noch leer. Pickle hebt eine Gabel Spaghetti. Drei Striche bilden den Haken im gelben Snacklist-Apfel.

## Editing notes

| Frames at 30 fps | Action |
| --- | --- |
| 0–59 | A bottle tips at the neck. The drop stretches at the lip, falls and splashes among the tomatoes. |
| 60–111 | The query grows to “oli”. Keep the options still. Show the touch beside the text and the selected suggestion lighting up. |
| 112–136 | The name and illustration move together. Let the bottle clear the title before the heading appears. |
| 137–227 | Leave the confirmation visible as the fork lifts. Hold the final dinner pose. |
| 228–299 | Start the transparent 72-frame Dewdrop master. Use its four clear lead frames over dinner. Cut to paper on the first green stroke. |

Use the matching `*-poster.png` before playback. The posting surface determines whether you can supply a separate cover. At 358 px wide the same composition fills the width. The vertical version moves the attribution under the product and leaves more space for platform controls. The language switch changes the headline, item, source and attribution together.

## Rebuild

Run `bash design/studio/review/make.sh` from the repository root. For a film-only iteration after the full build, run

```sh
node design/studio/campaign/film/build.mjs
node design/studio/campaign/film/check.cjs --all --frames
node design/studio/campaign/film/export.cjs
```

Run `node design/studio/products/check.mjs --scene last-drop` for the grocery inventory. Count the tomatoes and garlic in the pan and the spaghetti at dinner, as well as both suggestions. The typed prefix uses an edit pencil. Building and filming both compare the product labels and actual SVGs in English and German. The dinner pose stays still from frame 192 to 231. The encoder holds a single raster, verifying both the scene and the pixels of every frame.

The builder uses the Sprig campaign artwork and posters, local fonts, real suggestion strings, the shared illustration set and both Dewdrop lettering drawings. This silent draft uses the transparent Dewdrop master. For a scored production use the [Dewdrop mix](../../../brand/market/dewdrop/dewdrop.wav) once at frame 228. Edit the source artwork and run the full build after changing shared assets. The standalone player supports `scene.seek(ms)` for frame inspection. See `design/studio/out/review-frames/kitchen-*` for decoded film sheets and `movie-*` for review controls. The cover stays still until play, including with reduced motion. The film plays once and holds the last frame.
