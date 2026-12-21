# “The pink one.”

**Question for review.** Can the person at the chemist find exactly the right bottle without a phone call? A second question matters at home. Can someone add a useful photo while writing almost nothing?

Open `design/studio/out/market-photo.html` on a phone or desktop. The two people and the shelf are fictional. They share in-memory data in one page. This is a working proposal alongside the [Flutter editor](../../entry/EDITOR.md). There is no upload, recognition service or shared file storage.

## Try it in both directions

1. Start as **Sam**. Find the right bottle on the shelf without reading any hints. Try the wrong size and the conditioner. The choices sit outside the phone. They test the shopping task. A real shopper would be standing in front of actual bottles.
2. Tap the thumbnail. Pinch or double-tap the bottle to enlarge it, then drag to read the size. The image and one close button fill the shopper’s screen. The shelf outside it belongs to the exercise. With a keyboard, use +, −, the arrow keys and 0 to reset.
3. Double-tap to fit again. Swipe down to return to the list, or use the X at any zoom. Escape also works. Only the checkbox on the list can mark an item as bought. Try it, then Undo. Opening a photo or choosing a bottle in the exercise leaves that checkbox alone.
4. Choose **Try adding the photo at home** below the shelf (or **Start at home** after a check-off), tap **Shampoo**, then **Add a photo**. Try the fictional sample. **Use photo** puts the choice in Mia’s draft. Switch to Sam to see what’s visible before saving. Come back as Mia and tap **Done** to share the change. Try Cancel and removing the image too.
5. The appearance controls let each shopper use their own theme and brightness. A conflicting edit asks you to reopen the item. Undo stays with the person who checked it off.

## The Flutter component

**Selected on 21 December 2026.** [The viewer](../../../../app/lib/design/product_photo.dart) uses `InteractiveViewer`. [The item row](../../../../app/lib/list/list_view/item_row.dart) has independent targets for the checkbox, photo and name. An `ItemPhotos` scope supplies image providers by item ID. A reference image replaces the drawing on that row only. A second contact cancels pull-to-close for the entire touch sequence. A pan that starts zoomed stays a pan. X, Escape, system Back and a deliberate downward swipe at fit leave the original list untouched. A short pull springs back. The viewer respects reduced motion and a rotated screen resets to fit.

Open **Studio → Market → a palette → Produktfoto** in Widgetbook. The sample bottle under `app/widgetbook/assets/market` is a byte-for-byte copy of the fictional product used in the web study. This keeps it available in the isolated Flutter test environment without bundling it into the released app. The Widgetbook row uses the real editor, checkbox and photo control. No server photo field, upload, retention policy or production feature is enabled. Attaching and comparing the two shoppers' views still happens only in the local web study.

To record the native viewer from the repository root, use a fresh folder and the project SDK. The capture plays at 30 fps. It shows a pinch, a pan to the label, a double-tap to fit and a swipe back. The inputs come from Flutter's gesture tests. The film only repeats still frames between gestures.

```sh
frames="$(mktemp -d)"
(cd app && SCREENSHOT_DIR="$frames" fvm flutter test --no-pub \
  --update-goldens test/list/product_photo_test.dart)
node design/studio/web/photo/film.mjs "$frames"
```

## Why this location

A product illustration lets a shopper scan a long list. The exact bottle matters when the shelf has lookalikes. One photo takes over the same space and gets its own target. Without a photo, editing an item’s name looks up its [illustration](../../products/README.md) again. Change toothpaste to `Proteinriegel` and switch shoppers to try it. The text opens the editor and the box checks off the item. Use an ordinary name and add useful words such as “300 ml” if needed. These still work with a screen reader, voice input, assistants, a slow connection and older clients.

Keep [capture](../../entry/FOCUS.md) fast. A camera on every row or another button by the everyday input would charge everyone for an occasional action. The editor puts the photo under Details, before Brand. Let the chooser show the audience before accepting the picture. The item save commits all edits together.

## Limits and a possible next test

- The local chooser accepts JPEG, PNG, WebP or AVIF up to 12 MB and 50 megapixels where the browser can decode them. The file stays in the page as a temporary object URL. Restart or reload to clear the exercise. The page has no analytics, persistence or account access. The sample comes from [the earlier study](../../lists/REVIEW.md).
- In a quick trial, ask one person to leave a reference, then hand the device to another and ask them to pick a bottle. Repeat with a short written detail and change which version goes first. Count wrong variants, follow-up questions and accidental checks. Ask who can see the photo before it is saved. Include a large-text pass and one real shelf under glare. This study supplies no evidence yet of a conversion lift.
- Before a product pilot, settle whether new list members can see old pictures, what survives a check-off and how removal and Undo interact. Show the audience at attachment and invitation. Limit reads and writes to current members. Test losing access during download, replacement and pending offline upload. Clear private caches on sign-out or access loss. Plan for deletion, expiry and orphan cleanup.
- Downsample safely, validate actual file content, remove location and metadata, handle failed transfers and preserve the text fallback. Define cost limits. Keep photos and filenames out of analytics. Leave image access out of assistant grants unless the person explicitly agrees to share photos in a future, reviewed permission flow.

See the [build instructions](../README.md#build-and-check).
