# More tab, help, guides, legal pages

**Market mobile navigation.** Check fixed tab labels and one filled selection sliding between equally padded tabs, including History when enabled. With reduced motion the selection moves instantly. At 200% text, List and More keep both labels on a 320 px phone. If the optional third tab would not fit, check the icons and their accessible names. The wide navigation rail and flag-off tabs retain their existing behavior. Verified on 27 December 2026 at local commit `976fcaa031e1` (app library tree `2b9f16dc65c3`).

**Market preview.** Follow an article link with Enter at 200% text. Simulate a required update and a failing store launch. Use the keyboard to retry. Check that the update screen keeps the list out of reach until the version check allows access. Last verified in Flutter tests on 21 December 2026 at local commit `653fd981`.

> **Independent lists pilot, off by default.** Open a list’s menu to share it, manage members, set its voice default or leave. There is no separate household to set up in More.
>
> **Last verified for the pilot.** 19 December 2026, code version 74f0b85f, switcher tests and web navigation. The existing experience is described below.

**More in the private Market preview.** Check [Account](account-deletion.md), [Usage data](privacy-consent.md), [Notifications & Reminders](household-add-alert.md) and [Tips](tips.md) with the current list colour. On wide screens check the same menu remains beside the page. Where internal tools show an installation ID, expect a copy confirmation only after the clipboard accepts it. A refusal offers another try without repeating the ID. Last verified on 21 December 2026 at local commit `fc0e2722` in Flutter personal settings tests and by inspecting the Tips and internal tools paths.

**Internal Market preview.** With the [Quick Add preview switches](quick-add.md#market-preview), open More with the tab or navigation rail. Check the account, Premium, Integrations & Access, Settings, help, legal and external destinations. On a phone, the list should scroll clear of both tabs. From 840 px the selected page appears next to the menu. On an independent-list account, check the [assistant return and recovery path](ai-assistants.md#check-list-permissions-in-the-internal-pilot). Last verified in Flutter tests on 21 December 2026 at local commit `06ce69e8`.

The app has two tabs for users, „Liste“ and „Mehr“ (EN "List", "More"). On phones the tabs sit in a raised pill floating centred above the bottom edge (rounded under RD1, `redesign-rd1` full; the selected tab on a honey marker; pages scroll on behind it). From 840 px they sit in a left rail. More shows no „Mehr“ / "More" title and no app bar since job 474: a heading node „Mehr“ / "More" without visible text (it names the route on Android) sits above the rows, so screen readers hear it on arrival and `getByRole('heading', { name: 'Mehr' })` still finds it; on the wide layout the left pane has it. Since job 85 (design "M-P2") „Mehr“ is a list of inset groups (cards with a 2 px contour): each row is an icon in a rounded tile (a hexagon before RD1) and one line of text, with no hint below it. No group has a heading (job 203 removed the last one, „Rechtliches“). The legal rows (Impressum, Datenschutzerklärung, Nutzungsbedingungen, Lizenzen) are a group of their own directly on More, so the imprint is two taps from the list (Mehr, Impressum). Sign-out stands alone, in the same plain style as the other rows (not red); the version line ends the list. Entries either open a page inside the app (on wide screens beside the list, on phones as a full page with a back button) or open a page on the web in a new browser tab (those rows end in an external-link icon instead of a chevron). „Nutzungsdaten“ / "Usage data" is a page of its own with the usage-data switch.

## Sub-features

- `tabs` covers the two tabs and the wide-screen rail.
- `more-list` every More entry in order (below).
- `more-large-text` at large text sizes More's and Einstellungen's rows keep the full size and a word too long for its line breaks at a syllable with a drawn hyphen („Benachrichti-“ / „gungen“, „Datenschutzer-“ / „klärung“, „Nutzungsbedin-“ / „gungen“) instead of shrinking (job 472b, #745; seen live 2026-11-28 on 15145842 at 200 % browser text, vmaint-20261128).
- `more-update-card` (key `more-update-card`) sits above the entries in production iOS and Android when a newer public store version exists. „Neue Version da“ / “New version available” opens the store via „Aktualisieren“ / “Update”. „Später“ / “Later” hides the card. The browser has no update card.
- `update-required` prompts on launch or resume after 90 full days following the first newer public release. The app defers while offline or while any list still has unsent edits. „Bitte aktualisiere Snacklist“ / “Update Snacklist” offers the matching store and a retry. The list and session stay mounted.
- `more-wide` from 840 px More shows the entry list (360 px) on the left and the opened page beside it; „Integrationen & Zugänge“ is shown first by default.
- `help-link` „Hilfe & Kontakt“ opens the help page on snacklist.app (new tab).
- `more-usage-data` „Nutzungsdaten“ / "Usage data" (row key `more-usage-data`, only where the build can send analytics) opens the Nutzungsdaten page (`more-usage-data-page`, `/more/usage-data`, title „Nutzungsdaten“ / "Usage data"): only the switch (`analytics-switch`), no policy link.
- `more-legal` a group of direct rows without a heading, below „Hilfe & Kontakt“ and above „Abmelden“: „Impressum“ / "Imprint" (`more-imprint`), „Datenschutzerklärung“ / "Privacy policy" (`more-privacy-policy`), „Nutzungsbedingungen“ / "Terms of Use" (`more-terms`), on the iPhone app only „Lizenzvertrag von Apple (EULA)“ / "Apple’s License Agreement (EULA)" (`more-apple-eula`), „Lizenzen“ / "Licenses" (`more-licenses`). All but „Lizenzen“ open in a new tab; the app stays on More. `/more/legal` (the former Rechtliches page) lands on `/more`.
- `imprint-privacy` the imprint and the privacy policy on snacklist.app (new tab), from the legal rows; the imprint is two taps from the list (Mehr, Impressum). The login screen links both too.
- `terms` „Nutzungsbedingungen“ opens Snacklist's own terms of use on every platform: https://snacklist.app/nutzungsbedingungen (DE) or https://snacklist.app/en/terms (EN). On the iPhone app a second row, „Lizenzvertrag von Apple (EULA)“, opens Apple's standard EULA; Android and the web have no such row.
- `licenses` „Lizenzen“ on More opens Flutter's license page, titled Snacklist with the version.
- `version` last line „Version <version> (<build>)“ from the one `version` line in `app/pubspec.yaml` (a local build's number is the `+N` there; a store build's number is the release run's).
- `sign-out` „Abmelden“ ends the session and shows the start screen („Los geht's“, „Ich habe schon ein Konto“; job 486).
- `analytics-switch` „Nutzungsdaten und Fehlerberichte senden“ switch on the Nutzungsdaten page (only where the build can send analytics); on asks the consent question in a sheet first, off is one tap.
- `internal-tools` in a debug or profile build, or for a user in the server's tester group `internal` (job 337), of a build that can send, „Testfehler senden“ and, after the analytics yes, „Installations-ID kopieren: {id}“ show below the version. A long press on the version does nothing since job 337. Proved by `node journeys/tester-groups.mjs <evidence dir>` (not a `drive.sh` id): a customer's long press unlocks nothing, the group `internal` shows the button after a reload, the flag request after the yes carries `tester_groups`, the shared requests before it do not.

More entries in order (groups top to bottom; rows: DE label, EN label; no hints; no group headings):

1. „Konto“ / "Account" (opens Konto: export, deletion); „Snacklist Premium“ (both languages), only once Premium may be offered, or when Premium is held: the household's, or the account's own (a per-account grant such as the beta lifetime, #631/#639; `premiumListed`).
2. No household rows: the household lives in the list tab's switcher sheet (its page has the name with „Haushalt umbenennen“, „Einladen“, members, lists, „Beitritte bestätigen“, „Haushalt verlassen“; „Mit Code beitreten“ is on its „Deine Haushalte“ page; list-declutter `ld-sheet`). `/more/join` lands on `/join`. „Kategorien verwalten“ and „Läden“ are under the list header's „Anpassen“ (see stores-walk-order and categories).
3. „Integrationen & Zugänge“ / "Integrations & Access" (job 500; „Zugänge“ / "Access" before).
4. „Einstellungen“ / "Settings"; „Benachrichtigungen & Erinnerungen“ / "Notifications & Reminders" (More's own row since #726, job 463, renamed in job 472; on every build, the web included, since job 479, as its name switch has no flag; on the web its page holds only that switch); „Nutzungsdaten“ / "Usage data" (only where the build can send analytics).
5. „Tipps“ / "Tips" (opens `/more/tips`, every tip to read again; see tips); „Feedback & Ideen“ / "Feedback & ideas" (forum icon, a count badge for unread answers, opens `/more/feedback`; see feedback); „Snacklist bewerten“ / "Rate Snacklist" (external-link icon, iPhone and Android apps only, opens the store page; see rate-snacklist); „Hilfe & Kontakt“ / "Help & contact" (external-link icon).
6. „Impressum“ / "Imprint", „Datenschutzerklärung“ / "Privacy policy", „Nutzungsbedingungen“ / "Terms of Use", on the iPhone app „Lizenzvertrag von Apple (EULA)“ / "Apple’s License Agreement (EULA)" (these with the external-link icon), „Lizenzen“ / "Licenses".
7. „Abmelden“ / "Sign out", alone, plain like the other rows (job 137: not red).
8. Version line „Version {version}“ (same in EN), version plus build number in brackets when there is a build number.

Einstellungen in order (theme has the same line): on the web DARSTELLUNG („Darstellung“: „System“, „Hell“, „Dunkel“) and SPRACHE („Sprache“); on iPhone and Android then FEEDBACK („Schütteln für Feedback“). One section sits between SPRACHE and FEEDBACK, shown to users since 2026-11-29 (`learned-order`, full, Peter E4-A): „Einkäufe“. With learned order enabled, the trip detection preference remains directly visible even with shopping mode off. The notification switches and „Einkaufstag-Erinnerung“ moved to More's own page in job 463, now „Benachrichtigungen & Erinnerungen“.

The Nutzungsdaten page: only the switch „Nutzungsdaten und Fehlerberichte senden“ / "Send usage data and error reports" (its line below: „Gilt für dieses Gerät. Ausschalten löscht die Kennung auf diesem Gerät.“). Switching it on opens the consent question in a sheet first; only „Erlauben“ turns it on (privacy-consent `change-later`, Legal N-298, job 317). Switching it off is one tap.

## How to get to it (user POV)

- Bottom tab „Mehr“ / "More" on phones (under 840 px); left rail button „Mehr“ from 840 px. Tapping the already-open tab returns to its first page (the list of entries).
- Help page: „Mehr“ → „Hilfe & Kontakt“ / "Help & contact" opens https://snacklist.app/support (German UI) or https://snacklist.app/en/support (English UI) in a new browser tab. The page „Hilfe und Kontakt“ gives the support email address support@snacklist.app and links the form „Inhalte melden“ (/inhalte-melden, also without an account) and answers FAQs (`site/content/legal/support.md`): the email address, installing, inviting someone, join with a code, export data, delete account, Snacklist Premium when you leave a household, returning Premium (shown only once Premium launches), usage data, Siri, Alexa, AI assistants, a bug or an idea.
- Imprint: „Mehr“ → „Impressum“ (in the group below „Hilfe & Kontakt“) opens https://snacklist.app/impressum (DE) or https://snacklist.app/en/imprint (EN). Privacy policy: „Mehr“ → „Datenschutzerklärung“ opens https://snacklist.app/datenschutz (DE) or https://snacklist.app/en/privacy (EN). On the login screen the same two links sit under the form as „Impressum · Datenschutz“.
- Usage data: „Mehr“ → „Nutzungsdaten“ → switch „Nutzungsdaten und Fehlerberichte senden“.
- Terms: „Mehr“ → „Nutzungsbedingungen“ opens https://snacklist.app/nutzungsbedingungen (DE) or https://snacklist.app/en/terms (EN). Apple's EULA (iPhone app only): „Mehr“ → „Lizenzvertrag von Apple (EULA)“.
- Guides on snacklist.app (not linked from anywhere in the app; the site's nav links the index /de/anleitungen, /en/guides and the changelog, its footer also „Chronik“ / "History" (/history, /en/history, the release timeline), the help page links the Alexa and Claude guides and, while native Siri is held, the Siri Shortcut guide; the landing page links the Siri guide): German „Snacklist per Siri: Kurzbefehl einrichten“ at /de/anleitungen/siri-kurzbefehl, „Snacklist per Alexa: Skill einrichten“ at /de/anleitungen/alexa, „Snacklist mit Claude verbinden“ at /de/anleitungen/claude; English "Snacklist with Siri" at /en/guides/siri-shortcut (works in English and German, and points to the German Shortcut guide), "Snacklist with Alexa: set up the skill" at /en/guides/alexa and "Connect Snacklist to Claude" at /en/guides/claude (both full English guides). The widget guides „Snacklist auf dem Home-Bildschirm: das Widget“ / "Snacklist on your Home Screen: the widget" (/de/anleitungen/widget, /en/guides/widget) are drafts: preview builds only, not in production (`site/content/guides/`). „KI-Assistenten und dein Snacklist-Tarif“ (/de/anleitungen/ki-assistenten-tarif, /en/guides/ai-assistants-plan) is unlisted: no index or nav links it, the app opens it in its own guide view by link only.
- Deep links: /more, /more/access, /more/account, /more/invites, /more/lifetime, /more/settings, /more/settings/language, /more/notifications („Benachrichtigungen & Erinnerungen“, for everyone since job 479), /more/usage-data, /more/household, /more/tips, /more/feedback and /more/feedback/<id>; /more/legal lands on /more, /more/join (More's join page until job 206) on /join.

## Driving it with Playwright

Preconditions:

- Seeded household „Familie Brandt“, signed in, consent declined, on the list (phone 390x844, or 1366x1024 for the wide layout).
- For the external pages stub the site so the test never hits the live site: `page.context().route('https://snacklist.app/**', r => r.fulfill({contentType:'text/html', body:'<title>stub</title>'}))`.
- More is a lazy list taller than the window: wheel to a row before clicking it (`wheelTo` in `e2e/tests/helpers.ts`: `page.mouse.wheel(0, 250)` over the list until the row is above the tab pill; `openMore` does it for you).

- **Open More.** Click the tab. `openTab(page, 'Mehr')` (`getByRole('tab', {name:'Mehr', exact:true})`, on phones and on the rail alike since Flutter 3.50). URL `/more`, heading „Mehr“.
- **Open an entry.** `openMore(page, 'Einstellungen')` (taps Mehr, makes sure the list is shown, clicks `getByRole('button', {name: /^Einstellungen( |$)/})`). Rows are buttons named by their label alone (job 85: no hints; „Einkauf starten“ carries its hint in the name, so match it with `/^Einkauf starten/`), so match exactly, e.g. `getByRole('button', {name: 'Konto', exact: true})`; `openMore` matches the label followed by a space or the end.
- **Help page.** `wheelTo(page, getByRole('button',{name:/^Hilfe & Kontakt/}))`, then `const popup = page.waitForEvent('popup'); await row.click()`. Observable: `(await popup).url()` equals `https://snacklist.app/support`; the app URL is unchanged. Spec: `e2e/tests/help.spec.ts` (also the English URL and 1366 px).
- **Nutzungsdaten.** `openMore(page, 'Nutzungsdaten')`. Observable: URL `/more/usage-data`, heading „Nutzungsdaten“, the switch `getByRole('switch',{name:/^Nutzungsdaten und Fehlerberichte senden/})` (e2e and verify-snacklist builds), no „Datenschutzerklärung“ button. „Zurück“ returns to `/more`.
- **Legal rows, imprint, privacy policy, terms.** On More, `wheelTo` the button `{name:'Impressum', exact:true}`; no heading sits above it (`getByRole('heading',{name:'Rechtliches', exact:true})` has count 0 since job 203). The popup pattern with `getByRole('button',{name:'Impressum', exact:true})`, `{name:'Datenschutzerklärung', exact:true}` and `{name:'Nutzungsbedingungen', exact:true}` gives `https://snacklist.app/impressum`, `https://snacklist.app/datenschutz` and `https://snacklist.app/nutzungsbedingungen` (the Apple EULA row exists on iOS only); the app stays on `/more`. `page.goto('/more/legal')` ends on `/more`. Spec: `e2e/tests/shell-more.spec.ts` ("the Impressum is two taps from the list …"), `e2e/tests/legal.spec.ts` (login footer links).
- **Licenses.** On More click `getByRole('button',{name:'Lizenzen', exact:true})`. Observable: `page.locator('body').ariaSnapshot()` matches `/Snacklist[\s\S]*Flutter[\s\S]*bloc/`; „Zurück“ returns to More.
- **Version.** `page.getByText(/^Version \d+\.\d+\.\d+/)` visible at the end of the list.
- **Sign out.** Click `getByRole('button',{name:/^Abmelden/})`. Observable: URL `/start`, `getByRole('button',{name:'Ich habe schon ein Konto'})` visible (`expectSignedOutStart` in `e2e/tests/helpers.ts`).
- **Wide layout.** `page.setViewportSize({width:1366,height:1024})`, click `getByRole('tab',{name:'Mehr',exact:true})`. Observable: the entries and Integrationen & Zugänge's first section heading (`getByText('MCP-Server',{exact:true})`, with the switch `unified_keys` on or off since job 500; „Zugriffsschlüssel“ on the users' build before) side by side; „Zurück“ buttons absent; clicking the button „Konto“ (exact) shows Konto alone (URL `/more/account`). At 820 px the tab pill returns.
- **Scripted.** `helpers/drive.sh more-help [--lang en]` on a plain launch: More's rows top to bottom against the order above (a Premium row allowed), no Apple EULA row on the web, „Hilfe & Kontakt“, „Impressum“, „Datenschutzerklärung“ and „Nutzungsbedingungen“ each opening its snacklist.app page in a new tab (stubbed, so only the URL counts) while the app stays on `/more`, and the version line from `app/pubspec.yaml`. Any row not in that order (an unknown row) fails it.
- Specs to run: `scripts/verify.sh --only e2e -- tests/shell-more.spec.ts`, `tests/help.spec.ts`, `tests/legal.spec.ts`.

## Verifying a phone update

Run `scripts/release/qualify-mac.sh all` on a trusted Mac. The isolated
debug probe opens the update screen and taps retry after a simulated pause.
Expect the welcome page and then sign-in in the same process. Check the
saved screenshots. `app/test/more/store_updates_test.dart` covers the day
boundary, malformed data, pending edits and recovery. No real store purchase
or account is needed.

From `site/`, run `VERCEL_ENV=production SNACKLIST_PAUSE_UPDATES=1 npm run build`.
Check that `dist/data/mobile-releases.json` has `paused` set to true.
Build again with `SNACKLIST_PAUSE_UPDATES=0`. Expect the same release history
and `paused` set to false. A successful retry during a pause should let you
continue without an update. No live setting needs to change for this test.

**Last verified.** 21 December 2026 with the mobile code from 070d924a and
both generated policies for the projected 1.0.6 release in Flutter tests.
The Android API 34 emulator and iOS 26.5 simulator passed on 19 December
2026 on dc92bf76. No production update has been forced.

## Gotchas

- „Hilfe & Kontakt“ is on for everyone now (the help page is published).
- The „Nutzungsdaten“ row and its page exist only when the build has an analytics key; without one More has no „Nutzungsdaten“ row. Production has one: the production web bundle carries a PostHog project key, and the store builds get it from the `release` environment secret (checked 2026-11-01). The e2e and verify-snacklist builds carry the stand-in key, so the switch shows there too.
- More is reachable only in a household (a user without one lands on the welcome screen).
- A plain launch, like users' builds since 2026-11-22, has two tabs and no „Einkauf starten“. `VH_FLAGS_FULL=0` builds the flag-off More (what the e2e specs see without flags): two tabs, no „Einkauf starten“, the household's name row and „Leute einladen“ after „Konto“, and „Feedback senden“ opening the form instead of „Feedback & Ideen“; `/more/feedback` then lands on `/more`. `VH_FLAGS_OFF=<flag>[,<flag>]` leaves out only those flags.
- The Premium row has no hint any more (job 85): neither „Freigeschaltet“ nor „Siri und KI-Assistenten“.
- On the users' build More reads, top to bottom (driven 2026-11-28 on 15145842 (vmaint-20261128, `journeys/more-help.mjs`, DE and EN); household rows' absence seen live; „Einkauf starten“ gone since 2026-11-22, seen live on job/401-hp2-flags-off): Konto, „Snacklist Premium“ (only when the household or the account itself has Premium), Zugänge (since job 500 „Integrationen & Zugänge“, widget tests only, not yet driven), Einstellungen, Benachrichtigungen & Erinnerungen, Nutzungsdaten, Tipps, Feedback & Ideen, Hilfe & Kontakt, Impressum, Datenschutzerklärung, Nutzungsbedingungen, Lizenzen, Abmelden (the iPhone app adds „Lizenzvertrag von Apple (EULA)“ before Lizenzen); no „Rechtliches“ heading, no household or join row.
- The tabs are role `tab` on the phone's bar and on the rail alike (driven 2026-11-13 at 390 and 1366 px). Use `openTab`.
- Pages open by deep link: back goes to the More list, not out of the app.
- Opening snacklist.app pages stays external everywhere; never an in-app browser. Real site pages are not reachable offline; stub them.
- Debug builds and users in the tester group `internal` see „Testfehler senden“ and, while usage data is on, „Installations-ID kopieren: {id}“ / "Copy installation ID: {id}" below the version line, with no long press and no „Interne Installation“ line (removed in job 337); test accounts and the RevenueCat tester household (App Review) are internal for analytics but see neither in a release build, so a plain drive shows none (job 337 review 0). Not for copy.
- Wide More page: no title or app bar, the left pane has the invisible „Mehr“ heading (job 474); language page adds a back button next to its title.
- More has no section headings since job 203 (until then „Rechtliches“ / "Legal" stood above the legal rows). „Nutzungsdaten“ (the usage-data switch) and „Datenschutzerklärung“ (the policy) are different rows: the first is a setting, the second the legal text.
