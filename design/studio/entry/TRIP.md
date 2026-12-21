# Market · the first shopping trip

**Flutter design review, 20 December 2026.** The oil is already on the list. Can a few extra taps make dinner easier without getting in the way of a one-item shop?

## Review it

Run the commands below, then open `design/studio/out/market-trip.html` directly. This guided review uses actual Flutter frames with controls measured on a 358 px screen. Use the highlighted choices or the matching controls inside the phone. The chapters let you start a different example. No tap makes a purchase, shares a list, copies a message or sends anything to an assistant.

1. Choose **Plan dinner with AI → Tomato pasta**. The first suggestion uses the oil. Check spaghetti and salt as already at home. The preview should propose just tomatoes. Check the original list before adding and after **Continue free**.
2. Repeat that route. This time open **Check compatibility** and **See Premium plans**. Switch between Yearly and Lifetime. Each plan shows the amount once. The button names the action. Its screen reader label includes the selected store price. Use the back arrow at the top to return to the list. Both groceries should still be there. Prices are fixtures.
3. At **Pasta**, check all three ingredients. There is nothing to add. Compare **Toast**, where you already have eggs and can keep bread and tomatoes with no store offer.
4. Choose **Voice**. Someone just used up the toothpaste. Compare how they could add the next one from a speaker or a phone. Back on **First list**, try **Invite someone** and **Just the list, thanks**.

The short review pairs light Pickle with dark Berry. The full one includes both modes of all four themes and a silent 25.2-second film. The film follows the free path with reading pauses and real Flutter press, checkbox and page transitions. The [earlier study](journey/README.md) lets you try arbitrary combinations within the sample recipes. The [first-list review](FIRST.md) covers the steps before the new prompt.

[Connect an assistant](assistant/README.md) after a simulated purchase. A confirmed purchase on the guided offer opens setup. Review the real Flutter captures, then try the separate fictional chat to see how permissions affect the next shop.

## How to decide

- **Can someone stop after one item?** The first thing they see after saving is the list they just made. The question sits below it. Quick Add, the checkboxes and editing all stay available.
- **Did the answer change the list?** Pantry checks change both the example message and the proposed rows. The final tap adds those rows for free. If the proposal changes on another device, the shopper sees the ingredients again.
- **What would a buyer get?** The example runs on the device. Premium connects a compatible assistant the shopper already uses. It does not include that assistant. Sharing and voice remain free. A compatibility question is a way to investigate support, never a guarantee.

## Scope of the Flutter preview

- Keep `market-first-trip` off. It also requires the [Market preview](../../../.cursor/skills/verify-snacklist/features/quick-add.md#market-preview) and [independent lists](../../../docs/INDEPENDENT_LISTS.md). Use disposable local data and the [verification recipe](../../../.cursor/skills/verify-snacklist/features/onboarding.md#market-first-trip-preview). No live rollout or paid conversion experiment is part of this review.
- A saved, nonempty private draft on a new account can start one optional example. The session, owner, list and starter IDs must still match. Back lets the shopper reconsider. Closing the prompt, continuing free or leaving the session ends the invitation. An incoming invite keeps the existing join flow.
- [Four recipes](../../../app/lib/onboarding/first_trip.dart) use a small set of bundled English and German ingredient names and aliases. The menu ranks matches with active items first. The example does not infer a diet, estimate quantities or classify arbitrary products. An unrecognized starter uses a generic voice phrase. Voice setup opens existing instructions and never starts a recording.
- Use the regular optimistic item queue and server categorization. Save only confirmed additions. The recipe and pantry choices stay in memory. Confirmed rows sync as normal groceries. They use the existing suggestion source and consent rules. No prompts or ingredient names go to analytics.
- The [handoff](../../../app/lib/shell/first_trip_slot.dart) waits for acknowledged rows before checking the store build, account, previous offer and server switch. The free exit stays available while checking. The existing Premium page checks eligibility again and loads actual prices only when the shopper asks. A skipped offer does not count as a view. Only the chosen recipe and the added ingredient identifiers replace the generic demo. More → Premium retains its regular example.

## Rebuild and verify

The [setup regression tests](../../../app/test/onboarding/private_setup_test.dart) cover two overlapping membership reads, retry and an account change. After a private list is created, a real-time update can supersede the read that follows creation. If membership is still missing, read once more before adding the starter. If it is still missing, show the existing retry with the draft intact. Never redirect a draft to a different account.

Use the [studio prerequisites](FIELD.md#rebuild-and-verify) and repository-pinned Flutter SDK. Start with a new output directory. Set `SCREENSHOT_DIR` only for the capture suite. The artwork exporter checks the six checked-in PNGs with `--check` and regenerates them without it.

```sh
set -eu
node design/studio/entry/journey/export.cjs --check
frames="$(mktemp -d)"
(
  cd app
  ../.fvm/flutter_sdk/bin/flutter test --no-pub test/onboarding/first_trip_test.dart \
    test/onboarding/private_setup_test.dart
  MARKET_FILM=trip-pickle-light SCREENSHOT_DIR="$frames" \
    ../.fvm/flutter_sdk/bin/flutter test --no-pub -j 1 --update-goldens \
    test/onboarding/first_trip_review_test.dart
)
node design/studio/entry/trip.mjs "$frames"
node design/studio/entry/trip-check.cjs
```

[Functional tests](../../../app/test/onboarding/first_trip_test.dart) cover all 270 ingredient combinations, rapid taps, a late list change, refusal, account changes, unavailable offers, localized layouts, reduced motion and the free exits. The [capture suite](../../../app/test/onboarding/first_trip_review_test.dart) checks target positions and sizes. The [offline checks](trip-check.cjs) visit all 23 scenes with touch and keyboard in Chromium, WebKit and Firefox, check nine viewport widths, and compare the embedded film to the MP4. Review the phone, film and compact view again when copy, type, geometry or timing changes.
