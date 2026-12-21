# Toothpaste before bread

**For review on 21 December 2026.** A shopper will pass the chemist first. Find the toothpaste, put that stop first and check what the other shopper will see. Try this before reading the notes below.

## Review

- Open `design/studio/out/market-stores.html` for the walkthrough. The controls use positions measured in the running Flutter test. Only the pictured actions are wired. Grocery names and accounts are examples.
- Choose **Stores**. Tap the button carrying a number next to Chemist. Compare **First stop** with **After Corner shop**. The check marks the current position. Go back to your list. All four boxes should still be empty.
- Tap the shop’s name to rename it. Try **Delete?** with Corner shop. Read the consequence, cancel once and try again. Find both items in the resulting list.
- Watch the three separate silent clips below the guide. `market-stores.mp4` shows the tap path in 15 seconds. `market-stores-drag.mp4` shows a direct drag in about five. `market-stores-delete.mp4` follows the two groceries for 19 seconds. The pauses extend stills. Moving frames preserve the timing captured at 30 fps.
- Open the extra examples for a first store, a change by another shopper, an unavailable connection, a duplicate, a store added by your assistant, a chain with two apps and the German screens. For free interaction use **Studio → Market** in Widgetbook or the opt-in app. The guide uses fixed recordings, so dragging only works in the live Flutter versions.

## The decision

**Selected on 21 December 2026.** Keep one label for the destination and two independent targets per store. The number says where you are going. The name opens details. Deleting a store is rare, so it lives in details and requires a separate confirmation. The start of a new list has one primary action. The second store introduces the numbered controls.

## App shortcut during store creation

**Selected on 21 December 2026.** A shopper creating a store can decide about the app while they’re already thinking about that store. The [Flutter step](../../../app/lib/list/store_app_step.dart) never signs in, opens a retailer or asks for credentials. It adds a shortcut to the store header on this list. The arrow keeps the existing platform behaviour. The store’s own page lets you change or remove it later.

- Start with `design/studio/out/market-shortcut.html`. Add Lidl, type its name, and choose either the suggested row or **Next**. Add the shortcut, then compare the same groceries after **Skip for now**. The silent 14.6 second recording is `market-shortcut.mp4`.
- The chevron, system Back and Escape return to naming. Skip keeps the name without adding an app. A shop skipped here won't trigger the old matching card on the same visit to Stores. Skipping gives no answer on behalf of the other shoppers.
- For an ambiguous name choose a specific chain. For a nickname search the supported chains. We show actual app and country names from the registry. A choice matches the store to the chain and uses its default app. If a chain has multiple apps you can switch them in Stores.
- Use the same step from the item editor and the add sheet. Creating a store and editing an item's assignment remain separate decisions.
- When setting up several stores, choose the shortcuts together. Nothing starts checked. Skip keeps the stores in their original order. Reopening the first list's options to change its name doesn't prompt again about the same stores.

The first stop in this example is Corner shop, then Bakery. The test adds salt from the same shopper's other device to demonstrate the new stop. The shortcut never adds groceries.

## When a shop comes from somewhere else

A shopper who has just opened a list sent by their assistant is ready to find the first grocery. An optional loyalty app can wait. In the complete Market preview with `hide-categories` and `open-store-app`, leave the question below **Add store**. This keeps both the first grocery and the add action in place when a match arrives. With one shop there is no route to rearrange. With several, show the order hint and count unanswered matches. A single question needs no counter. Keep an alias in the question if it differs from the chain name.

In the 358 px local Flutter web example with **Open in app** visible, the old question left five complete grocery rows. Moving it to Stores left nine. This is a layout observation with test groceries. It does not show whether people can find the prompt. Give someone the task of opening the retailer’s app and watch where they look first. If people miss it, try a short invitation beside the store name in **Stores**.

A confirmed match adds one arrow in the store header. The tip names the app and can be dismissed. A declined match stays declined. Dismissing a dialog leaves a choice for later. The existing per-platform app and store-page destinations stay intact. The optional lookup cannot take the place of the grocery or change which list an assistant may use.

## Interaction contract

| Situation | Expected behaviour |
| --- | --- |
| Preview gates | The [complete Market stack](../../../app/lib/analytics/flags.dart) and `hide-categories` show **Stores** / **Läden**. The button becomes an accessible storefront icon where space runs out. The category editor and ordinary UI keep their existing navigation. |
| Reorder | Tap the number or use Tab and Enter to open the position sheet. Each choice commits once. A drag uses the same order write. A pending save temporarily disables the handles. The grocery section and item assignments follow the store. A failed write restores the previous order. |
| Motion | The drag proxy carries the stop over its neighbours. For a tap the [existing Glide renderer](../../../app/lib/list/list_view/glide.dart) moves the other rows from measured positions. The chosen store appears in the gap. Reduced motion skips that transition. The accessibility announcement follows the saved order. |
| Shared list | If a changed store name, store set or order arrived while choosing, discard the stale move. Recheck the affected store name and open count before deletion. These checks cover changes the client has received. The server’s existing concurrency behaviour is unchanged. |
| Delete | Say how many open items stay on the list and where to find them. Deleting also discards that store’s aisle order. The list keeps its groceries. Cancelling leaves the store intact. |
| Chains | `open-store-app` still controls chain matching and choosing a store app. A store can exist without a chain. A tap on the store name, a press on its position and launching a matched app have separate meanings. |
| Assistant | On an authorised list an enabled assistant can add or rename a store. `set_store_order` orders items **inside one store**. The numbered stops use the app’s `reorder_stores` operation. Never promise that choosing a list lets a tool rearrange the stops. |

The reusable pieces live in [MarketMenuSheet and MarketMenuRow](../../../app/lib/design/market_menu.dart), [MarketFormSheet](../../../app/lib/design/market_form.dart) and [MarketStoreList](../../../app/lib/list/market_stores.dart). Both store and store-app sheets share the close control, character, title and surface. The store-specific rules stay in the list feature.

## Reproduce

Run from the root with the pinned FVM SDK, the app dependencies, ImageMagick with AVIF, FFmpeg and the browsers from `e2e/` installed. Use a fresh directory for captures. The files under `out/` are local review material.

```sh
frames="$(mktemp -d)"
(cd app && MARKET_FILM=stores-pickle-light SCREENSHOT_DIR="$frames" \
  fvm flutter test --no-pub --update-goldens test/list/market_stores_test.dart)
node design/studio/entry/stores/build.mjs "$frames"
node design/studio/entry/stores/check.cjs

# Use a separate capture for the optional shortcut step and both choices.
frames="$(mktemp -d)"
(cd app && MARKET_FILM=shortcut-pickle-light SCREENSHOT_DIR="$frames" \
  fvm flutter test --no-pub --update-goldens test/list/market_stores_test.dart \
  test/onboarding/market_first_test.dart \
  --name 'Checkout ·|both suggestions|A nickname|Store apps at large|Choose shortcuts')
node design/studio/entry/shortcut/build.mjs "$frames"
node design/studio/entry/shortcut/check.cjs
```

Run the test without the environment variables and `--update-goldens` for a normal functional check. Use `--compact` on the builder for just the light Pickle and dark Berry guide. The full guide and its checks use all four themes in both brightness modes. They stay offline.

For the two-shopper test, follow the [store verification recipe](../../../.cursor/skills/verify-snacklist/features/stores-walk-order.md#market-store-order-preview). The extra assistant check requires the separate list-management server work in an isolated test environment. No live server switch is required to review the design.
