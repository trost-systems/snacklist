# Snacklist feature map

This directory is the maintained record of what Snacklist does today, one file per user-facing feature. Agents use it to verify behavior on the web build with the verify-snacklist skill. Writers use [FEATURES-FOR-WRITERS.md](./FEATURES-FOR-WRITERS.md), the plain-language version for emails, site copy and instructions. A PR that changes user-facing behavior updates the feature file and FEATURES-FOR-WRITERS.md (including its last-verified line) in the same PR.

## Current build

Market and independent lists are permanent. The list title opens the picker. Use the menu beside a list to manage it. Changing the open list leaves the voice default alone. Household IDs in fixture data identify storage partitions. A second list needs its own membership.

Older verification notes describe a pilot, the household switcher, visible category controls, shopping trips and History. Those variants are retired. Omitting flags cannot restore them. Treat dated screenshots as historical evidence and check current labels before using older journeys.

## Baseline preconditions

- Your checkout's `supabase/config.toml` has your job's port block and project id (local only, skip-worktree; COORDINATION.md). Helpers refuse the canonical 543xx block.
- `helpers/launch.sh` printed `READY http://127.0.0.1:<prefix>81 run=<run>`. The stack runs with every migration applied, the release web build of this checkout is served there, and the run seeded the `demo-familie` scenario.
- `helpers/doctor.sh` exits 0.
- Baseline household „Familie Brandt“: members Mia, Noah and Ida Brandt (`member(inst, 'mia' | 'noah' | 'ida')` in `helpers/lib.mjs`, emails `<handle>.<run>@fg-test.invalid`, passwords only in the run file `~/.cache/verify-snacklist/<prefix>/fg/runs/<run>.json`, mode 600). No stores (since job 64 a household starts without one), and the 11 seeded categories. A recipe that needs stores adds them as the app does, `const mia = member(inst, 'mia'); await (await apiAs(inst, mia)).rpc('add_store', { p_household: mia.householdId, p_name: 'Supermarkt' })`: generic names (Supermarkt, Drogerie, Bäckerei, Wochenmarkt) for any store, dm, Lidl or Edeka only for chain behaviour (walk orders, brand defaults). 15 open items, none tagged to a store: „6× Bananen“, „1 kg Äpfel“, „4× Brötchen“, „2× Vollmilch“, Butter, Nudeln, Reis, Schokolade, Mineralwasser, Apfelsaft, Erbsen, Spülmittel, Müllbeutel, Zahnpasta, Duschgel. No purchase history, so nothing is due yet.
- English: `launch.sh --scenario demo-family-en` („Brandt family“, English item names). The app follows the browser locale while its language is „Wie Gerät“; `openApp(inst, { lang: 'en' })` sets `en-US`.
- Other states (heavy history with due items, many stores, a pending invite, a user without a household): `launch.sh --scenario <name>` with any `test/fixtures/scenarios/` file (`docs/TEST_FIXTURES.md`).
- A new install is asked the analytics question after sign-in. `signIn` in `helpers/lib.mjs` declines it and dismisses the „Erste Schritte“ card („Erste Schritte ausblenden“, job 168b).
- Never drive an instance this run did not start, another job's stack, or the hosted project.

## Driving conventions

- Start every recipe from the baseline unless its preconditions say otherwise. `launch.sh --fresh` reseeds the baseline (new run, old run torn down).
- Find widgets by ARIA role and accessible name. Semantics are on in the web build. Rows, chips and menu entries are buttons named by their label; a hint is the element's `aria-description`, not part of the name (a store detail's category row is named "Kühlregal", its place „2 von 11“ is the description; „Ohne Laden“ on Läden is just "Ohne Laden" since job 148), so match names with a start-anchored regex.
- Labels in recipes are German (the browser locale is de-DE). For English runs, look labels up by ARB key with `labels('en')` instead of translating by hand.
- Type with `typeInto` (focus first, then insert text). Synthetic key events drop umlauts.
- A snackbar with an action keeps its text in a group's aria-label: find it with `actionSnackBar(page, '<text>')` (e2e helpers). `getByText` hits the screen-reader copy that the engine soon clears.
- The list builds rows lazily. Scroll with `reveal` (e2e helpers) or the mouse wheel before looking for a row far down.
- Set preconditions through the API (`apiAs` in `helpers/lib.mjs`) or `scripts/fg db query --write`. Prove the behavior under test only through the UI.
- Helper names in recipes (`addField`, `itemRow`, `addSheet`, `editSheet`, `openTab`, `openMore`, `tick`, `putBack`, `openEdit`, `pickInSheet`, `saveEdit`, `cutOff`, `signUpWithHousehold`, `createInviteCode`, `joinWithCode`, `answerConsent`) come from `e2e/tests/helpers.ts`. Journeys use the JS copies in `helpers/lib.mjs` where they exist.
- Each file names the e2e specs that already cover the feature. Run them with `scripts/verify.sh --only e2e -- tests/<file>`. That builds the e2e web build (`app/config/e2e.json`, which turns on LEGAL_DRAFTS) and runs under `/tmp/fg-e2e.lock`.

## Proof and skip reporting

- Capture the user action and the resulting state: `capture(page, dir, name)` before and after (PNG plus ARIA snapshot), and the context's video across the action.
- A mutation needs a second, read-only view of the stored value: `apiAs(inst, user)` as a member, or a second browser context for sync.
- Record the feature id and the entry point with every artifact. `drive.sh` names the evidence dir `<run>/<feature-id>-<time>/`.
- Report an unreachable path with the command you attempted and the unmet precondition. Native iOS and Android, Siri on a device and Alexa on a device cannot be driven on a box without simulators. Their files say what the server side offers instead.
- Do not report a skipped entry point as verified through a different path.
- A claim nobody could prove is marked `unverified` with its reason, in the feature file and in FEATURES-FOR-WRITERS.md.

## Feature entry contract

Each feature file starts with an H1 title and one paragraph describing the user-visible behavior. It then uses exactly four H2 sections in this order.

1. `Sub-features` lists short IDs with one line for each behavior.
2. `How to get to it (user POV)` lists every user entry point, with the exact labels as „DE“ / "EN".
3. `Driving it with Playwright` starts with `Preconditions:` and uses labeled bullets that pair each user action with an exact locator or command and its observable result.
4. `Gotchas` lists traps that can waste or invalidate a verification run, gated behavior, and unverified claims with their reason.

Keep implementation details out of the map. Name only user paths, stable handles, required state, commands and observable proof. Feature ids are the file names; they are stable, so rename one only together with every link to it.

## Features

Getting started

- [app-icon](./app-icon.md) covers the Market apple on app launchers and splash screens. Check store and site assets separately.
- [sign-in](./sign-in.md): email and password, sign-up with email confirmation, the sign-in link by email (no code), Google and Apple, the invite sheet „Konto erstellen“ or „Anmelden“, sign-out.
- [privacy-consent](./privacy-consent.md): the usage-data question as the guided start's first step or after the first sign-in on a device, its exact text, and changing it later under Mehr → Nutzungsdaten.
- [display-name](./display-name.md) covers the name other shoppers see and how to change it under Mehr → Konto.
- [onboarding](./onboarding.md) covers starting a private list before sign-up, resuming a draft and joining a list.
- [household-invites](./household-invites.md) covers how owners and admins share one list by link, QR or code. Preview the list, confirm joining and check revocation with a second member.
- [lists-and-claims](./lists-and-claims.md) covers switching and managing lists, the voice default and item claims.
- [app-links](./app-links.md) covers list, add, store and invite links through sign-in. Old history and household links return to the list.

The website

- [waitlist](./waitlist.md): website and waitlist coverage includes the shared list demo, shopping order, downloads, support and the separate waitlist and beta stages.
- [report-content](./report-content.md): snacklist.app's DSA report form (/inhalte-melden, /en/report), its confirmation mail and Peter's decision path (live, no flag); the in-app entry is on for users since 2026-11-29 (flag `report-content-entry`, full, Peter E4-A).

The list

- [quick-add](./quick-add.md): the add bar and add sheet, suggestions made on the device at each key and their sources, quantities, tap or Enter to add, the compact sheet's chip row after an add (amount, store, details; no note, no undo), the highlighted new row, duplicates.
- [usuals](./usuals.md): „Wieder fällig“ suggestions for items the household buys regularly.
- [dictation](./dictation.md): the microphone in the add bar (iOS and Android apps only).
- [tick-and-undo](./tick-and-undo.md) covers ticking items, Undo and Recently used.
- [edit-item](./edit-item.md) covers item details, quantity, store, placement and claims.
- [tips](./tips.md) covers „Erste Schritte“ below the groceries, contextual hints and Mehr → Tipps.
- [classifier](./classifier.md): the automatic category for every new item, learning from moves, spelling variants and synonyms.
- [categories](./categories.md) covers hidden category controls and server classification.
- [stores-walk-order](./stores-walk-order.md) covers list-specific stores, walking order and folding sections.
- [learned-order](./learned-order.md) covers manual placement, automatic detection and its opt-out.
- [household-add-alert](./household-add-alert.md) covers the optional “When someone adds something” alerts on phones. “Leave my name out of notifications” is also available on the web.
- [shopping-day-reminder](./shopping-day-reminder.md) covers the fallback weekday buttons when scheduled reminders are unavailable. They set a reminder for 19:00 on the previous day.
- [shopping-reminders](./shopping-reminders.md) covers up to 14 personal reminders under More → Notifications & Reminders on supported phones. Choose the shopping day, the day before or the same day, and a time.
- [store-apps](./store-apps.md): behind the flag `open-store-app` (full since 2026-11-25, Peter OS-A): a store matched to a chain (offered while its name is typed, „Ist das Lidl (Deutschland)?“ once, a card on the list for older stores, the „Zugeordnet“ line and picker on its details) opens the chain's app from its list header's key or its „App“ card, with a choice where a chain has two apps; the card „… ist erledigt“ with „App öffnen“ after a linked store's last tick.
- [live-sync](./live-sync.md) covers changes from other members of the open list and the status of the connection.
- [offline](./offline.md): what works without a connection, what waits, and the messages.
- [list-declutter](./list-declutter.md) covers the list switcher, header and floating controls.

Settings, help and account

- [theme](./theme.md) covers device, light or dark appearance and the personal list palette under Mehr → Einstellungen.
- [language](./language.md): German, English or the device's language, and which texts stay German.
- [feedback](./feedback.md): Mehr → „Feedback & Ideen“: write to Snacklist Support (with a marked-up, coverable screenshot), the user's notes with status and replies, ideas with +1s; shake on phones.
- [rate-snacklist](./rate-snacklist.md) covers native store rating and the completion prompt. Check the web exclusions separately.
- [more-help](./more-help.md): the tabs, every Mehr entry in order, help and contact, guides on snacklist.app (Siri, Alexa, Claude), the Nutzungsdaten page and the legal rows (imprint, privacy policy, terms, licenses), version.
- [account-deletion](./account-deletion.md): Mehr → Konto: the name row, data export, account deletion, deleting single data without deleting the account.

Connections and Premium

- [ai-assistants](./ai-assistants.md) covers assistant setup, MCP consent, scoped access, connected apps and API keys.
- [siri](./siri.md): the Siri Shortcut today, native Siri (announced for the tested claims only since 2026-12-03), Siri keys.
- [home-widgets](./home-widgets.md) covers iPhone and Android Home Screen widgets, open counts and palette updates.
- [alexa](./alexa.md): the Alexa skill (live): linking, adding and reading by voice.
- [premium](./premium.md) explains the account’s Premium status and integration access.

Clips of these features for emails and the site: the snacklist-howto-clips skill (`.cursor/skills/snacklist-howto-clips/`).
