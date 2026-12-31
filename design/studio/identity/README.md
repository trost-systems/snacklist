# Snacklist across themes

The two-leaf apple and Sprig lettering identify Snacklist across Pickle, Berry, Lemon and Tomato. Use the [brand kit](../../brand/market/README.md) for final artwork and film files. The still comparisons here show how to judge recognition at different sizes.

## Apple motion

**Dewdrop** brings three ways of adding an item together in a single check. The green, gold and ink strokes enter on frames 4, 8 and 12. The check never slides sideways. The fruit opens around it, then the two leaves open in succession over the final notes. Let the full name rest through frame 71.

The [animation](dewdrop.js) draws the [same apple paths](marks.mjs) as the still. The interactive review always plays Dewdrop with the same Sprig outlines and the approved WAV. Changing a still comparison cannot change that close. The [lettering verification](../lettering/README.md#build-and-check) compares all 72 frames against the approved transparent movie.

## Review at real sizes

1. In Sizes look at the 16 px and 24 px rows at 100% zoom. Try Reversed. Look away and describe what you remember.
2. Select a symbol. In Use, hide the name, switch themes, then bring the name back. Check the silhouette on both surfaces. Tile shows the installed splash artwork, Apple the free-standing mark and Bag a historical sketch.
3. In Lettering compare both wordmarks against the same symbol. Use Sprig for production.
4. Open Dewdrop. Play once quietly, turn on sound and replay. Use the slider or arrow keys to inspect the join. Playback always begins at rest until someone presses Play.

## Build and check

From the repository root with the local `e2e` Playwright installation, run

```sh
node design/studio/identity/build.mjs
node design/studio/identity/check.cjs
```

Open `design/studio/out/identity.html` offline. The ZIP is a study for comparison. Regenerate `lineup.svg` with `--preview` only when deliberately changing the still artwork. The production files live in [the brand kit](../../brand/market/README.md).
