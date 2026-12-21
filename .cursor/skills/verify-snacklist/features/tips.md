# Tips on the list (hints) and „Erste Schritte“

**Market preview.** Open Tips and return to First steps on the list. Check the invitation and store-order hints at 200% text. A long label can move the action below its description. Check it can still be reached and dismissed. Last verified in Flutter tests on 21 December 2026 at local commit `653fd981`.

**More → Tips in the private Market preview.** Choose a list colour and open „Mehr → Tipps“ / “More → Tips”. Check the page heading uses that colour. On a wide screen the More menu stays beside the tips. Last verified on 21 December 2026 at local commit `fc0e2722` by inspecting the page in the app code. The Tips page was not separately driven.

**Internal Market preview.** First steps belongs below the [first grocery](onboarding.md#market-first-list-preview). Close compact details and verify the row stays in place. Check the last box and watch First steps fade before the gap closes. A contextual hint for Edit stays by its control. The checklist still uses the existing eligibility and dismissal rules. Last verified on 20 December 2026 at local commit `3040b025` with Flutter widget tests.

The List tab has one slot at the top of the list (job 168b, H2 trigger hints; before: job 80's fixed tip queue and the gesture card). While it is open, the slot holds the „Erste Schritte“ card („First steps“), shown only while the list has an active item (while the checklist is open, an empty list stays clean and shows neither the card nor a hint); after that, at most one hint per app start, chosen by what the user has done. A hint is a flat card at the top of the list, or a callout under „Anpassen“. Every hint can be read again under Mehr → „Tipps“.

**Independent list pilot.** On a fresh account with First steps still visible, [accept a direct invitation](household-invites.md#market-sharing-preview) to a list with groceries. The completed first step should read „Liste beigetreten“ / “Joined the list”. For an invitation covering a whole household, keep „Haushalt beigetreten“ / “Joined the household”. Use the destination’s sharing scope, including on mixed accounts. The creator still sees “List started”. The steps, progress and dismissal rules stay the same. Last verified on 20 December 2026 at local commit `1216c08d` with Flutter tests.

## Sub-features

- `checklist` the „Erste Schritte“ card (key `list-hint`, as the gesture card it replaces). Flat, 2 px contour, no shadow. Title „Erste Schritte“, progress „1 von 3“, an X (tooltip and screen-reader name „Erste Schritte ausblenden“ / "Hide first steps", key `list-hint-dismiss`). Items, by the household's answer to „Mit wem kaufst du ein?“ (`households.kind`):
  - „Liste angelegt“ (or „Haushalt beigetreten“ for someone who joined), always done;
  - the invite item, titled by kind („Partner·in einladen“, „Familie einladen“, „Mitbewohner einladen“, „Mitglieder einladen“, else „Jemanden einladen“), with the line „Sieht deine Artikel sofort und kann selbst etwas draufsetzen.“ (club: „Alle sehen dieselbe Liste und können selbst etwas draufsetzen.“; EN "They see your items right away and can add their own." / "Everyone sees the same list and can add to it.") and „Einladen“ (opens the switcher sheet's invite page; on the flag-off build without `list-declutter`, Mehr → Einladungen). Not for „Nur ich“ (solo) and not for a plain member who joined (an admin who joined gets it, and „Liste angelegt“). Done once a second member is in a household the user is in;
  - „Einmal einkaufen“ with the gesture line „Kästchen zum Abhaken · Name zum Bearbeiten“ under it (EN "Tap the box to tick off · Tap the name to edit"; job 469 added the second sentence: where a ticked item goes and how it comes back. Like every step's line it shows only while the step is open, so the first tick, a mistaken one too, removes it with the step). Done once the user ticks an item off (any tick, also the one that empties the list) or saves a change to an item's own fields in its edit sheet (job 204; before, only a tick that emptied the list did it). A save that only claims the item („Ich bringe das“) or only moves it to another list does not count (driven 2026-11-14: Ida's claim-only save left it open, a brand change did it);
  - clubs only: „KI-Assistenten verbinden“ („Mehr → Integrationen & Zugänge. Er setzt Dinge auf eure Liste.“ / "Under More → Integrations & Access. It can add things to your list.", since job 500) with „Öffnen“ (opens Mehr → Integrationen & Zugänge). Done once the user has a connected AI app, an MCP token or an API key (asked once per start while open).
  A done item is struck through and says „…, erledigt“ to a screen reader. The X hides the card for this household on this device until sign-out (the gesture card's flag, `listprefs.<user>.<household>`, wiped on sign-out; driven 2026-11-14: after sign-out and sign-in the card was back). It also leaves once every item is done. While it is open, no hint shows.
- `hint-card` a hint as a flat card (key `tip-<id>`): icon, bold title, one or two sentences, an optional button (key `tip-action-<id>`), and an X (tooltip „Tipp ausblenden“ / "Hide tip", key `tip-dismiss`).
- `hint-callout` a hint as a flat bubble with a tip under „Anpassen“, pointing up (`add-store`; `store-order` only with `hide-categories` off). Until job 386 `dictation` was a callout above the add field; it covered the field and the tabs (TestFlight 1472) and is a card since.
- `hint-dismiss` the X hides the hint for good on this device for this user, and a snackbar says „Alle Tipps unter Mehr → Tipps.“ / "All tips under More → Tips." for 3 s. No other hint shows until the next app start.
- `hint-rules` (`nextHint` in `app/lib/tips/hints.dart`): one hint or the checklist on screen; at most one hint per app start, and a hint that never showed before at most once per 24 h; none in the first 10 s after the start, none while a sheet, dialog or the keyboard is open or the List tab is not on screen, none in the user's first session while the list is empty. A hint retires when its feature is used, on X, on its button, or after three app starts that showed it. Three X in a row pause every hint for 14 days. A hint that showed before comes back before a new one.
- `hint-catalogue` the hints, most useful first:

  | id | DE title | Shows when | Retired by | Where | Platforms |
  | --- | --- | --- | --- | --- | --- |
  | `invite-partner` | „Gemeinsam einkaufen“ + „Einladen“ | the user owns a household (not solo) with one member, 3 open items, a day after their first start | a second member | card | all |
  | `edit-long-press` | „Artikel bearbeiten“ | 5 open items | the edit sheet opened (a tap on the name, F2, a right click or the screen reader's edit), saved or cancelled; a saved edit still does it | card | all |
  | `quick-add-amounts` | „Menge gleich mittippen“ | 5 typed adds without an amount | an add with an amount | card | all |
  | `store-order` | „Sortiert wie dein Laden“ | one of the user's own ticks emptied the list once (a trip-mode end does not count), the household has a store | a category reorder | under „Anpassen“ | none for users: only with `hide-categories` off (`hint-hide-categories`) |
  | `add-store` | „Noch ein Laden?“ | 3 active days, no store | a store in the household | under „Anpassen“ | all |
  | `dictation` | „Sag einfach, was fehlt“ | 10 typed adds | an add by dictation | card | iOS, Android |
  | `ai-assistant` | „Noch besser mit KI & Automationen“ + „Zugänge verwalten“ (the button keeps the page's old name) | a club, or 7 active days on the web or a computer | an AI app, MCP token or API key | card | all |
  | `siri` | „Mit Siri hinzufügen“: „Sag „Hey Siri, Snacklist, füge etwas hinzu“, wenn die Hände voll sind.“ (EN "Say “Hey Siri, Snacklist add” when your hands are full.") | 3 active days | (not visible to the app) | card | iOS once `native-siri` is released (the store build sets `NATIVE_SIRI_LIVE`) |
  | `home-widget` | „Liste auf dem Home-Bildschirm“ | 5 active days | a widget placed (asked once per start) | card | iOS, Android |
  | `own-household` | „Deine eigene Liste“ + „Haushalt erstellen“ | the user joined someone's household, 3 active days | owning a household | card | all, once a second household can be made (job 169b) |
  | `second-household` | „Noch eine Liste?“ + „Haushalt erstellen“ | 14 active days | (not visible yet) | card | all, once a second household can be made (job 169b) |

- `tips-page` Mehr → „Tipps“ (`/more/tips`, key `more-tips` on the row, `more-tips-page` on the page): every hint this platform can show, shown or not, hidden or not, with its button and without an X.
- `hint-hide-categories` flag `hide-categories` (job 350; full since 2026-11-22, so users never get this hint): `store-order` („Sortiert wie dein Laden“, about the category order) is not offered, neither on the list nor under Mehr → „Tipps“ (`Hint.aboutCategories`).
- `hint-state` per user on the device under `hints.<user id>` (`UsageLog`: signal counts, active days, each hint's showings, X and button, the X streak and pause). Kept after signing out. Job 80's dismissed tips (`tips.<user id>`) count as hidden hints.

## How to get to it (user POV)

- Checklist: a new household's list, or any list whose gesture card was never dismissed.
- A hint: dismiss the checklist, start the app again, wait 10 s; e.g. a list with 5 or more open items shows „Artikel bearbeiten“.
- Mehr → „Tipps“.

## Driving it with Playwright

Preconditions: `signIn` from helpers/lib.mjs dismisses the checklist („Erste Schritte ausblenden“), which takes that session's slot, so a hint shows only after a reload, 10 s after it.

- **Checklist.** On a fresh account the list shows „Erste Schritte“ once it has an item (add one first); `page.getByText('Kästchen zum Abhaken · Name zum Bearbeiten')` is visible; `page.getByRole('button', { name: 'Erste Schritte ausblenden' })` hides it.
- **Hint.** After a reload with 5 or more open items, within 15 s the ARIA snapshot contains „Artikel bearbeiten Tippe auf den Artikelnamen …“ (title and text are one merged node). „Tipp ausblenden“ hides it and shows „Alle Tipps unter Mehr → Tipps.“; after another reload no hint comes back for 24 h.
- **Tipps page.** `/more/tips` lists the cards. On the users' web build five (from source, `tips_page.dart`, `Hint.offered`; the 2026-11-23 drive saw the first two before scrolling): „Gemeinsam einkaufen“ with „Einladen“, „Artikel bearbeiten“, „Menge gleich mittippen“, „Noch ein Laden?“, „Noch besser mit KI & Automationen“ with „Zugänge verwalten“; `page.getByText('Sortiert wie dein Laden')` has count 0. With `VH_FLAGS_OFF=hide-categories` „Sortiert wie dein Laden“ is the sixth, after „Menge gleich mittippen“ (driven 2026-11-09). Never on the web: `dictation`, `siri`, `home-widget`; `own-household` and `second-household` are off on every platform, see Gotchas.
- **Scripted.** `helpers/drive.sh tips [--lang en] [--dark]` (`journeys/tips.mjs`; passed 2026-11-19 on af0287cf, DE and EN dark, and 2026-11-23 on d023441d, DE). „Einmal einkaufen“: `cd .cursor/skills/verify-snacklist && node journeys/tips-first-shop.mjs <dir> [--lang en]` after `launch.sh --fresh` (not through `drive.sh`: no feature has that id) (Mia ticks one item, answering „Kaufst du gerade ein?“ with „Nein, nur abgehakt“ only on a `trip-mode` build, off for users since 2026-11-22, tick-and-undo `tu-shop-ask`; Noah on a fresh device saves one edit; each time the card leaves with items still open).
- Widget and unit tests: `app/test/tips/` (`hints_test.dart` the rules and catalogue, `hints_cubit_test.dart` signals and events, `hint_views_test.dart` the flat card, X and snackbar, the checklist per kind, `tips_page_test.dart`); goldens `app/test/design/hint_card_golden_test.dart`; `dictation_hint_place_test.dart` the dictation card at the top of the shell's list, clear of the add field and the tabs, in both looks and with „Zuletzt verwendet“ open or folded.

## Gotchas

- A phone browser's context (an iPhone or Android `Mobile` user agent, such as Playwright's `devices['iPhone …']`) shows the open-app card above the tip slot on every load (household-invites `open-card`), which pushes the checklist down. The default 390 px `openApp` context is a desktop user agent and never shows it.
- A hint appears 10 s after the start and pushes the list down; let it settle before clicking a row by position, or dismiss the checklist in that session (no hint follows it).
- Which checklist items are done is per user and device, across all the user's households (the usage log `hints.<user>`): a tick in one household shows „Einmal einkaufen“ done in another on the same device. A fresh browser shows the card again on an old household. Only the X is per household.
- `siri` and `second-household` have no use the app can see; they retire on X, their button or three showings. `second-household` and `own-household` stay hidden while `HintHost.addHousehold` is unset in `main.dart` (still so after job 169b; DECISIONS job 168c #5).
- A Siri Shortcut's personal token counts as an assistant for `ai-assistant` and the club item (the app cannot tell an MCP token from a Shortcut's); the credential of Siri without setup does not.

**Last verified.** 19 December 2026, local changes on `9c6d29b9`. Widget tests cover the updated gesture line and completing the edit tip.
