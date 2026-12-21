# Snacklist Widgetbook

[Open the private catalogue](../../docs/DESIGN.md#widgetbook) and go to
**Studio → Market → Interaktive Bausteine**. Choose `de` or `en` on each
story and use the toolbar to change the theme, text size or motion setting.
**Beispiel zurücksetzen** or **Reset example** restores the starting state,
including unsaved edits. All changes stay in memory.

| Story | Try it |
| --- | --- |
| Konto · Bestätigung und Fehler | Enter `LÖSCHEN`, `LOESCHEN` or `DELETE`. The app’s confirmation guard enables the action. The first attempt simulates an offline error and keeps the word. Clear it to lock the action again. A retry or Cancel closes the example. No account is connected. |
| Mitteilungen · Datenschutz und Wochentag | Flip the privacy and notification switches. Retry the failed reminder section and open the shopping day row. Save a day, reopen it and cancel a change. The switches keep their values. No notification is sent or scheduled. |
| Zusagen · Menge und Preis | Lea has claimed two bananas. Open the item name to claim another, or its price to edit quantity and unit price. Check the updated line total. Tick the item and undo the tick. |

[Story registration](lib/src/market/stories.dart) uses one palette per
example. The six stories add twelve light and dark snapshots. The
[control examples](lib/src/market/control_study.dart) use the app’s dialog,
preference rows and form sheet. The [item example](lib/src/market/item_form.dart)
shares the catalogue’s existing editor and uses the app’s price panel.

## Check the interactions

Check ordinary text and scaling up to and including **200%**, in English and German. Try 150% on the way up to catch an early line break. Confirm focus, keyboard clearance, choices and recovery at the compact phone width. Larger sizes are useful exploratory checks.

From `app/widgetbook` with dependencies already installed, run

```sh
fvm flutter analyze --no-pub --fatal-infos
fvm flutter test --no-pub -j 2
```

The full run writes initial states under `build/.widgetbook/Interaktive Bausteine/`.
The [interaction tests](test/market_controls_test.dart) capture eight states
in each language at 358 px with default text and at 320 px with double text
and reduced motion. To save all 32 images, run

```sh
proofs="$(mktemp -d)"
MARKET_CONTROL_OUT="$proofs" fvm flutter test --no-pub -j 2 test/market_controls_test.dart
printf '%s\n' "$proofs"
```
