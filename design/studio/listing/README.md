# Snacklist · Four store screenshots

Unzip the folder and open **index.html** offline. Switch between **EN** and **DE**. Choose **112 px** for a small shelf view or open any picture to inspect its original PNG. The **proofs** folder shows each row at 112 and 358 px per picture. **captions.md** pairs the words and alt text with the exact filenames.

**Private draft.** These screenshots show the Market Flutter preview with fictional shoppers. Before publishing, verify every visible feature, interaction and label against the shipping app and the current store guidance. `scripts/store-screenshots.sh --market` draws the same four covers as held store files, with its own words in `captions.yaml` ([Store screenshots](../../../docs/STORE_SCREENSHOTS.md#market-preview)).

## A shopping list starts at home

1. **At the sink.** A nearly empty tube prompts the shopper to add toothpaste straight away. The list shows the mint variety and an open box. There’s still a tube to buy.
2. **The usual one.** A look back at the choice. Typing “tooth” or “zahn” brings up the previous purchase, including the shop and variety.
3. **Two stops.** The shopper can give each item a store. The toothpaste and bread now sit under separate store headings on one list.
4. **Who brings what?** A separate grocery example shows Lea’s share of the bananas. A commitment to bring something is distinct from ticking off a purchase.

For a first read, try the small view without explaining the story. Ask what happened at the sink, what is still missing at home and who plans to bring the bananas.

## Phone formats

The exports use the existing phone sizes in `marketing/store-screenshots/sets.mjs`. The app area is a continuous crop of one Flutter test frame per picture. The illustration and words occupy their own space above the app. Each PNG uses opaque 24-bit RGB. There are four pictures per store and language.

- **App Store** uses 1320 × 2868 portrait, listed by [App Store Connect](https://developer.apple.com/help/app-store-connect/reference/app-information/screenshot-specifications/). [App Review Guidelines 2.3.3](https://developer.apple.com/app-store/review/guidelines/#accurate-metadata) call for showing the experience in use and allow explanatory overlays.
- **Google Play** uses 1080 × 1920 portrait. [Play Console guidance](https://support.google.com/googleplay/android-developer/answer/9866151?hl=en) calls for four app screenshots at this size or larger for portrait recommendation formats. This study keeps added lettering below 20% including the compact lockup. Each image has localized alt text of at most 140 characters.

Guidance checked 21 December 2026. This is a phone study. Tablet imagery, other required metadata and store submission are outside this review.

## Rebuild from the repository

Use Node 22 or later, the locked installs in `e2e` and `marketing/store-screenshots`, the three Playwright browsers, ImageMagick 7, zip and unzip. The two capture suites use the pinned Flutter SDK and resolved app packages. They run sequentially with local fixtures and simulated keyboard insets. They need no account, live server or store credentials.

From the repository root, capture the same scenes into a fresh folder.

```sh
set -eu
frames="$(mktemp -d)"
mkdir -p "$frames/squeeze" "$frames/editor"
(
  cd app
  SCREENSHOT_DIR="$frames/squeeze" MARKET_FILM=squeeze \
    ../.fvm/flutter_sdk/bin/flutter test --no-pub -j 1 --update-goldens \
    --reporter expanded test/list/market_history_test.dart
  SCREENSHOT_DIR="$frames/editor" MARKET_FILM=pickle-light \
    ../.fvm/flutter_sdk/bin/flutter test --no-pub -j 1 --update-goldens \
    --reporter expanded test/list/market_editor_test.dart
)
node design/studio/listing/build.mjs "$frames/squeeze" "$frames/editor"
node design/studio/listing/check.mjs --export
```

With two existing capture directories, run just the two Node commands. To reuse an extracted review ZIP, pass its `evidence` folder for both arguments. To adjust the two-line headlines and supporting copy, edit `design/studio/listing/copy.json` in the checkout. After a successful build, omit both input paths to reuse its verified originals.

The builder stages a fresh set, checks the store sizes and wording, and fails on stale product art, missing receipts or text collisions. The checker compares every displayed app pixel with a crop and proportional resize of the original. It also exercises the offline page in Chromium, WebKit and Firefox with keyboard, touch and narrow layouts. The output lives under `design/studio/out/listing/`. The export also writes and verifies `design/studio/out/Snacklist-Listing.zip`.

**manifest.json** records each PNG digest, exact source and destination rectangles in pixels, lettering bounds and each original capture receipt. Rectangles use left, top, width and height in that order. The unedited Flutter PNGs are in **evidence**. The original matching JSON files live under `.products` locally and **receipts** in the ZIP so the proofs remain visible after extraction. The receipt binds a frame to the product artwork used by the app. It does not establish a public rollout or a live sync result.
