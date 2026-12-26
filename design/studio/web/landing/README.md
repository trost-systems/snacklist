# Last drop on the web

Can someone understand what a shared list does by trying it once? This mobile-first study takes the [kitchen story](../../campaign/film/README.md) from the film to a working example.

Open `design/studio/out/market-kitchen.html`. The browser language sets the first view. Use `market-kitchen-en.html` or `market-kitchen-de.html` for a specific starting language. All three are local, single-file studies. No account, service, network or tracking is involved.

## Try it

**Lead with adding at home.** Let Mia act while the bottle is in her hand. Sam seeing the oil at the shop is the payoff. Keep the example focused on that exchange. Leave only Restart under the two views.

1. Follow the button under the pan. Tap **Olive oil** on Mia’s side. Find the new, unchecked item on Sam’s side. Notice the two shoppers have different themes on the same list.
2. Tap + for a second bottle. Tap the name to add “Glass bottle” and use Done. Press the box on Sam’s side and try Undo. Acknowledge the purchase only when the shopper checks it off.
3. Enter `3x Mangoes`. Use the first suggestion to add it as written. Enter `Bread` to edit an existing row. Change languages. Typed words stay yours. Restart or reload to clear the example.

A local array connects the two views. The example uses small bilingual fixtures for matching, quantity and history. The name comparison recognises both labels of each fixture. Enter chooses olive oil for the untouched first example. Typing replaces the sample and restores the exact entry as the first choice. Product art uses [the full catalogue](../../products/README.md), separately from suggestion and duplicate handling. Try `Milch laktosefrei` and `Proteinriegel`. Olive bread has its olive detail. Oat milk has an ear of grain. The real app handles sync, membership, list order, parsing and recovery.

## Layout and motion

- Give the first screen to one ordinary problem, the last drop over a hot pan. Leave the shopper’s name and row unobstructed. Hold off on secondary questions until after the example.
- At 358 px the headline sits beside the bottle. Keep the drop and tomatoes clear of letters. Use the compact Sprig lockup. Stack Mia and Sam in reading order. At 701 px and above they sit together when the type size allows. At large type reflow the illustration and the pair independently.
- The steam, drop and small marks settle once. The item enters in 260 ms. The edit sheet opens and closes in 180 ms. Strike the item before closing the gap. Respect reduced motion. Leave the demo silent. Without JavaScript, the same words lead to an unchecked example and the native questions still work.
- The [shared web parts](../README.md) come from the selected type and colour roles. `market-controls-web.html` is an offline copy of the bilingual Saturday shopping example. `Snacklist-Web-Study.zip` contains the two language pages, the example with relative files, the selected styles, local fonts with licences, art, the Sprig header cuts and [usage notes](WEB.md).

## Try the controls

Open `market-controls-web.html`. Edit the oat milk note, check it off, turn the reminder off and on, then change the day or time. Choose **Fail once** under **Next save** to try recovery. Use **Deutsch** to check the same draft in German. The controls example has no notification permission, storage or service calls.

`controls.html` and `controls.js` are the source templates. `deliver.mjs` uses the two app ARB files for shared labels, bundles both languages and switches between embedded and file-based resources. The switch and radio rows follow [Market selection](../../../../app/lib/design/market_selection.dart). The Friday 19:00 default, day choices and five-minute intervals come from [shopping reminders](../../../../app/lib/settings/shopping_reminders.dart). This small form fixes Saturday as the shopping day.

## Rebuild and review

Use `bash design/studio/web/make.sh` from the repository root. The landing checks exercise English and German, 240–1920 px, 200% root text, keyboard, touch, validation, repeated changes, literal markup, motion, Undo, reset and static fallbacks. The separate controls check covers each of eight theme and mode combinations in both languages, with reduced motion, forced colours, 200% type, keyboard navigation, taps, drag cancellation, invalid input and a failed save followed by retry.

For a controls-only pass with current foundations and kitchen pages, run the commands below from the repository root. Rebuild the kitchen pages first if the product library changes. The ZIP includes the existing English and German files.

```sh
review=$(mktemp -d)
node design/studio/web/landing/deliver.mjs
MARKET_PROOF="$review/proofs" node design/studio/web/landing/controls-check.cjs
unzip -q design/studio/out/Snacklist-Web-Study.zip -d "$review/unpacked"
MARKET_EXAMPLE="$review/unpacked/example.html" node design/studio/web/landing/controls-check.cjs
```

Ask someone who shares shopping duties what they expect before tapping. Can they point to the second device, distinguish a new item from a bought one and add a staple of their own? Keep the current launch message as the comparison. A click on a demo is no evidence of a sale. Do a comprehension check before planning a traffic test.

This is an alternative first screen for review. Keep the existing approved copy, legal links, language paths, release holds, live signup and consent flows in place. A future site change requires a separate integration and checks against available features.
