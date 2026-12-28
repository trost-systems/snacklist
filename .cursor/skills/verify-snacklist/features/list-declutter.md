# List picker and header

Tap the shopping list title to see your lists. Each row has a separate management action. The list you are looking at and the default for voice input can differ.

## Sub-features

- `ld-switcher` The header shows the selected list. Stores and connection status have separate controls.
- `ld-sheet` A private list says „Nur du“ / “Only you”. Shared lists show a head count. Equal names need distinguishing details.
- `ld-voice` „Standard für Spracheingaben“ / “Voice default” marks the destination for unnamed voice requests.
- `ld-members` The management page shows members and actions allowed for the current shopper.
- `ld-invite` Owners and admins can invite from the members section. An incoming [invitation](household-invites.md#market-sharing-preview) should show a cue without the sender’s name on the closed picker.
- `ld-back` Back moves up one level. Close dismisses the picker.
- `ld-reorder` Hold and drag a list. Check the selected list and voice default stay unchanged.

## How to get to it (user POV)

- „Liste“ / “List” → list title → „Listen“ / “Lists”. Select a row to open it.
- Use „{name} verwalten“ / “Manage {name}” beside a row for members, sharing and list settings.
- Use „Neue Liste“ / “New list” or „Mit Code beitreten“ / “Join with a code” below the rows.

## Driving it with Playwright

Preconditions: fresh German `demo-familie`, healthy default build.

- Run `helpers/drive.sh lists-and-claims`. Inspect the picker and management captures. The button „Familie Brandt“ opens „Listen“. The row names three people and the voice default. „Familie Brandt verwalten“ opens the members and „Einladen“ action.
- With a second list, use Tab and Enter to open its management action. Close and confirm the original list remains selected. Then select the other row, reopen the picker and compare the voice default.
- Check matching titles at 320 px with double-size text. Verify the extra detail, Back and Close stay reachable.

## Gotchas

- The older `list-declutter.mjs` and `voice-default.mjs` create household fixtures using retired navigation. Use the picker steps above.
- A drag without the initial hold scrolls the picker.

**Last verified.** 28 December 2026 at `6268578e`, German web picker and member management with one shared list. Reordering and duplicate titles require additional fixtures.
