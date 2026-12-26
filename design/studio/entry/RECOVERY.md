# Market · bringing a grocery back

**Approved for the draft, 20 December 2026.** A shopper taps the wrong box while reaching for the oil. Can they put it back before leaving the aisle? Can they still do it if they notice later?

[The item editor](EDITOR.md) opens from the name or details. The leading checkbox is separate. This pattern keeps the same check-off gesture and uses the existing recovery paths. The styling is part of the [Market preview](../../../.cursor/skills/verify-snacklist/features/quick-add.md#market-preview). The row restoration fix also applies to the regular list.

## Try it

Open `design/studio/out/market-recovery.html` after rebuilding. Try the phone targets before reading the explanations. Use **Pickle**, **Berry**, **Lemon** or **Tomato** and change brightness at any step.

1. Choose **Undo**. The notice names the item and the action brings back one unchecked bottle with “Extra virgin” still on the row.
2. Check it off again. Choose **Skip past Undo**. Find the oil in **Recently used** and tap the row. Fold and reopen the section to try the other starting state.
3. Choose **Offline**. Check off the oil. Where is the change saved? Fold the message and try Undo before reconnecting.
4. Choose **Retry**. This time the device can reach the server but the update is waiting. Compare **Refused**, where the bottle is already back on the list.

The review pauses until you act. Each step uses a captured Flutter frame and measured targets. Only the guided actions work. The app normally offers Undo for about four seconds. The inline edition fits the thread. The full edition includes a silent replay, large German text, typing with the keyboard open, same-name lists and partner updates. The optional mobile web comparison shows the same 15 groceries in two emulated browsers.

For free input and a real countdown, use **Widgetbook → Studio → Market → Pickle → Artikel bearbeiten · en** or the [app](../../../.cursor/skills/verify-snacklist/features/tick-and-undo.md). **Rückmeldungen · en** shows the reusable notices in isolation. Its network examples are static. The German versions have a **de** suffix.

## How to use the components

| Moment | Visual and action | Source |
| --- | --- | --- |
| Check off | Strike left to right, then close the row. Give Undo the selection colour. Keep a minimum 48 px target even when the browser reports desktop density. | [Row](../../../app/lib/list/list_view/item_row.dart), [MarketSurface](../../../app/lib/design/market.dart), [marketUndoBar](../../../app/lib/design/market_feedback.dart) |
| Check a match while typing | Keep the action inside Suggestions above the field. Wrap a long label to its own line. Keep the next query when undoing. | [MarketActionNote](../../../app/lib/design/market_feedback.dart), [Suggestions](../../../app/lib/list/add_sheet/add_sheet.dart) |
| Notice a mistake later | Keep Recently used readable, preserve its fold preference and return the item to its old place. If a partner already restored it, retire the stale action. | [ShoppingListView](../../../app/lib/list/list_view/shopping_list_view.dart) |
| Wait for sync | Give the message room above the first grocery. Collapse after three seconds. Let the shopper reopen it. Explain when the change is local and offer Retry on temporary failure. | [SyncIndicator](../../../app/lib/list/sync_indicator.dart), [MarketStatusText](../../../app/lib/design/market_feedback.dart) |
| Server refuses the change | Name the item, retire Undo and restore a usable row. Do not retry a refused change automatically. | [Rejection handler](../../../app/lib/list/list_screen.dart), [notices](../../../app/lib/design/market_feedback.dart) |
| Choose a list | Show a second line only when context helps. If two independent lists have the same title, keep the existing audience or short identifier visible above it. Keep the full accessible name. | [List switcher](../../../app/lib/list/list_switcher_button.dart) |
| Navigate or open the app | Use the device palette in the tab bar and wide rail. Keep the phone web prompt compact with separate Open and Close targets. | [Shell](../../../app/lib/shell/shell.dart), [mobile web prompt](../../../app/lib/core/open_app.dart) |

Check-off and the compact app prompt should never compete for the same space. The web prompt yields to the groceries on dismissal. The action stays above the input. Preserve the existing queue, Retry rules, gesture and reduced-motion behavior. No audio plays.

## Verification and release

- With two local demo shoppers, check off and undo on one phone. Confirm the same item on both and on the server. On the other phone wait out Undo, then use Recently used. [Shared-list recipe](../../../.cursor/skills/verify-snacklist/features/live-sync.md).
- Disconnect just one browser and compare the other list before and after reconnecting. Simulate temporary failures and an immediate refusal on the test page only. Check actual row height and tap again after the refusal. [Offline recipe](../../../.cursor/skills/verify-snacklist/features/offline.md).
- The independent-list pilot is separate. Use the Flutter fixture to check duplicate titles with normal and large text. This preview changes neither sharing permissions nor the stored name.
- Before a rollout, try the interaction one-handed on a physical phone with a real keyboard, VoiceOver and TalkBack. Ask a shopper who misses the first notice to put the oil back without hints. Ask whether the other shopper can already see an offline change. Verify the app link on an installed build. Keep the draft protected until the regular list changes have their own release review.

## Rebuild and verify

Use the pinned FVM SDK and [Quick Add prerequisites](FIELD.md#rebuild-and-verify). The screenshot path is mandatory. The test only exports frames to that path.

```sh
set -eu
export SCREENSHOT_DIR="$PWD/design/studio/out/recovery-frames"
export MARKET_FILM=pickle-light
mkdir -p "$SCREENSHOT_DIR"
(
  cd app
  ../.fvm/flutter_sdk/bin/flutter test --no-pub --reporter expanded --update-goldens \
    test/list/market_feedback_test.dart
)
node design/studio/entry/feedback.mjs "$SCREENSHOT_DIR"
node design/studio/entry/feedback-check.cjs
```

[The fixture](../../../app/test/list/market_feedback_test.dart) exports the tap bounds and the frames. The silent film uses 30 fps with reading pauses. The checker exercises 96 theme, brightness and scene combinations per edition in Chromium, WebKit and Firefox, including touch and keyboard at nine widths.

The six mobile web screenshots are optional. To include them, use only a local demo family. Export full browser viewports as PNGs in the frame directory with the prefix `feedback-` and these names before running the builder.

| Browser | With the earlier prompt | With the compact prompt | With the prompt dismissed |
| --- | --- | --- | --- |
| Pixel 7 in Chromium, light | `pixel-before` | `pixel-after` | `pixel-undo` after checking off bananas |
| iPhone 15 in WebKit, dark | `iphone-before` | `iphone-after` | `iphone-later` with bread in Recently used and the store folded |

The before frames use the Market list with the earlier navigation and web prompt. These are review fixtures. Keep them out of public product guidance until the design ships.
