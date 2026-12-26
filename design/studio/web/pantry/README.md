# What’s in the bag?

This records the original twelve additions to the first set. Use [the full product library](../../products/README.md) for all new work, including any video.

Open `design/studio/out/market-pantry.html` at 100%. The twelve proposals are drawn at **32 px**, the size of `MarketProduct` on a Flutter list. Guess before tapping. Each tap shows the name, an enlargement, the same small image on a labelled row and an SVG download. Use the arrows to compare neighbours.

Mark **Hard to recognise** if the image made you think of something else. The question marks and a short list at the bottom stay on this page until reload. Use **Show names** to reveal the rest. **Compare existing set** brings up the fifteen existing products and the fallback bag. Try light, dark and German. The hidden caption keeps its space before reveal so that the next tap stays put.

## How to draw the next one

1. Start with the silhouette of a familiar object. Try a cardboard carton, a soft tube or a handled jug. Give the shape one distinguishing detail that still reads at 32 px.
2. Use a 48 × 48 transparent view box, round joins and ends, 2.5 units of dark plum ink and two or three flat fills. Keep one pixel of clear space around the 32 px export. A slight lean can give an upright bottle character. Keep the product free of faces, brand lettering and shadow.
3. Check it inside the current app row. Keep the eye on the name and quantity. The red apple with a single leaf is food. The golden apple with its check is the signature.
4. Ask a few shoppers what they see before revealing the text. If two people independently name the same wrong item, revise its silhouette. A row in the app always keeps a useful text label, including when artwork is missing.

`Snacklist-Pantry-Study.zip` contains twelve SVGs, transparent 32, 64 and 96 px PNGs, a list of the names and the offline review. `export.cjs` checks centring, opacity at the edges, raster dimensions and the ZIP inventory. The [Sprig kit](../../review/SPRIG.md) contains the original fifteen products and fallback. The Market app study and landing examples now use the expanded bilingual catalogue. Confirm that each new name resolves exactly and that the fallback stays reserved for an unknown on an ordinary list.

See the [build instructions](../README.md#build-and-check).
