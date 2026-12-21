# Market · edit an item

**Field order selected, 20 December 2026.** Put **Details** immediately below **Quantity**, then **Brand**. Someone adjusting a count can leave a note like “Two ripe” in the next field. Keep the saved row’s brand and note in their familiar order.

[Quick Add](FIELD.md) saves when you tap a suggestion. Edits to an existing item stay in the editor until you choose Done. This preview uses the same [opt-in flags](../../../.cursor/skills/verify-snacklist/features/edit-item.md#market-preview) as the list.

## Try it

Open `design/studio/out/market-editor.html` after rebuilding. You’re asking someone to pick up six bananas, two ready to eat today.

1. Choose **List** and tap the name of the four bananas. The box on the left has a separate job in the app. It checks them off.
2. Tap **+** twice. Tap **Details** to enter “Two ripe” in the walkthrough. Check the figure and note together before choosing Done.
3. Try **Cancel** first. The list still has four. Repeat and tap **Done**. Look for one unchecked row with six and the note.
4. Switch themes midway. Below the walkthrough, try **Watch one edit** for the opening, typing and return to the list. Compare the shared list and the 320 px German example at double text size.

The two offline pages use Flutter test frames from the same 358 × 780 fixture. The short edition starts in Edit. Only the guided actions, Cancel, a step back from five or six, and the review controls respond. The full edition adds the silent clip and eight inspection views. The clip uses hardware keyboard input with reading holds between gestures. The screenshots with a software keyboard inset stop where the keys begin.

For free input, use **Widgetbook → Studio → Market → Pickle → Artikel bearbeiten · en** or its German counterpart. That story runs the app’s actual editor with in-memory data. Save, reopen the row, cancel an edit, check off and use Undo. Repeat with Berry, Lemon or Tomato. Use the local app with two test shoppers for sync.

## Reusing the controls

| Situation | Use | Keep |
| --- | --- | --- |
| Change an existing item | [EditItemSheet](../../../app/lib/list/edit_item_sheet.dart) | Editable name on the sign, then Quantity, Details and Brand. Tab follows the same order. A known product uses its drawing. At large text the name takes the space. |
| Build another form | [MarketFormSheet, MarketLabel and marketInputs](../../../app/lib/design/market_form.dart) | Label above each field, focus on the field. Keep actions above the keyboard when there is room. First let the header scroll, then the actions. Stack translated labels when needed. |
| Commit or dismiss | [MarketButton](../../../app/lib/design/market_button.dart) | One raised primary. Flat Cancel and inline icon actions. Empty names explain why Done is disabled. Save through the same handler on the keyboard. |
| Adjust a count | [QuantityGroup](../../../app/lib/list/add_sheet/compact_details.dart) | The same targets as Quick Add. Preserve typing and units. A step from 500 g yields 600 g. Allow room for the focus outline so the first digit stays visible. |
| Choose a store or order | [FoldoutChips](../../../app/lib/list/foldout_chips.dart) | Keep the current value compact and reveal choices in place. The learned place belongs to its original store. |
| Claim a share | [MarketToggleRow](../../../app/lib/design/market_selection.dart) | A single tap target, optional text about other shoppers and an amount that appears on selection. A shopping list row keeps two independent actions. |

Only changed fields are sent. If another shopper changes Brand while you edit Details, both changes survive. Two people editing the same field still use the app’s existing conflict rules. Creating a store is a separate confirmation. Cancel leaves the new store available and keeps the item at its previous store.

Before release, try the interaction one-handed on a small phone, including VoiceOver and TalkBack with the keyboard open. Check that the amount and note can be read together.

## Rebuild and verify

Use the repository’s pinned FVM SDK and the [Quick Add dependencies](FIELD.md#rebuild-and-verify). The output folder is ignored. The screenshot run writes review images there and leaves the checked-in reference images alone.

```sh
set -eu
export SCREENSHOT_DIR="$PWD/design/studio/out/editor-frames"
export MARKET_FILM=pickle-light
mkdir -p "$SCREENSHOT_DIR"
(
  cd app
  ../.fvm/flutter_sdk/bin/flutter test --no-pub --reporter expanded --update-goldens \
    test/list/market_editor_test.dart
)
node design/studio/entry/editor.mjs "$SCREENSHOT_DIR"
node design/studio/entry/editor-check.cjs
```

[The test](../../../app/test/list/market_editor_test.dart) exports the frame bounds for each tap. The inline edition shares identical image strips to stay under 512 kB. The full page embeds complete 2× images. Both run locally without a network connection. The checker exercises 48 states per edition in Chromium, WebKit and Firefox, including keyboard navigation, cancellation, theme changes and nine viewport widths.
