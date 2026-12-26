# Market · quick entry, photos and sharing

For the current [photo study](../web/photo/README.md), compare three similar bottles on a shelf. The name stays required. A reference can be added later inside the item editor. Neither the old nor the new study uploads the image.

For the current picker and sharing pattern, see the [Flutter handoff](../entry/SHARING.md). The earlier study below places Invite directly in the picker. The draft moves it beside Members inside the list menu.

**Round six, exploratory.** Market is the preferred layout. Keep the illustrated characters, the alternating button corners and the quick entry field. Pickle is the founder’s likely choice. Berry and Lemon are possibilities for his partner. Anna, Ben and Sam are fictional shoppers.

## The review

1. **Quick add.** Anna’s field is at rest. Ben’s shows the controls immediately after adding two strawberry yogurts. Type “2 oat” on Anna’s side. Choose Oat milk. Change its quantity, store or details. Type another item immediately. The list stays visible and new rows keep their tag until you close the sheet. Use the handle, tap an unrelated row, press Escape or press Enter with a blank field to close. Dismissal clears the field.
2. **Edit item.** Anna has found bananas while adding groceries. Ben has the same item open. Tap the name to edit it, change four to six and try Done or Cancel. Tap the checkbox to check it off. The gesture is the same outside Quick add. There is no long-press action. On desktop, right-click or use F2 on a focused item. See [the decision and test plan](BEHAVIOR.md).
3. **Photo.** Tap the bottle thumbnail and zoom into the label. Check off the item from the photo or its checkbox. Try Undo. The camera by the empty field opens a new photo item. To attach a picture to an existing item, open the editor, choose Add photo, preview, confirm and finish with Done. A blank name at capture becomes “Photo item”.
4. **My lists.** Tap the list name. A lock and “Only you” identify private lists. Create another one and check who can see it.
5. **Invite.** Choose Invite beside Cabin trip on Anna’s side. Simulate inviting Sam. Before accepting, Sam sees the inviter and the list name. After accepting, he can edit that list. Check My lists on his side. He should see his own list and Cabin trip. Try removing him while he views a product. No invitation leaves this demo.

**Try a missed item.** Reset, choose Quick add and tap the checkboxes for toothpaste and bananas on Anna’s side. Undo restores only the bananas. Scroll down to Recently used and tap toothpaste to restore it too. Both return to their old positions. The four-second Undo also appears on a highlighted match in this prototype, an extension to today’s app.

The separate Add button duplicated the decision to tap a suggestion. The new field uses that space for text and a contextual camera or clear action. The 104 px header saves 39 px from the previous Market list. Invite sits beside each list in the picker. The study aims for 48 px touch targets on app controls. The microphone stays out pending a reliable dictation trial on real devices.

The scene pairs two interactive screens, stacked on narrow displays except in Edit item, where you can switch between shoppers. The control below the pair lets you switch Anna between Berry and Lemon. EN and DE change the app language. The surrounding review tools use English. Sound starts off. The cues are 03-E1 on add, 01-G1 on check and 02-C on undo, once per local gesture.

## What to keep testing

- An illustration helps someone find shampoo. A photograph helps them choose this shampoo. Give the reference image priority in the same slot. Keep the brand character separate. The photo should be reachable in one tap without marking the item bought.
- Keep a name useful and optional at capture time. This study uses “Photo item” when the name is blank. It does no image recognition. A photo alone gives the current text classifier, voice tools and assistive technology little information. Try a short spoken label, or a store choice after capture. Test several unnamed photos in the same list. Never delay the first save waiting for a model.
- On a real device, test the shot with glare and a crowded shelf. Can the shopper tell shampoo from conditioner, check the size and find the right variant? Ask them to buy it without a follow-up message.
- Test the invite with one shared grocery list, one private gift list and one trip with different people. Check whether people can answer who can see each photo before they press Invite. Keep default capture separate from the most recently viewed trip.

## Boundaries

The two views are an in-memory simulation in one HTML document. Sam is a test recipient for Anna’s invitations. Real accounts, network uploads, device cameras, permissions, notifications, storage, billing, voice and sync are outside this prototype. The chooser accepts decodable JPEG, PNG, WebP or AVIF files up to 12 MB. It uses object URLs in this page, with no persistence or external requests. The included shampoo reference is an AI-generated fictional sample. Reset or reload to clear the demo.

The current app already handles a name, brand, details and quantity. Photos and per-list invitations are design proposals. Today lists live inside a household. The access policy in supabase/migrations/20261108144409_households_lists.sql and the reads and subscriptions in app/lib/list/list_repository.dart use that household. An ordinary household invitation cannot promise access to one list only. A production rollout needs a verified boundary for items, originals, thumbnails, offline caches and invitation previews. Test revocation, queued offline changes and old clients. Previously downloaded files cannot be recalled by changing a permission. Keep the longer migration and implementation discussion separate from this visual test.

## Reproduce

From design/studio/lists, run `python3 -B compile_lists.py` and `node check.cjs`. The prototype reuses Market styling, the Pop illustrations, the candidate mark, local fonts and the three existing sounds. Control glyphs are Google Material Icons converted from the Flutter SDK to SVG paths. The original notices accompany the package. The browser check samples 240 combinations of width, language, light or dark, Anna’s theme and scenario. It checks resting target sizes and exercises suggestion selection, repeated entry, keyboard shortcuts, duplicate handling, overlay dismissal, local file selection, label zoom, check-off, Undo replacement and expiry, restoring an earlier item, live edits in the paired views, list creation and the invitation lifecycle. These are local UI tests. They do not prove server authorization, native keyboard behavior, screen-reader support or real-world usability. Suggestions here use a small built-in vocabulary and recent checks on the current example list.
