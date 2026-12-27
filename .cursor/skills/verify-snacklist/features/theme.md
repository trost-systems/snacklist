# Theme (System, light, dark)

**Market dark controls.** Check raised buttons in dark mode across palettes: the rim and hard shadow use a tinted edge, including blue selected controls. Flutter controls verified on 27 December 2026 at local commit `976fcaa031e1` (app library tree `2b9f16dc65c3`).

**Phone edges.** On an iPhone or Android phone, open the list, More and setup. Check the clock and battery in each palette. Switch the device between light and dark while the app stays on a fixed theme. The phone controls its icons. The page puts dark paper behind white icons. Android keeps paper behind the clock in light mode too because it can tint a bright header. The title and controls keep their position. Repeat at 200% and in landscape. Verify on a physical phone during the pilot. Verified on 27 December 2026 at local commit `976fcaa031e1` (app library tree `2b9f16dc65c3`).

Under Mehr → Einstellungen the user picks how the app looks: like the device, light or dark. The pick applies at once to every screen, is stored on the device only (not in the account) and also holds after sign-out and sign-in. The default is "like the device", which follows the browser's or phone's light/dark setting live.

## Market preview

**Keyboard focus.** Focus the selected List theme tile in Settings. A second outline appears outside the selection with a gap between them. The tile stays put and the colour choice stays the same. Check all four palettes in light and dark. Last verified on 21 December 2026 at local commit `503c4bc6` in Flutter pixel tests.

**Personal pages.** With [Market](quick-add.md#market-preview) on, open More → Account, Usage data and Notifications & Reminders. Keep the chosen palette and brightness while editing a name, reviewing deletion, declining usage data or choosing a reminder. Try German at 320 px with enlarged text and check the wide layout with the menu beside the page. Last verified on 21 December 2026 at local commit `fc0e2722` in Flutter widget tests with simulated screen sizes.

**Market sharing.** On Pickle, Berry, Lemon and Tomato in light and dark modes, check the picker, list membership, [direct invitation](household-invites.md#market-sharing-preview), code, confirmation, copy notice and acceptance. The picker overlay and a row being dragged keep the shopper’s palette. Joining leaves the recipient’s own theme in place. In Widgetbook open Studio → Market → a palette → Listen teilen in both languages. Confirm and reset without an account. Last verified 20 December 2026 at local commit `d610cb55` in Flutter and Widgetbook tests.

**Market navigation.** The active list colour carries into the tab bar and wide navigation rail. List and More keep their positions and keyboard actions. On phone web, the compact [Open in app control](household-invites.md) uses the same palette. More, Settings, Language and Integrations & Access share the palette. At 320 px with double-size German text, switch the preview off. The title must leave space for the full Edit label immediately. Last verified on 20 December 2026 at local commit `b0a1a1ce` with Flutter tests for both brightnesses and two emulated phone browsers.

**Settings in the Market preview.** In More open Settings and choose Berry. Check the header, selected card, menu and tabs. Switch to Dark, then Light with reduced motion. The ink and paper must change together. Appearance, theme and language apply only on this device. Try a narrow screen, larger text, hardware keys and a tablet. The appearance control switches to full-width rows when it cannot fit. Last verified in Flutter tests on 21 December 2026 at local commit `06ce69e8`.

**Last verified 20 December 2026 on local commit `59e8a88f` in Flutter tests.** Use the [same preview flags as Quick Add](quick-add.md#market-preview). The default screen below stays available without them.

- More → Settings → List theme (Mehr → Einstellungen → Listenfarbe). Pickle is the fallback. Select Berry, Lemon or Tomato. The dot and outline move immediately. Verify the same choice on returning to the list and after restarting. Change light/dark mode independently.
- Sharing content never changes a partner’s preference. A device keeps its own choice across account changes. A failed save restores the last successful selection with a notice. Check fast choices in sequence, keyboard arrows, 320 px at 200% in German, and a wide screen.
- The widget tests in `app/test/settings/market_picker_test.dart` exercise setup, failure, immediate response, sizing and keyboard choice. The cache roundtrip lives in `app/test/core/device_cache_test.dart`.

## Sub-features

- `theme-system` „System“ / "System" (default): follows the device's light/dark setting, also when it changes while the app is open.
- `theme-light` „Hell“ / "Light": always light.
- `theme-dark` „Dunkel“ / "Dark": always dark.
- `theme-persist` the pick survives reload and sign-out; it is per device, not per account.
- `theme-large-text` when „System“, „Hell“ and „Dunkel“ do not fit side by side at the chosen text size, they show as three stacked radio rows instead of shrinking (job 472b, #745; seen live 2026-11-28 on 15145842 at 200 % browser text, vmaint-20261128).
- `theme-rd1` the look without hexagons (flag `redesign-rd1`, job 368; full since 2026-11-22 for beta and launch, N-355, so this is what users get): every hexagon is a soft rounded rectangle (check boxes 6 px corners, chips 8, buttons, fields and tabs 12, cards, groups and the tab bar 20, sheets and dialogs 24; radios round), and only buttons keep their hard drop edge. Light and dark alike; layout and words unchanged. The look is chosen at start: a build that forces the flag (this skill's plain launch does, as it forces every full flag) starts soft; from PostHog, the flag's value shows from the next start, so a real new install shows today's hexagons on its very first start and the soft look from the second. `VH_FLAGS_OFF=redesign-rd1` builds the hexagon look.
- `theme-focus` the focus highlight outside the Market preview (FH1, job 487, both looks and themes): the focused control's contour turns cobalt and a 3 px ring grows inward from it, nothing past the control, so no gap changes. Navy instead of cobalt on a honey face (picked chip, „Weiter“, the selected tab or segment, the picked Premium plan). Buttons, text and icon buttons, fields, chips, the store and category options, the list's rows, the add sheet's rows, Läden's rows, check boxes, switches, radios, segments, tabs and the cards (chain suggestions, Premium plans, feedback notes, Verlauf) show it (most had a 10–12 % grey fill). A text field shows it after a tap too; the rest only for keyboard focus. Since job 488 the Material list rows (Mehr, Einstellungen, the household pages and the switcher, the switch, check box and radio rows, dialogs' lists, „Zuletzt verwendet“'s header) show it too: a cobalt band inside the row (in a rounded group card it follows the card's corners), only while the row itself has focus. The list's add field shows only its caret (Peter's call). Tab no longer stops on the add bar around the field, which drew nothing; after the add sheet's last row it goes to the field. A Tab onto a control above the view (the add sheet's first row once it scrolled away, the first control after a wrap) scrolls it into view.

## How to get to it (user POV)

- „Mehr“ / "More" → „Einstellungen“ / "Settings" → section „Darstellung“ / "Appearance" with one segmented control of three rounded segments: „System“ / "System", „Hell“ / "Light", „Dunkel“ / "Dark". One tap selects; a honey rounded marker marks the pick (hexagons on a `VH_FLAGS_OFF=redesign-rd1` build).
- Deep link `/more/settings`. (The old `/settings` link goes to Integrationen & Zugänge, `/more/access`, or with `?section=account` to Konto, `/more/account`; never here.)

## Driving it with Playwright

Preconditions:

- Seeded household, signed in, on the list. Browser colour scheme is light by default; `page.emulateMedia({colorScheme:'dark'})` simulates a dark device.

- **Open settings.** `openMore(page, 'Einstellungen')`. Observable: URL `/more/settings`, `getByRole('heading',{name:'Einstellungen'})` visible, `getByRole('radio',{name:'System', exact:true})` is checked.
- **Pick a theme.** Click `getByRole('radio',{name:'Dunkel', exact:true})`. Observable: that radio `toBeChecked()`; the page background turns near black at once. Proof is pixels, not DOM: read the screenshot pixel at x=2, mid-height (luminance below 0.05 dark, above 0.7 light); `luminanceAt`/`expectTheme` in `e2e/tests/theme.spec.ts`.
- **Persist.** `page.reload()`, go to the list: still dark. Back („Zurück“) to More, then `openMore(page, 'Abmelden')` (it wheels the lazy list to the row): the start screen it lands on is dark too.
- **Device follows.** Pick „System“, then `page.emulateMedia({colorScheme:'dark'})` and back to `light`: the background changes live.
- **Hell beats a dark device.** Emulate dark, pick „Hell“: stays light.
- Spec: `scripts/verify.sh --only e2e -- tests/theme.spec.ts`.
- **RD1 look (`theme-rd1`).** A plain launch (the users' build), then `cd .cursor/skills/verify-snacklist && node journeys/theme-rd1.mjs <evidence dir> [--lang en] [--dark]`: the list, a tick's question (taken back; only with `trip-mode`, off for users), the switcher sheet, the add sheet, Mehr, Einstellungen, Läden and the list at 200 % text, as PNGs. The proof is pixels: no hexagon, no shadow under cards, groups, the add field or the tab bar; buttons sit on their edge. The same journey on a `VH_FLAGS_OFF=redesign-rd1` build shows the old hexagons.
- **Focus highlight (`theme-focus`).** A plain launch, then `cd .cursor/skills/verify-snacklist && node journeys/theme-focus.mjs <evidence dir> [--lang en] [--dark] [--stops N]`: the guided start's stores step (with „Eigenen Laden hinzufügen“ open, so its field has focus), the list, the add sheet with „Joghu“ typed, Läden (two stores added through the API), Mehr and Einstellungen, Tab by Tab, as PNGs. Each Tab's changed pixels are split into areas and matched to the control under them. It fails when an area reaches more than 1 px past its control (FH1: at most 0.4 px; main before job 487: 5 to 5.4 px), or when a stop brings no focus colour (cobalt or navy) in a band at least 1.5 px wide (a grey fill). A stop where only the add field's caret blinks is logged; one where focus goes to a control not on screen fails (job 488; before, the add bar after the add sheet's last row). A step that scrolled the list is shown, not measured.

## Gotchas

- Each segment is a radio button of one group (`getByRole('radio', { name: 'System' | 'Hell' | 'Dunkel', exact: true })`); arrow keys and Space/Enter work too. Until job 57 (2026-11-01) the option „System“ was a radio row „Wie Gerät“; old recipes that click „Wie Gerät“ in the theme section are wrong (the language list still says „Wie Gerät“).
- Stored per device (browser storage): a fresh browser context starts on „System“.
- Colour is only visible in pixels or screenshots; semantics give no theme information.
- The wide layout shows Einstellungen beside the More list; the same segments.
- Since job 154b (PR #320) the segments and the „Sprache“ row each sit in a card (the same group card as Mehr's rows), under the overlines DARSTELLUNG and SPRACHE; roles and names are unchanged.
- The section header „Darstellung“ is drawn in capitals („DARSTELLUNG“); its accessible name keeps normal case, so find it by role and name, not by visible text.
- With the flag `learned-order` (full for everyone since 2026-11-29, Peter E4-A; job 352) Einstellungen has a section „Einkäufe“ / "Shopping trips" with the switch „Einkäufe aus meinen Häkchen erkennen“ / "Detect trips from my ticks" (learned-order `lo-settings`); `getByRole('switch', { name: /^Einkäufe aus meinen Häkchen erkennen/ })`.
- Under `redesign-rd1` (users' build) the three segments and their honey marker are rounded rectangles, not hexagons; roles and names are unchanged. The goldens of every screen in that look are `app/test/design/goldens/rd1/`.
- Einstellungen in order (more-help has the same line): on the web DARSTELLUNG and SPRACHE; on iPhone and Android then FEEDBACK. Between SPRACHE and FEEDBACK, shown to users since 2026-11-29 (`learned-order`, full, Peter E4-A): „Einkäufe“. The push switches are not here since job 463: they have their own More row „Benachrichtigungen & Erinnerungen“ (household-add-alert, shopping-day-reminder, shopping-reminders).
- On iPhone and Android Einstellungen has a third section FEEDBACK with the switch „Schütteln für Feedback“ / "Shake to send feedback" (feedback `fb-shake`); the web build does not show it.
