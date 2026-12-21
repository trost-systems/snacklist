# Three decisions on a phone

Open `design/studio/out/market-everyday.html` locally. Try each problem before revealing the comparison. Change language or theme at any point. The pictures come from the Flutter app. The buttons outside the pictures navigate the review. On phones the review shows the relevant part of each screen. Use **Full screen**, then **Zoom in** for context and fine detail.

1. Ask when a reminder will arrive. Does the difference between **shopping day** and **reminder** come through? The first setup is the evening **before** the shop. The comparison switches to **On the day**, then saves that second choice.
2. Ask what the bananas will cost. Is the difference between the preview and the current list total clear? Compare saving a price by weight with the original four pieces. Changing the price must leave the item unchecked.
3. Ask when a friend can see a name. Can a shopper tell the difference between a name on an invitation and the option to omit it from notifications?

The notes keep the first answer and the latest ease rating for each problem. **Save notes** writes a local text file. Nothing is submitted. The in-memory notes clear on reload. Use fictitious data. Screen captures include a test email and use the same test time as the app fixtures.

## Support and privacy

Open `design/studio/out/market-support.html` locally. Try each problem with the app text at 200%, then compare 150% and 100%. The German screens use light Pickle and the English screens use dark Berry. Switching language also changes the theme. In the review use **Full screen** to inspect the whole capture, including anything above the current scroll position that is still in view.

1. Where would you send an idea? Compare writing to Support with reporting content. Check whether a failed attempt makes it clear how to send the same message again.
2. Will the screenshot go with the note? Check the switch and its explanation. Reviewing the image must leave the switch as you found it.
3. Which product can you still read? Find the covered area in the editor and in the picture that will go with a report. Check the report number on the receipt.

Both reviews run offline. Answers stay in each page until reload or export. Use the private exercises for design review only. The report receipt and submitted screenshot come from test fixtures.

## Rebuild

Use the repository’s pinned Flutter SDK, installed app dependencies, Node, ImageMagick with AVIF and the Playwright engines installed for `e2e/`. From the repository root, capture just these scenarios in fresh directories. The test files use `SCREENSHOT_DIR` for the private proof, separate from the app’s tracked reference screenshots.

```sh
proof="$(mktemp -d)"
mkdir -p "$proof/personal" "$proof/prices"
(
  cd app
  SCREENSHOT_DIR="$proof/personal" fvm flutter test --no-pub --update-goldens test/more/market_personal_test.dart
  SCREENSHOT_DIR="$proof/prices" fvm flutter test --no-pub --update-goldens test/list/market_prices_test.dart
)
node design/studio/everyday/build.mjs "$proof/personal" "$proof/prices"
MARKET_PROOF="$proof/pages" node design/studio/everyday/check.cjs
```

The builder checks the receipts and geometry of 36 captures. The browser check exercises both languages, both colour modes, nine viewport widths, zoom, large text, keyboard navigation, saved notes and reload with network access disabled. Review [the app checks](../READINESS.md) as well. Fitted crops and browser tests cannot establish real notification delivery, platform clipboard permissions, text-entry ergonomics or screen-reader behaviour on a device.

For the support review use another fresh directory and the same tools.

```sh
proof="$(mktemp -d)"
mkdir -p "$proof/support"
(
  cd app
  TZ=UTC SCREENSHOT_DIR="$proof/support" fvm flutter test --no-pub --update-goldens \
    test/feedback/market_feedback_test.dart test/report/market_report_test.dart
)
node design/studio/everyday/build.mjs --support "$proof/support"
MARKET_PROOF="$proof/pages" node design/studio/everyday/check.cjs --support
```

The second builder checks 54 Flutter captures. The [feedback](../../../app/test/feedback/market_feedback_test.dart) and [report](../../../app/test/report/market_report_test.dart) tests check what reaches the test repository, including covered pixels. The browser check tests the review controls and the nine-step sequence at each size. A reviewer can return to a question without losing their first answer.

## Change a scene

Keep the story and its state together in `copy.json` or `support.json`, in the same order as the frames in `build.mjs` or `support.mjs`. Update the bounds in `review.js` only after rechecking the full capture. Include every word needed to answer the question. Keep the question, controls and app screenshot separate. For a new product follow [the art checks](../products/README.md) before capturing it.
