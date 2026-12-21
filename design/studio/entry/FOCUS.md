# Market Quick Add · full-height suggestions

- Place the working list at phone width, with a short-screen option for less space above the keyboard.
- Keep the field still and make suggestions the focus until a product is chosen.
- Tap a variety, change its quantity and start entering another item.
- Show the new row and its controls immediately after adding. Keep exact matches inside the full-height sheet under its illustrated header.
- Omit More, extra confirmation and decorative platform chrome. Use a local list throughout.

## What to try

Open `quick-add-focus.html` to see **Oat milk** with three unsweetened cartons already on the list. Tap the chevron to return to the list. **Play demo** builds the example from scratch, then closes the sheet. Touch the list or type at any time to take over. **On list** finds the last addition or an existing sample item.

1. Choose **2 oat** or reset the study. Tap **Unsweetened**. The quantity, store and details controls replace the suggestions. Check that the selected variety is in the list and the field is ready for another item.
2. Tap **+** and type “oat milk”. Pause on “oat mil” before entering the final letter. Three cartons appear under **Already on your list**. Delete the last letter to hide that section. The chevron and input should stay put throughout.
3. Tap the highlighted name to edit, or choose **Barista** as a second variety. Search again to reach both matching rows. Use **Short phone** to see how much room is left to scroll.
4. Try “6 bananas” against the existing four. The name opens the editor. The checkbox checks off the existing entry with Undo. Tapping the typed option labelled **Add separately** or pressing Enter with it selected deliberately creates a second entry, as in the earlier study.

## Working pattern

Suggestions fill the space above the keyboard even for one result. The input stays in place. Choosing a suggestion reveals the updated list in a 260 ms slide. Only the current item has the active fill and the control strip names the product and variety. Previous additions keep a quiet New label until the entry session ends. The next keystroke expands the sheet again.

The illustrated header and its 48 px close target stay fixed while the results scroll. An exact name match puts the saved rows first, inside Suggestions. The example ignores case, surrounding whitespace and the parsed quantity. Matching varieties scroll with the other choices. Tapping the name edits the saved row. Its checkbox checks it off, with Undo alongside the input to keep the chevron still. The typed option below the saved rows offers **Add separately**. Watch whether shoppers can distinguish that action from editing.

## Flutter preview

The app now has a working version behind `market-quick-add`. Use the [preview recipe](../../../.cursor/skills/verify-snacklist/features/quick-add.md#market-preview) with the normal full flags. The sheet shares its item labels, color roles and illustrations with Flutter Widgetbook. The [current Flutter walkthrough](FIELD.md) shows the whole list in four personal themes, starting with Pickle. The preview uses the existing catalogue, list, check-off, edit and compact correction controls. Saved variants follow the app’s canonical name matching. When the keyboard leaves little room, results and Undo can scroll together.

The active rollout and audio behavior are unchanged. The two-row study in Widgetbook and the earlier HTML comparisons are retained for reference.

### Recreate the Flutter review

From the repository root, capture just the Market cases. The tests use a fixture list and reserve space for the keyboard. The review crops out that empty space. The emoji font is optional on systems without Apple Color Emoji.

```sh
frames="$(mktemp -d)"
(
  cd app
  font="/System/Library/Fonts/Apple Color Emoji.ttc"
  if [ -f "$font" ]; then export SCREENSHOT_EMOJI_FONT="$font"; fi
  SCREENSHOT_DIR="$frames" ../.fvm/flutter_sdk/bin/flutter test --no-pub --update-goldens \
    test/list/add_ae2_list_peeks_test.dart --plain-name 'Market full-height suggestions'
)
python3 -B design/studio/entry/native-proof.py "$frames"
magick montage "$frames"/market-motion-*.png -tile 3x2 -geometry '280x600+2+2' \
  -background '#cccccc' design/studio/out/quick-add-flutter-motion.png
```

Open `design/studio/out/quick-add-flutter.html` to compare suggestions, compact controls, an existing entry and large type. The contact sheet samples the transition every 50 ms.

## Browser study boundaries

This is an offline browser prototype with fictional history and a small bilingual vocabulary. It reuses the Market list interactions, input, illustrations, palettes and [selected row style](REVIEW.md). The [earlier mobile trial](MOBILE.md) keeps the More comparison. The HTML is independent of the Flutter preview and never changes a live list. A short screen simulates the available area over a keyboard. Testing on a phone with an actual keyboard and assistive technology remains separate.

The recording is silent. The interactive version starts muted. Opting in uses the existing 03-E1 add, 01-G1 check and 02-C restore cues. No app sound policy is implied.

## Reproduce

From the repository root with the e2e Playwright install and FFmpeg, use an empty frame directory.

```sh
frames="$PWD/design/studio/out/focus-frames"
mkdir -p "$frames"
python3 -B design/studio/entry/compile_entry.py --focus
MARKET_PROOF="$frames" node design/studio/entry/focus-check.cjs
node design/studio/entry/film-focus.cjs
node design/studio/entry/film-focus.cjs --video
python3 -B design/studio/entry/compile_entry.py --focus "$frames"
```

The last command packages the self-contained HTML, browser frames, notes and font notices. The film uses the same actions, timings and UI as Play demo. Its contact sheets and 12-second recordings are written separately to `design/studio/out`.
