# Learned order

> **Independent lists pilot, off by default.** Each store has a separate walking order for each list. Everyone on the list shares the route. New items without a known place follow the known items in the order you add them. You can put items in the order you pass them in the store. A new list starts in walking order without requiring the separate trip detection feature.
>
> **Last verified for the pilot.** 23 December 2026, rebased onto main 7555d046; production switches stay off. Earlier: 20 December 2026, local changes based on bdfedd48, store order, independent list isolation and MCP batch tests. The existing experience is described below.

## What shoppers see

Snacklist uses the timing of ticks in the app to learn the order of items in each store. It uses no location data. Use the placement chip in the item editor to move an item to the start or beside another item. Items without a store keep their manual order.

## Verification

1. On a list with learned order, place an item at the start of a store and reopen the list. Verify its position.
2. Tick items in walking order. A tick offers Undo. The list has no trip timer, shopping question or History tab.
3. Open More › Settings › Detect trips from my ticks. Turn detection off and reload. The preference persists and the server stops learning from this person's ticks. Manual placement stays available.

The automated walk and opt-out are in `e2e/tests/learned-order.spec.ts`. The app's preference request is tested in `app/test/trip/detection_wire_test.dart`.

**Last verified.** 27 December 2026 on the removal branch based on `33d0999d`, with Flutter widget tests in English and German.
