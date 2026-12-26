# Home Screen widgets

Snacklist has a Home Screen widget on iPhone and Android. The public announcement covers the count, changes after using the app and tapping to open it. This does not require Premium. See the tested claims in the `home-widgets` release record.

**Market pilot.** Change the personal colour without touching a grocery. The Home Screen widget should change too. Check both system appearances, small and medium sizes, large text, sign-out and a switch back out of the pilot. With little space the count and available actions come first. The list and Add links still open the app. No grocery can be checked off from the widget. Last verified locally on 26 December 2026 against `82fbe761` with the pilot changes (app tree `561694f23cda`). Local proof covers both parsers, app updates and a separate iOS layout review. Verify both native launchers before promising placement details.

## Sub-features

- `widget-small` small (iPhone systemSmall, Android 2x2): the count („3 offen“ / "3 open"), up to three items without store pills, „+N weitere“ / "+N more" when more are open.
- `widget-medium` medium (iPhone systemMedium, Android 4 columns): the count, up to five items, a store pill on the first item of each store, the Add button, „+N weitere“ / "+N more".
- `widget-empty` „Alles erledigt“ / "All done" when nothing is open; the medium size keeps the Add button.
- `widget-prompts` Sign in, open Snacklist or set up a list. A signed-out snapshot contains no shopping data. Older builds can use household terminology.
- `widget-open` tap: the list. `widget-add` Add: the list with the add sheet open and the keyboard up.

## How to get to it (user POV)

- iPhone: hold an empty spot on the Home Screen → „Bearbeiten“ → „Widget hinzufügen“ → Snacklist → small or medium → „Widget hinzufügen“.
- Android: hold an empty spot → „Widgets“ → Snacklist → drag it to the Home Screen; make it four columns wide for the medium layout.
- Guides (public since the `home-widgets` hold ended, 2026-12-03): „Snacklist auf dem Home-Bildschirm: das Widget“ (`/de/anleitungen/widget`), "Snacklist on your Home Screen: the widget" (`/en/guides/widget`).

## Driving it with Playwright

Preconditions:

- Not on the web: the web build has no widgets and ignores the widget links. Nothing here is drivable with Playwright.

- **App side.** `cd app && flutter test test/home_widget` (what the widget gets, when, and what a tap opens; 22 tests pass on 2026-11-09). **Android parser.** The CI job `android` (`scripts/gates/android.sh`) runs `WidgetPayloadTest` (6 JVM tests) and logs `android unit tests: name="com.snacklist.app.widget.WidgetPayloadTest" tests="6" …`. Details: `.cursor/skills/verify-family-groceries/features/home-widgets.md`.
- **Guides.** Verify both localized widget guides are public. The pilot appearance remains a separate release decision.

## Gotchas

- Android, verified on 2026-12-03 on a Pixel 8a (Android 14) and a Pixel 6a (Android 12L) in Firebase Test Lab, code version 7ac1c604, with a synthetic account without Premium: the widget (2x2) can be added, shows the open count, follows an add and a tick in the app (8 → 9 → 8), and a tap opens the app. Test Lab matrices 5508546808914360582 (Pixel 8a) and 5979382979540906984 (Pixel 6a), project family-groceries-ci. Not covered: the 4-column size, the Add button, airplane mode, signing out, English, dark mode, iPhone (docs/NEEDS_PETER.md, job 63). The announcement hold ended on 3 December 2026. Peter also confirmed the iPhone widget on TestFlight build 1541.
- The widget follows the phone's light or dark mode, not the app's theme setting.
- The widget follows the list shown most recently on this device. It cannot combine lists or follow a different default in the background.
- The app writes the widget's copy (the count and the first six open items with quantity and store) on the phone whether or not a widget is placed; the privacy policy says so since the 2026-11-14 text.
- A partner's adds appear in the widget after Snacklist was open on this phone again; there is no background refresh.
- No ticking from the widget.
