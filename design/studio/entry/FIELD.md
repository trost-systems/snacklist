# Last drop in the shopping list

**20 December 2026** · The selected [Market kit](../review/README.md) pairs Sprig with Whole list, Colour and Last drop. This pass tests that choice where someone actually adds a grocery. The silent walkthrough uses frames from Flutter widget tests with a fixture list. Only the indicated tap and the navigation controls are interactive. It needs no account or network.

**Selected on 20 December 2026.** The retreating sheet and highlighted saved row make it clear that the item is on the list and the field is ready for another. Use the [editor walkthrough](EDITOR.md) to review what happens when someone taps an existing item.

**Illustrations updated on 21 December 2026.** [The product index](../products/README.md) is local to the preview. It loads when the first row needs artwork. The name, quantity, edit and check actions work even without the picture. Keep the written name visible at large text sizes. In a recording, include each suggestion and background row in the art check, even when the picture is hidden.

**At larger text sizes** keep the question as the accessible name. When the enlarged question would shrink to fit the field, show “Item” or „Artikel“ instead. Keep the real typed line and its cursor at the requested size. The field should stay in place as the keyboard opens, the shopper types and the text clears. Check [both list treatments](../../../app/test/list/add_bar_large_text_test.dart) through 200% on 320 and 358 px phones.

## A five-minute review

1. Open `design/studio/out/market-flutter.html`. Imagine pouring the last of the oil. Tap the field, then tap **Olive oil**. Pause before touching anything else. Is it clear whether the item has been added and where the next name goes?
2. Make it two bottles. Try the same name again. Look for an existing item, a way to leave, and a way to add a genuinely different bottle. The chevron should stay put.
3. Close the sheet, check off the oil, then undo. Open **Watch the taps in motion** for the two real-time transitions. One begins with suggestions and the other with an open, unchecked item. They play on demand. Only the holds have been extended.
4. Switch themes without advancing. Try Berry in dark mode. Does the unchecked box still read as empty against an emphasized row? Does the selected control still make sense in greyscale?
5. Open **Settings, first use, shared items and large text**. Compare how the sign shows that Mia added two bottles. Her name fits in the sign at 358 px. The 320 px German example at double text size keeps the count and an Edit icon. Screen readers get the complete announcement. The artwork also gives way to the item name and a long note can wrap.

The shorter `market-flutter-inline.html` starts with **oli** and focuses on the four moments above the keyboard. In both editions the operating system keyboard, status area and navigation bar sit outside the crop. Each recording samples a 358 × 780 logical pixel phone with a simulated keyboard inset where appropriate. Flutter draws the controls, transitions and notices.

## What changes in the app

- The [preview flags](../../../.cursor/skills/verify-snacklist/features/quick-add.md#market-preview) enable the themed list, the [personal colour picker](../../../.cursor/skills/verify-snacklist/features/theme.md#market-preview) and full-height suggestions together. The changelog entry stays gated until rollout. Existing tap-to-edit work on this branch is a separate change.
- The setting under **More → Settings → List theme** applies to this device’s lists. Pickle is the fallback. Other shoppers keep their own choice. System, Light and Dark remain independent. A failed save restores the last successful choice and shows a notice.
- The character sits on the shop sign. Items use product drawings where available. Sync information takes priority over decorative artwork. The empty list uses the Sprig wordmark.
- Choosing a suggestion commits immediately. The selected row stays visible above the compact controls. The quantity stepper stays near the field as the sheet retreats. An exact match shows the saved rows inside Suggestions with a separate add option. A tap on the name edits. A tap on its checkbox checks off the item with Undo.
- No microphone, extra add button, new audio, list migration, photo upload or launcher icon change is part of this pass. The [illustrated campaign](../campaign/film/README.md) is a separate film.

## Rebuild and verify

Use the repository’s FVM SDK and resolved Flutter dependencies. The review builder needs Node, ImageMagick with AVIF, FFmpeg with libx264 and the Playwright install in `e2e` with its three engines. From the repository root run

```sh
set -eu
export SCREENSHOT_DIR="$PWD/design/studio/out/market-frames"
export MARKET_FILM=pickle-light
mkdir -p "$SCREENSHOT_DIR"
(
  cd app
  font="/System/Library/Fonts/Apple Color Emoji.ttc"
  if [ -f "$font" ]; then export SCREENSHOT_EMOJI_FONT="$font"; fi
  ../.fvm/flutter_sdk/bin/flutter test --no-pub --reporter expanded --update-goldens \
    test/settings/market_picker_test.dart
  ../.fvm/flutter_sdk/bin/flutter test --no-pub --reporter expanded --update-goldens \
    test/list/add_ae2_list_peeks_test.dart --plain-name 'Market full-height suggestions'
)
node design/studio/entry/field.mjs "$SCREENSHOT_DIR"
node design/studio/entry/field-check.cjs
```

Keep the name filter on the second test. These cases write only to the supplied directory. The other cases in the same suite include checked-in Linux reference images. To run the full suite, leave off `--update-goldens` and unset both capture variables.

The check exercises both editions at six widths with keyboard and touch, decodes all captures, compares each restored list with its original and compares both MP4 downloads to their source files. To use the silent clips alone, take `market-flutter-add.mp4` (3.1 s) and `market-flutter-undo.mp4` (5.2 s) from `design/studio/out/`. The replays use Pickle in light mode. The inline file is independent of the clips.

For the touch regression run the iPhone project in `e2e/tests/iphone.spec.ts` against the local e2e build. It injects the preview flags only for the Market case. After stepping up the milk, tap the field once. The result must show suggestions for eggs. A DOM input with the right text can still leave Flutter showing the old controls.

Before release, try the interaction with a live keyboard, assistive technology and a second shopper on physical phones. Check whether people continue typing without hunting for a save button. Verify focus, duplicate handling, error recovery and Undo during live sync.
