# Home Screen widgets (held)

On iPhone and Android, Snacklist has a Home Screen widget: how many items are open, the next items with their quantity and (medium size) the store's full name in a hex pill, and in the medium size a „Hinzufügen“ / "Add" button. A tap opens the list; Add opens it with the add sheet. The widget shows what the app last saw and works offline from that; it never ticks items off. Its announcement is held (`home-widgets` hold in releases/flags.json) until Peter's device test on iPhone and Android.

## Sub-features

- `widget-small` small (iPhone systemSmall, Android 2x2): the count („3 offen“ / "3 open"), up to three items without store pills, „+N weitere“ / "+N more" when more are open.
- `widget-medium` medium (iPhone systemMedium, Android 4 columns): the count, up to five items, a store pill on the first item of each store, the Add button, „+N weitere“ / "+N more".
- `widget-empty` „Alles erledigt“ / "All done" when nothing is open; the medium size keeps the Add button.
- `widget-prompts` „Melde dich in Snacklist an“ / "Sign in to Snacklist"; „Richte deinen Haushalt in Snacklist ein“ / "Set up your household in Snacklist"; „Öffne Snacklist, um deine Liste zu sehen“ / "Open Snacklist to see your list" before the app ever ran.
- `widget-open` tap: the list. `widget-add` Add: the list with the add sheet open and the keyboard up.

## How to get to it (user POV)

- iPhone: hold an empty spot on the Home Screen → „Bearbeiten“ → „Widget hinzufügen“ → Snacklist → small or medium → „Widget hinzufügen“.
- Android: hold an empty spot → „Widgets“ → Snacklist → drag it to the Home Screen; make it four columns wide for the medium layout.
- Guides (public since the `home-widgets` hold ended, 2026-12-03): „Snacklist auf dem Home-Bildschirm: das Widget“ (`/de/anleitungen/widget`), "Snacklist on your Home Screen: the widget" (`/en/guides/widget`).

## Driving it with Playwright

Preconditions:

- Not on the web: the web build has no widgets and ignores the widget links. Nothing here is drivable with Playwright.

- **App side.** `cd app && flutter test test/home_widget` (what the widget gets, when, and what a tap opens; 22 tests pass on 2026-11-09). **Android parser.** The CI job `android` (`scripts/gates/android.sh`) runs `WidgetPayloadTest` (6 JVM tests) and logs `android unit tests: name="com.snacklist.app.widget.WidgetPayloadTest" tests="6" …`. Details: `.cursor/skills/verify-family-groceries/features/home-widgets.md`.
- **Guides.** On a local or preview site build both guides show with the draft banner; production leaves them out.

## Gotchas

- Android, verified on 2026-12-03 on a Pixel 8a (Android 14) and a Pixel 6a (Android 12L) in Firebase Test Lab, code version 7ac1c604, with a synthetic account without Premium: the widget (2x2) can be added, shows the open count, follows an add and a tick in the app (8 → 9 → 8), and a tap opens the app. Test Lab matrices 5508546808914360582 (Pixel 8a) and 5979382979540906984 (Pixel 6a), project family-groceries-ci. Not covered: the 4-column size, the Add button, airplane mode, signing out, English, dark mode, iPhone (docs/NEEDS_PETER.md, job 63). The widget stays held; describe it as coming, never as released.
- The widget follows the phone's light or dark mode, not the app's theme setting.
- The widget shows the household the app shows and only the list shown last (its tab, or the switcher's pick with `list-declutter` on), not the default household and not every list.
- The app writes the widget's copy (the count and the first six open items with quantity and store) on the phone whether or not a widget is placed; the privacy policy says so since the 2026-11-14 text.
- A partner's adds appear in the widget after Snacklist was open on this phone again; there is no background refresh.
- No ticking from the widget.
