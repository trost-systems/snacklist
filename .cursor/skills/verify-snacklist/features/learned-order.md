# Learned order

Each list has its own walking order per store. The people sharing a list share that order. Automatic detection has a separate setting.

**Verified on 28 December 2026 at `6268578e`.** On the local web build, five ticks followed by a manual detection run moved the order closer to the walk. The settings switch was on. This check did not test opting out or the automatic schedule.

## What shoppers see

Snacklist uses the timing of ticks in the app to learn the order of items in each store. It uses no location data. Use the placement chip in the item editor to move an item to the start or beside another item. Items without a store keep their manual order.

## Verification

1. On a list with learned order, place an item at the start of a store and reopen the list. Verify its position.
2. Tick items in walking order. A tick offers Undo. The list has no trip timer, shopping question or History tab.
3. Open More › Settings › Detect trips from my ticks. Turn detection off and reload. The preference persists and the server stops learning from this person's ticks. Manual placement stays available.

The automated walk and opt-out are in `e2e/tests/learned-order.spec.ts`. The app's preference request is tested in `app/test/trip/detection_wire_test.dart`.

**Last verified.** 27 December 2026 on the removal branch based on `33d0999d`, with Flutter widget tests in English and German.
