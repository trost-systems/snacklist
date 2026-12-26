# App language

**Internal Market preview.** In More → Settings → Language check that the current language appears in Settings and exactly one option is selected in the picker. Try device language, German and English. On a wide screen, Back returns to Settings in the detail pane. On a small phone check the full row and the focus outline. Use the [same preview flags as Quick Add](quick-add.md#market-preview). Last verified in Flutter tests on 21 December 2026 at local commit `06ce69e8`.

The app speaks German or English. By default it follows the device's preferred languages (English when the device prefers neither, job 245; a French phone with German further down its list reads German). Under Mehr → Einstellungen → Sprache the user can pick „Deutsch“ or „English“ instead. The switch applies live to the whole UI (labels, snackbars, and the default categories' names where categories show, which on the users' build is nowhere: `hide-categories`) without a restart and is stored on the device, also across sign-out. The account keeps only the mail language: the language the app shows is saved as `mail_locale`, so sign-in and confirmation mails follow it (sign-in, `mail-language`).

## Sub-features

- `language-system` „Wie Gerät“ with the line „Gerade Deutsch“ / "Currently English" (the language the device gives).
- `language-de` „Deutsch“ (its own name in every UI language).
- `language-en` „English“ (its own name in every UI language).
- `language-persist` kept on the device across reload and sign-out; the pick is not part of the account and does not move to other devices (only the mail language is saved to the account).

## How to get to it (user POV)

- „Mehr“ / "More" → „Einstellungen“ / "Settings" → row „Sprache“ / "Language" (subtitle: the pick, or „Wie Gerät (Deutsch)“ / "Device language (English)" when following the device) → list page titled „Sprache“ / "Language" with radios „Wie Gerät“ / "Device language" (subtitle „Gerade {language}“ / "Currently {language}"), „Deutsch“, „English“.
- Deep link `/more/settings/language`. On wide screens the list opens beside the More list, with a back button next to the title.

## Driving it with Playwright

Preconditions:

- Seeded household, signed in, German browser locale (de-DE), on the list.

- **Open the list.** `openMore(page, 'Einstellungen')`, then click `getByRole('button',{name:/^Sprache Wie Gerät \(Deutsch\)/})`. Observable: URL `/more/settings/language`, `getByRole('radio',{name:/^Wie Gerät/})` checked.
- **Switch to English.** Click `getByRole('radio',{name:'English', exact:true})`. Observable, live: `getByRole('heading',{name:'Language'})`, `getByRole('tab',{name:'List'})` visible.
- **Persist.** `page.reload()`: heading still "Language". Back (`getByRole('button',{name:'Back'})`): `getByRole('button',{name:/^Language English/})`. List: `getByRole('textbox',{name:'What do you need?'})` and `getByRole('tab',{name:'List'})`. (The default category's English name, `getByText('Chilled')`, shows only on a `VH_FLAGS_OFF=hide-categories` build: users see no category headings.)
- **Back to German.** Tab `More` (it returns to the More page you left); on Settings click `button /^Language/`; then `getByRole('radio',{name:'Deutsch', exact:true})`: heading „Sprache“.
- **English browser.** With `test.use({locale:'en-US'})` the app starts in English without any pick, and no German UI text shows (see the second describe in the spec).
- Spec: `scripts/verify.sh --only e2e -- tests/shell-more.spec.ts`.
- **Catalogue follows the switch** (job 470): `node journeys/catalog-language.mjs <evidence dir>` types "mil" in German, switches to English here and types it again ("Milk", no „Milch“).

## Gotchas

- In-app dictation (iPhone and Android) follows the app language too: an English app listens in English and splits the sentence as English (dictation `di-language`).
- Only de and en exist. The first of them in the device's preferred languages wins (fr, en gives English; fr, de-CH gives German); English when neither is listed (job 245; German before). The web build sets `<html lang>` to the language shown (`app/lib/core/document_language.dart`), and the invite page `/join/<code>` picks its language by the same rule (`app/web/join/join.js`).
- `en-sweep` (job 245) the English app shows no German outside the household's own data: `node journeys/english-sweep.mjs <evidence dir>` on `demo-family-en`. It was written for the flag-off screens (the household chip its household-sheet step clicks, More's „Feedback senden“ row) and needs `VH_FLAGS_FULL=0 VH_DEFINES="FLAGS_ON=trip-mode,grocery-log,prices-and-trip-total"` until it is rewritten for the users' build (unverified on the users' build, where the switcher and „Feedback & Ideen“ replace those). It screenshots and scans 27 screens (start, sign-in, list, add sheet, household sheet and page, invites and the invite sheet, stores, the trip question, strip and summary, Verlauf, More, Settings, Language, Premium, Account and the deletion dialog, feedback, Access, Tips, usage data, new household, join) for umlauts and common German words, and fails on any. Driven 2026-11-14 on commit of job 245: 0 screens with German; with `accessTitle` set to „Zugänge“ in app_en.arb it failed on 3 screens. `app/test/l10n/no_german_in_lib_test.dart` fails on a German string literal in `app/lib` (data word lists have an allow-list with reasons).
- Texts from the server do not follow this setting: the Siri Shortcut always answers in German (its requests carry no language), native Siri (held) sends its own language with each request, the Alexa skill answers in English on an English Alexa device and in German otherwise, the AI-assistant (MCP) tools answer in German (only the held Premium-lock message follows the client's Accept-Language), the Snacklist API's error messages are English, while the add sheet's catalogue rows („Aus dem Katalog“ / "From the catalog") follow it (job 470): German words in German, English words in English ("mil" offers "Milk", not „Milch“), and a language the catalog has no words for gets English, never German (Peter, ML1). A switch counts from the next key, also with the sheet open. Categories do not follow it: a name lands in the same aisle in every language (quick-add, classifier). The sign-in and confirmation emails do follow it: German for a German app, English otherwise (driven 2026-11-11, sign-in `mail-language`).
- The setting is per device: a fresh browser context starts on „Wie Gerät“.
- Einstellungen has a section heading „Sprache“ / "Language" too, so `heading 'Language'` is true on both pages: pair it with the URL check.
- Back-button names flip with the language („Zurück“ / "Back").
