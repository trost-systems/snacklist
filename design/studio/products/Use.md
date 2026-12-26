# Snacklist product illustrations

Open `Start-here.html` in a browser. It works offline. Search in English or German, then open a drawing to compare nearby products. **Hide names** and **32 px** give you the view a shopper gets before reading the label. Mark any drawings you misread and save the notes before closing.

## For editors

Use `Index.csv` to find the English and German names and the two matching files. The ID stays the same across languages and formats. Keep that ID in the project notes with the archive name and its SHA-256. To check a new delivery after extraction, run `shasum -a 256 -c SHA256SUMS` from the directory containing this file. A changed picture or a changed name may require a new capture.

- Use the **SVG** for scaling or animation. The **PNG** has a transparent 384 × 384 px canvas for editors that take raster images.
- Keep the square canvas, clear space and original colours on every list theme. Use 32 logical pixels next to the item name in the app. In a video scale the whole row together. Check the final crop at phone size.
- Distinguish the red eating apple from the golden Snacklist mark. Keep the list character outside product rows.
- A reference photo can occupy the same space in the app. When filming, prepare the illustration for that product too.

## Before every take

List every product that can appear, including suggestions, neighbours during scrolls, items mentioned in dialogue, photos, checked rows, captions and the thumbnail. Check both languages. In the Snacklist repository run `node design/studio/products/check.mjs --file items.txt --out take-art` with one product name per line and a new output directory. Review the exported drawings with the shot list. A missing or wrong drawing stops the take. Add the correct illustration first.

This is working design material. Artwork coverage is measured against named samples. Test recognition with shoppers before release.
