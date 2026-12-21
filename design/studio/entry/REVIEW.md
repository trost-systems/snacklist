# Market Quick Add · round eight

**Selected on 19 December 2026 — A, the item label.** Design for someone scanning several options and tapping one on their phone. The typed choice follows the same layout as the familiar products. The next [mobile study](MOBILE.md) applies A to seven results, including three variants of the same product. The two examples here preserve the earlier comparison.

## Try the two versions

Open `quick-add.html`. The two lists start with the same groceries and work independently. On a narrow display use the A and B tabs. Changing examples or pressing Reset starts both lists over. Theme, language and light or dark mode are shared.

1. **Usual.** Try adding two cartons of the usual oat milk. Check the name, quantity and Barista detail. In the other version, focus the field and press Enter. Look at what each list would send to the shopper.
2. **On list.** Change four bananas to six. Try Cancel and then Done. Try the checkbox and Undo. Choosing the typed suggestion deliberately adds a second entry.
3. **Long name.** Switch to German and try “Vollkorn-Dinkelsauerteigbrot”. Add a note after saving, then type the next item without dismissing the sheet.
4. **Blank.** Add a few items in quick succession. Try a new name, “2 oat” and “salt”. Use the arrow keys to select a suggestion, Enter to take it and Escape to close.

## The design judgement

A gives the literal reading the same product format as the household’s usual purchase. It previews how the quantity parser interpreted the input. B made the Enter shortcut explicit, but the command broke the visual pattern of the tappable rows. Keep the keyboard shortcut and use consistent product rows on every input device.

When testing A, ask shoppers to add their usual oat milk, then add a new product the list has never seen. Count unintended fragments, second attempts and whether they recognize the saved variant.

Both use [the selected button treatment](../controls/REVIEW.md). Only the primary finish action gets depth. The bottom field is flat, has a high-contrast focus ring and keeps space for a contextual clear action. Tapping the suggestion commits immediately. The implicit first choice has a quiet outline. Arrow-key selection and recently added items can use stronger fill. The New label distinguishes a successful addition. The existing row carries the duplicate hint and Edit with a pencil. The pencil belongs to the same target as the name. The checkbox remains separate.

## Where the proof ends

- The browser demo reuses the [Market list interactions](../lists/BEHAVIOR.md). Its small local vocabulary and simple digit parser support the examples. It has no production writes, permission requests for dictation or live prediction. The lists are separate so a tap on one side cannot change the comparison on the other. The sample photo picker is local.
- In Flutter Widgetbook, open Studio → Market → a palette → Quick Add. The field and top two options use Snacklist’s bundled catalogue, real on-device parser, translated labels and a fictional oat-milk purchase. The story reports the most recent selection for inspection. The complete list, follow-up controls, duplicate and undo flows are exercised in the browser study. Neither trial changes the shipped app.
- The HTML starts muted. With sound enabled it uses 03-E1 for adding, 01-G1 for checking off and 02-C for undo or restore, at the trial levels in the brand cue sheet. No new audio was made. Playback quality and physical device keyboards, screen readers and reach were outside the automated checks.
- The archive includes Flutter field captures at 358 px and enlarged type at 320 px. The high-contrast keyboard focus examples use the Pickle theme. The browser comparison uses the same theme, typefaces, corner roles and art. The embedded Inter, Bricolage Grotesque and Material Icons notices accompany the HTML.

## Reproduction

Run at repository root with the FVM SDK and the repository’s e2e Playwright install. Use a fresh capture directory for these tests so the archive contains only this round.

```sh
export PATH="$PWD/.fvm/flutter_sdk/bin:$PATH"
mkdir -p design/studio/out/quick-add-frames
frames="$PWD/design/studio/out/quick-add-frames"
node design/studio/controls/assets.cjs
(
  cd app/widgetbook
  flutter pub get --enforce-lockfile
  flutter analyze --no-pub
  flutter test --no-pub
  MARKET_OUT="$frames" flutter test --no-pub --update-goldens test/market_test.dart --name '^(item|action) '
  flutter build web --no-pub --release --no-web-resources-cdn
)
python3 -B design/studio/entry/compile_entry.py "$frames"
node design/studio/entry/check.cjs
python3 -B design/studio/lists/compile_lists.py
node design/studio/lists/check.cjs
```

With no frames argument the compiler writes the standalone HTML only. Set `MARKET_PROOF` to an output folder when running the browser check to save example screens. The test visits 448 combinations of width, theme, language, light or dark appearance and scenario. It checks both versions in each combination. The separate list check covers 240 layouts of the earlier study.
