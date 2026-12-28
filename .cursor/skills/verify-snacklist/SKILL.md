---
name: verify-snacklist
description: "Drive the real Snacklist app (the Flutter web release build in Chromium via Playwright) against this checkout's local Supabase stack with a seeded demo household, and prove behavior with screenshots, ARIA snapshots, video and database state. Use before claiming a Snacklist feature works, to reproduce a bug, to capture PR evidence, or to look up what the app does today (features/, and features/FEATURES-FOR-WRITERS.md for copy). Also when a scripts/verify.sh gate fails: how to read its verdict line, and the recipes for failures seen before (recipes/)."
---

# Verify Snacklist

The surface is the web build users get at app.snacklist.app and app.hummlist.com: release mode, production defines, wasm, served under the production CSP. It runs against your checkout's own Supabase stack and is driven by Playwright from `e2e/node_modules`. Everything a user can do is mapped in [`features/`](features/README.md), one file per feature. Read the matching file before you drive.

Other surfaces:

| Surface | Drivable here | How |
| --- | --- | --- |
| iOS, Android apps | No simulators or emulators on the build boxes | The Linux desktop debug app through `scripts/fg` (verify-family-groceries skill, `FG_SURFACE=linux`). Native-only behavior (microphone, Siri intents, store purchases, keyboards) stays unverified |
| Siri | Server side only | `POST /functions/v1/voice` with a Siri key, as `e2e/tests/voice.spec.ts` does (`features/siri.md`) |
| Alexa | Server side only | Signed requests through `scripts/alexa-say.sh` and `e2e/tests/alexa-helpers.ts` (`features/alexa.md`) |
| MCP / AI assistants | Yes, over HTTP | Local `/functions/v1/mcp` with an access key or OAuth (`e2e/tests/mcp-helpers.ts`, `features/ai-assistants.md`) |

Drive Siri, Alexa and MCP only against a local test household. Never against the hosted project or a real user's household.

One instance per checkout: the ports come from your `supabase/config.toml` port block (`<prefix>21` API, `<prefix>81` web). Two checkouts with different blocks run side by side. Never drive another checkout's instance.

## Maintaining the map

For a full [pstack maintenance pass](https://github.com/cursor/plugins/blob/main/pstack/skills/maintain-verification-skill/SKILL.md), compare the index with the feature files and review each against its source. Check recent changes for missing entry points. Keep a scratch record per feature with the source, route, expected result, observed result and evidence path.

Use one isolated stack and drive serially. Run doctor before the first drive and after a failure, including when calling Node directly. Restore changed switches and dispose of browsers in a finally block. Reseed with `launch.sh --fresh` after destructive journeys or uncertain state. Run doctor again. Keep each run’s evidence outside the checkout and verify the files after cleanup.

A missing journey (exit 3) needs a manual drive or another test. Record the attempted route and missing prerequisite for unreachable features. Report product failures separately. Re-run repaired helpers against the app. Incomplete coverage means blocked, with no PR.

## Coverage runner

Run from the root of a disposable checkout. The index check needs Python 3 only. The lint gate runs it and its regression tests on PRs. Every feature needs an index link, a file and an entry in `CASES` in [verify_coverage.py](helpers/verify_coverage.py). Update those together. Files shared between features run once.

```bash
h=.cursor/skills/verify-snacklist/helpers
"$h/verify_coverage.py" --check
python3 -B "$h/test_verify_coverage.py"
# Full local automated pass with a dedicated, stopped Supabase project
"$h/verify_coverage.py" --local --site --e2e
# Focused gate rerun
"$h/verify_coverage.py" --e2e --spec alexa --spec alexa-en
```

- `--local` checks the pinned Flutter SDK, installs locked dependencies, runs focused Flutter tests and verifies generated app icons.
- `--site` installs the site and browser check dependencies, tests the report form and local proxy, and builds the waitlist stage. The preview API also gets `SITE_STAGE=waitlist`. This replaces the local site output. Install the matching Playwright Chromium beforehand.
- `--e2e` uses the repository gate, its machine-wide lock and a serial Playwright worker. Reserve a unique project ID and port block in the disposable checkout before starting. Never use another checkout’s stack. The runner stops the stack after the gate. Retain the report locally because logs, captured screens and traces can contain fixture data.
- `--journeys` runs separately on the release build you launched. It replaces the existing seed for each journey. Use only a disposable instance with no concurrent writers. Always clean up, including after failure.

```bash
(
  set -e
  h=.cursor/skills/verify-snacklist/helpers
  trap '"$h/cleanup.sh"' EXIT
  "$h/launch.sh"
  "$h/verify_coverage.py" --journeys quick-add lists-and-claims tick-and-undo offline learned-order
)
```

Each execution prints a new directory under `VH_EVIDENCE_DIR` or `~/snacklist-evidence`. Open `report.md` there. Each link identifies the layer and its evidence. A failed, flaky, skipped or blocked check returns nonzero. A feature outside the requested checks stays **NOT RUN**. A Flutter test, a simulated payment or an HTTP voice request proves only that layer. Check the remaining device requirements in the report. An interrupted run is incomplete even if its earlier rows passed.

For native checks use `scripts/verify.sh --only ios` on macOS and `scripts/verify.sh --only android` with the Android SDK. The first runs simulator tests, the second builds an APK and runs JVM tests. The StoreKit gate is separate. Record the device, OS and result with the report. Run physical-device recipes separately for actual voice, delivery and store prompts.

## Launch

```bash
.cursor/skills/verify-snacklist/helpers/launch.sh                      # demo-familie (German)
.cursor/skills/verify-snacklist/helpers/launch.sh --scenario demo-family-en --fresh   # English household
```

Use a dedicated project ID and port block in a disposable checkout. Launch refuses the shared 543xx block. On macOS, install `flock` and use the system `lsof` and `ps`. Linux uses `ss` and `ps`.

Market, independent lists and hidden categories are permanent. The release ledger retains historical flags. A flag in the ledger does not prove that the current app still reads it. Older journeys for household switching, visible categories, trip mode or previous add sheets are historical references.

Repeated launches reuse the build and seed when possible.

1. It starts the stack (`supabase start`, which applies every migration to an empty database) unless it already runs, and turns on the server switches production has on for everyone (`VH_USER_SWITCHES` in `helpers/env.sh`: `public_api`, `unified_keys` and, since 2026-11-24, `integration_lock`, so AI assistants and the API need the member's own Premium, which the seeded members do not have: Integrationen & Zugänge shows the Premium card and „Pausiert“; the migrations seed every switch off). A journey that turns one off for a control puts it back (`unified-keys.mjs` and `api-lists-stores.mjs` turn `integration_lock` off for their run, as a member with Premium of their own has it).
2. It builds the release web app when `app/` or the Flutter version in the root `.fvmrc` changed. It refuses to build with any other Flutter version, as the gates do: `scripts/lib.sh` puts `FLUTTER_DIR` first on PATH, else `~/flutter-<that version>` when it exists, else `~/flutter`. The build takes about 80 s; a rerun with no change takes about 5 s.
3. It serves the build on `http://127.0.0.1:<prefix>81` with `e2e/serve.mjs`.
4. It seeds the scenario with `scripts/fg seed`.
5. It signs the first member in through the login screen, reopens the app, and checks that the add field has focus and a seeded item shows.

The ready signal is the last line: `READY http://127.0.0.1:<prefix>81 run=<run>`. A failure exits non-zero and names the log to read.

`--fresh` replaces the seeded run. `--rebuild` forces the build. State lives in `~/.cache/verify-snacklist/<prefix>/`: `instance.json`, the `fg/runs/<run>.json` credentials (mode 600; never paste them) and the build and serve logs.

Google sign-in uses a fake client ID. The verification build sends PostHog requests to the e2e stand-in at `https://posthog.invalid`. The build sets `FLAGS_ON` from the full rollouts in `releases/flags.json`. `VH_FLAGS_FULL=0` (exactly `0`) leaves them all out, for the flag-off screens a new install shows before PostHog's first answer and the e2e specs test; `VH_FLAGS_OFF=<flag>[,<flag>]` leaves out only those, to compare one flag against the users' build (export either for `doctor.sh` and `drive.sh` too). To build with more defines, set `VH_DEFINES` to space-separated `NAME=value` pairs for `launch.sh`, for example `VH_DEFINES="FLAGS_ON=hide-categories LEGAL_DRAFTS=true"` (its `FLAGS_ON` adds to the full-rollout flags). `FLAGS_ON` turns PostHog feature flags on in a build that cannot reach PostHog (docs/ANALYTICS.md, "Feature flags"). The build stamp includes them, so the next plain `launch.sh` rebuilds without them. Export the same `VH_DEFINES` for `doctor.sh` and `drive.sh` too: without it they call the build stale and `drive.sh` stops with "doctor fails".

Teardown is `helpers/cleanup.sh` (see Cleanup).

## Doctor

```bash
.cursor/skills/verify-snacklist/helpers/doctor.sh
```

Read-only. It prints one line per check, `ok` or `FAIL ... -> <fix>`:

- The instance record exists.
- The stack is up and the applied migration versions match the filenames in `supabase/migrations`, including when the counts match but the versions differ.
- The server switches users have (`VH_USER_SWITCHES`) are on.
- The functions answer `/health`.
- The process on the web port is the server `launch.sh` started.
- The build matches `app/` at HEAD plus local edits.
- The app and its `FontManifest.json` are served.
- The run has credentials.
- The first member signs in and belongs to the seeded list. Membership in other lists is allowed.

It exits 0 only when every check passes. Run it first, and whenever a drive fails strangely. `drive.sh` runs it too.

## Drive

```bash
.cursor/skills/verify-snacklist/helpers/drive.sh quick-add            # a scripted journey: PASS or FAIL: <reason>
.cursor/skills/verify-snacklist/helpers/drive.sh quick-add --lang en
.cursor/skills/verify-snacklist/helpers/drive.sh live-sync            # no dedicated journey (exit 3). Use lists-and-claims for live claim sync
```

A journey is `journeys/<feature-id>.mjs`, a plain Node script on `helpers/lib.mjs`. To prove a feature without a journey, write one: copy `journeys/quick-add.mjs` and follow the steps of `features/<id>.md`. Commit it only if it is reusable. Building blocks from `helpers/lib.mjs`:

| Helper | Does |
| --- | --- |
| `instance()`, `member(inst, 'mia')` | The launched instance and a seeded member (`email`, `password`, `id`, `householdId`) |
| `openApp(inst, { lang, locale, viewport, dpr, dark, videoDir })` | A fresh Chromium context on the build: `de-DE` or `en-US` locale (`locale: 'de-AT'` sets the region, which the store chips read), 390×844 at DPR 2 by default. Returns `{ browser, context, page, L, errors }` |
| `L(key, params)` / `labels(lang)` | UI text from `app/l10n/app_<lang>.arb` by key, so one script runs in both languages |
| `flagOn(key)` | Whether the build has a PostHog flag on: the full-rollout flags of `releases/flags.json` with `VH_FLAGS_FULL`, `VH_FLAGS_OFF` and `VH_DEFINES`' `FLAGS_ON` applied, as `launch.sh` built it. For a journey that checks the flag-on or the flag-off screen by itself |
| `signIn(page, L, user)` | The login screen with email and password, declines the analytics question, dismisses the „Erste Schritte“ card |
| `addField`, `addSheet`, `itemRow(page, name)`, `openTab(page, L, 'tabMore')`, `headingAbove(page, row)` | Stable handles: the textbox „Was brauchst du?“, the `add-sheet` semantics identifier, a row by item name, the tabs, the category heading above a row |
| `typeInto(field, text, { perKey })` | Focus, then insert (synthetic key events drop umlauts) |
| `foldRecentlyUsed(page, L)` | Folds „Zuletzt verwendet“ when it is open, as it starts on the users' build (`recently-used-open`): it wheels to the section first (below a few open rows the list has not built it yet) and back to the top after; false when there is nothing to fold. A journey that scrolls to the list's end calls it first, or the open section's rows push the summary block and the store sections out of the rows the list builds |
| List picker | Click the button named for the list, then the button named by `L('flatListInfo', { name })` to manage it. See `journeys/lists-and-claims.mjs`. |
| `apiAs(inst, user)` | supabase-js signed in as the member: the second view of stored state |
| `capture(page, dir, name)`, `logger(dir)` | PNG + ARIA snapshot, a timestamped journey log |

Find widgets by role and accessible name, never by coordinates. Semantics are on in the web build. A row's name is the item name, then the quantity. More's rows are named by their label alone (job 85: no hints). `helpers/lib.mjs` also has `reveal` (like the one in `e2e/tests/helpers.ts`: wheel a lazily built row fully into view, above the add bar and the tabs). Use it before clicking a row by position: Flutter keeps semantics nodes for rows below the screen, so Playwright calls them visible, and a click there lands on whatever is drawn at that spot. The richer TypeScript helpers (`tick`, `putBack`, `openEdit`, `openMore`, `actionSnackBar`, `cutOff`, `finger`) are in `e2e/tests/helpers.ts`. A feature's existing specs run with `scripts/verify.sh --only e2e -- tests/<spec>`. That is the e2e build under `/tmp/fg-e2e.lock`, not this instance.

Local Playwright here is one browser per journey. When you run the e2e suite yourself, use `flock /tmp/fg-e2e.lock` and `--workers=1`. Around `helpers/launch.sh` use `flock -o /tmp/fg-e2e.lock`: without `-o` the web server it leaves running inherits the lock and every other job's e2e waits until it stops (job 73).

## Evidence

`drive.sh` writes to `$VH_EVIDENCE_DIR/<run>/<feature-id>-<HHMMSS>/` (default `~/snacklist-evidence`; set `VH_EVIDENCE_DIR=/workspace/hummlist/research/<job>/evidence` on the Hetzner runner so the box gets a copy). The directory holds:

- `journey.log`, with UTC timestamps, the rows offered and the database row as JSON.
- `NN-<step>.png` and `.aria.txt` before and after each action, plus `99-failure.png` on a failure.
- The context's WebM video.

Proof standards:

- Drive the user path: the field, the row, the menu. Use the API (`apiAs`, `scripts/fg db query --write`) only to set up preconditions.
- Capture the action and the resulting state, not only the final screen.
- Check side effects with a second, read-only view: `apiAs` for rows, a second context for sync, Mailpit (`mailpitUrl` in `instance.json`) for mail.
- Name the entry point you proved. Report a skipped one as skipped.
- For a PR, copy the PNGs you embed to `docs/screenshots/<job>/`. The run directory stays where it is.
- A PR's screenshots never show a whole access key: the dialog that shows a new `fgp_…` key once is captured only blurred, or after „Fertig“ (the list shows its last four characters). gitleaks does not read text in images, and the repo is public.

## Cleanup

```bash
.cursor/skills/verify-snacklist/helpers/cleanup.sh                 # run torn down, server stopped, stack stopped if launch.sh started it
.cursor/skills/verify-snacklist/helpers/cleanup.sh --keep-stack    # leave the stack up (it was yours already, or you go on)
.cursor/skills/verify-snacklist/helpers/cleanup.sh --purge-build   # also delete app/build/verify-snacklist-web (about 75 MB)
```

Cleanup does these things:

- It tears the seeded run down with `fg teardown`, which proves every leftover count is 0.
- It stops the web server by its recorded pid and command line, never by name.
- It stops the Supabase stack only if `instance.json` says `launch.sh` started it. Only your project id is stopped.
- It removes `instance.json`.

After `--keep-stack` the record is gone, so a later `cleanup.sh` no longer stops the stack: stop it yourself with `supabase stop --no-backup` from the repo root (your project only) when you are done.

It never touches `$VH_EVIDENCE_DIR`. Its last line names the evidence dir and how many files it holds.

## Gates

Driving the app proves a behavior. The gates decide whether a change may land: `scripts/verify.sh` runs the same `scripts/gates/<gate>.sh` scripts as CI. Neither stands in for the other. A journey that passes says nothing about a red gate, a green gate is not evidence that a feature works, and nothing else you can show (screenshots, a smaller diff, a review score) offsets a failed gate.

The loop after an edit:

1. Run the gates the change can break: `scripts/verify.sh --only lint,flutter` (comma-separated), one spec with `--only e2e -- tests/<spec>.spec.ts`. Before pushing, run `scripts/verify.sh` whole.
2. Read the last line. It is `[verify] passed: <gates>` or `[verify] FAILED: <gate> (exit <n>) after <s> s; its output: <file>`. The file holds that run's whole output: open it instead of running the gate again to see the error.
3. `seen before? <recipe>` on that line names a file in [`recipes/`](recipes/README.md): a failure that came back across jobs and whose cause is known. Run the recipe's Condition. The gate has failed either way; the recipe says where its verdict comes from instead.
4. `flake: <gate> had the other result (pass|fail) on this same tree at <time>` means the files git does not ignore are the same, so they are not the cause. Find what differs outside them (`docs/CI.md`, "The local loop", lists the causes found so far) and write it into the PR. A rerun that passes is a second observation, not a fix.
5. `<gate> has failed 3 runs in a row on this branch` means stop patching. Write down what the fixes assumed and test that assumption before a fourth.
6. Take a claim about gate time or flakiness from `scripts/verify.sh --history [<date>]`, which reads the ledger of every local gate run.

Never make a gate pass by skipping, loosening or deleting what it checks. No recipe does any of the three.

## Helpers

| Script | Invocation |
| --- | --- |
| `helpers/launch.sh` | `launch.sh [--scenario <name>] [--fresh] [--rebuild]`, ends with `READY <url> run=<run>` |
| `helpers/doctor.sh` | `doctor.sh`, exit 0 when healthy |
| `helpers/drive.sh` | `drive.sh <feature-id> [journey args]`, no id lists the ids |
| `helpers/cleanup.sh` | `cleanup.sh [--keep-stack] [--purge-build]` |
| `helpers/env.sh` | `source` it to get `VH_*` and fg's `FG_*` for this instance (then `scripts/fg db query "..." --as <run>:mia` works) |
| `helpers/lib.mjs` | `import { ... } from '<repo>/.cursor/skills/verify-snacklist/helpers/lib.mjs'` in a journey or clip script |
| `journeys/lists-and-claims.mjs` | `helpers/drive.sh lists-and-claims` on a fresh German `demo-familie`. Checks the picker and management page, then watches Mia claim and release Nudeln from Noah’s open browser. Reseed after interruption. |
| `journeys/quick-add.mjs` | `drive.sh quick-add [--lang en] [--prefix Joghu]`: the item it adds stays on the list, so a second run on the same seed needs another `--prefix` (in English "Mozza" after the default "Ched") or `launch.sh --fresh` |
| `journeys/catalog-language.mjs` | `cd .cursor/skills/verify-snacklist && node journeys/catalog-language.mjs <evidence dir>` on `demo-familie`, plain launch (quick-add `qa-device-catalog`, language, classifier `cl-english`, job 470): German "mil" offers „Milch“; Mehr › Einstellungen › Sprache switched to English without a reload; "mil" offers "Milk" and no German term, "tomat" "Tomatoes", "peanut butt" "Peanut butter"; adds eggplant, nappies and peanut butter in English and checks their aisle in the database. It leaves the app on English and those three items on the list: `launch.sh --fresh` before another German drive |
| `journeys/add-ae2.mjs` | `cd .cursor/skills/verify-snacklist && node journeys/add-ae2.mjs <evidence dir> [--lang en] [--dark]` on `demo-familie` (de) or `demo-family-en` (en), on a plain launch (the users' build; `add-ae2-list-peeks` is full since 2026-11-29, Peter ADD-ALL-1129; it refuses a build without the flag) (quick-add `qa-ae2-peeks`, jobs 490, 498 and 501): the list and top bar above the open sheet with no scrim, adds marked „Neu“ in their place until the sheet closes, a seeded open item typed again: its outlined list row named with the hint „… ist schon auf der Liste …“ and no hint on the sheet, no merge or tick row and the `+` row first right under the sheet's top, the outlined row between the bar and the sheet, Enter adding a second row (the first keeps its Menge), a tap on the outlined row ticking it with the sheet open, a hold opening its edit sheet, a tap on the list closing the sheet without a tick, a wheel scrolling the list with the sheet open, an add sorted below the sheet scrolled between the bar and the sheet, and at 200 % text (at 390x844 and at 375x667) the outlined row with its hint above the sheet and the `+` row whole in it, and at 375x667 a long name's row ending above the sheet; nine checks. Resets its items before and after, so it reruns on the same seed |
| `journeys/tick-and-undo.mjs` | `drive.sh tick-and-undo [--lang en] [--item Butter]` verifies the Undo snackbar, its timeout and restoring an item from Recently used. |
| `journeys/ai-assistants.mjs` | `drive.sh ai-assistants [--lang en]`: a connected app's row (device, dates), with `integration_lock` on (a plain launch) the card „Teil von Snacklist Premium“ and the row's „Pausiert: braucht Snacklist Premium“ (none with it off), the MCP section's top („MCP-Server“, the bold „Schlüssel für „<Haushalt>““, „Für KI-Assistenten“; the same with the switch `unified_keys` on or off since job 500) and the details sheet |
| `journeys/ai-consent-cimd.mjs` | `cd .cursor/skills/verify-snacklist && node journeys/ai-consent-cimd.mjs <evidence dir> [--lang en] [--seed-document]` (ai-assistants, job 94): an MCP 2026-07-28 sign-in with Claude's Client ID Metadata Document, the consent page naming „Claude“, Erlauben, the row on Integrationen & Zugänge; deletes the client afterwards. It fetches the real document over the internet; `--seed-document` maps the repo's copy instead, for a box whose DNS gives claude.ai a non-public address |
| `journeys/premium.mjs` | `drive.sh premium` on `demo-familie` (job 185; German only): Mia's own yearly plan through the webhook with her user id as App User ID; the Mehr row and status live in both of her households (it creates „Mias WG“), none for Noah (second browser and his API view), EXPIRATION removes it live, an item added and ticked after the lapse, RENEWAL brings it back; deletes the purchase and the second household afterwards |
| `journeys/premium-beta-lifetime.mjs` | `cd .cursor/skills/verify-snacklist && node journeys/premium-beta-lifetime.mjs <evidence dir>` on `demo-familie`, plain launch (premium `prem-beta-lifetime`, job 371): RevenueCat's promotional grant on Mia's own customer until 2100 through the server's real sync; with the integration lock on the API refuses Mia before the grant and serves her after it, Noah stays refused and sees nothing; Mia's Premium page shows the beta-lifetime line, a tester grant on the household shows Noah the tester line and „Diese Freischaltung gilt für euren Haushalt …“ (Mia's page has no such note). Undoes everything |
| `journeys/english-sweep.mjs` | `node .cursor/skills/verify-snacklist/journeys/english-sweep.mjs <evidence dir> [--dark]` on `demo-family-en` with `VH_FLAGS_FULL=0` scans English screens for German words. |
| `journeys/display-name.mjs` | `drive.sh display-name [--lang en] [--dark]` on `demo-familie`, plain launch; the joiner goes through JH2's „Konto erstellen“ sheet and joins without „Haushalt beitreten“ (job 297): a new e-mail sign-up (empty name step, „Weiter“ off, saved trimmed), a `full_name` sign-up (prefilled, „Ja, das bin ich“, then a later `full_name` in SQL keeps it), a joiner from Mia's invite (`/your-name?invite=`, then the join), and Noah with his e-mail prefix set in SQL (asked once, „Jetzt nicht“ over a reload, Konto › Dein Name saved, the sheet at 200 %). It leaves Noah named „Noah“ and three new accounts, one of them in Familie Brandt |
| `journeys/new-household-empty-name.mjs` | `cd .cursor/skills/verify-snacklist && node journeys/new-household-empty-name.mjs <evidence dir> [--lang en] [--height 560] [--reduced-motion]` on `demo-familie` (household-invites `switcher`): „Neuer Haushalt“ with an empty name scrolls (or jumps) back to the field, shows the error once under it, and makes no household |
| `journeys/household-join-paths.mjs` | `cd .cursor/skills/verify-snacklist && node journeys/household-join-paths.mjs <evidence dir> [--lang en]` on `demo-familie` (household-invites, job 206): Mia makes Nachbarn, Verein and Oma with an invite each; Ida's sheet „Mit Code beitreten“ opens `/join` and Abbrechen returns to the list, More has no join row from top to end, `/more/join` lands on `/join`, a typed code and a `/join/<code>` link join; Noah signed out opens a link, signs in, joins. Rerunnable: it deletes Mia's three households first. Plain launch: a typed code still needs „Haushalt beitreten“, a link joins without it (JH2), and a flag-off build's step is tapped when it comes |
| `journeys/input-stable-rows.mjs` | `cd .cursor/skills/verify-snacklist && node journeys/input-stable-rows.mjs <evidence dir> [--expect on\|off]` on `demo-familie`, launched with `VH_FLAGS_OFF=on-device-catalog` for `on` (with on-device-catalog on, as users have it, the server's answer changes no row, so the control fails by design), `VH_FLAGS_FULL=0` for `off` (quick-add `qa-stable-rows`, job 272): holds the server's suggestions and the adds' writes back 2.5 s, types „Kefir“ a key every 30 ms and checks the typed row (on: „Kefir“, off: „K“, the old bug) and what its tap adds, where the add sorts before the server has it, and (on) that it lands at „Wochenmarkt“, the store set up for Vollmilch and Butter; then (on) a finger held on a row while the answer arrives, and the same answer without a finger as the control. Removes what it added |
| `journeys/on-device-catalog.mjs` | `cd .cursor/skills/verify-snacklist && node journeys/on-device-catalog.mjs <evidence dir> [--expect on\|off]` on `demo-familie`, launched with `VH_DEFINES="ADD_SHEET_TIMING=true"` for `on`, plus `VH_FLAGS_FULL=0` for `off` (with only on-device-catalog off, input-stable-rows still holds the device's rows) (quick-add `qa-device-catalog`, job 274): adds two bought items for the history, waits for the household index, holds the server's suggestions, parsing and writes back 2.5 s, and types five lines (history, catalogue prefixes, a brand line, a quantity line) a key every 150 ms and every 30 ms: on, after each key the rows equal `suggest_entries` asked through the API and the held answer changes none of them; a tap on „Erdbeere, Aus dem Katalog“ adds it; with the requests aborted the rows still come. Off, the rows before the answer are not the server's. Keeps the `[add-sheet timing]` lines in `timing.log`; removes what it added |
| `journeys/add-feedback-list.mjs` | `cd .cursor/skills/verify-snacklist && node journeys/add-feedback-list.mjs <evidence dir> [--lang en]` on `demo-familie` or `demo-family-en`, launched with `VH_FLAGS_OFF=add-sheet-compact,hide-categories` (the sheet before AS1; a plain launch fails by design, since users have the compact sheet without categories) (quick-add `qa-feedback-list`, `qa-added-details`, `qa-loading`, job 276): the list without headings behind the open sheet, the load line with the server held back 1.5 s, an add landing under „Gerade hinzugefügt“ with its details in the sheet, Menge saved after the pause, Marke saved by an immediate close, the glide back and the add under its category |
| `journeys/add-feedback-glide.mjs` | `cd .cursor/skills/verify-snacklist && node journeys/add-feedback-glide.mjs <evidence dir> [--lang en]` on `demo-familie`, plain launch (quick-add `qa-feedback-list`, job 276): the list's glide behind the opening and closing sheet frame by frame on Playwright's clock, `open-<ms>.png`, `close-<ms>.png` and a contact strip per motion (needs ffmpeg); removes its Kefir |
| `journeys/classifier-homographs.mjs` | Historical checks. The visible category mode is retired. See [categories](features/categories.md) for the current proof. |
| `journeys/classifier-homographs-dup-hint.mjs` | `cd .cursor/skills/verify-snacklist && node journeys/classifier-homographs-dup-hint.mjs <evidence dir>` on a fresh `demo-familie`, plain launch (classifier `cl-homographs`, job 282 review 0): the duplicate hint does not join homographs: Schäufele next to Schaufel gets none; a „Bier“ renamed to „beer“ is not Beeren, and „Bier“ next to it gets the hint (the control). On the users' build the hint is the merge row while typing (`add-match-rows`), and it PASSES there since #748 (the app reads homographs as the server does; a build from before it offers „Zusammenführen, 2× Schaufel“); with `VH_FLAGS_OFF=add-sheet-compact,add-match-rows`, the note after Enter; with `VH_DEFINES="FLAGS_ON=add-ae2-list-peeks"`, the outlined list row and its „… ist schon auf der Liste …“ |
| `journeys/report-content.mjs` | `cd .cursor/skills/verify-snacklist && node journeys/report-content.mjs <evidence dir> [--fb4] [--screenshot] [--csam] [--clear] [--lang en] [--item <name>]` on `demo-familie`, on a plain launch (`report-content-entry` is full for everyone since 2026-11-29, Peter E4-A, #803) for `--fb4`/`--screenshot`, plus `VH_FLAGS_OFF=feedback-fb4` without `--fb4` (report-content `rc-app`, job 281): More's subtitle, „Inhalt melden“ in the hub or the sheet, the empty form's errors, an item picked, the prefilled e-mail, with `--screenshot` the screen before More covered with „Verdecken“, the send and its number (`REF M-…`), „Fertig“ back where it started. Each run stores a report (5 per user per hour) |
| `journeys/more-help.mjs` | `drive.sh more-help [--lang en]`, plain launch: every row from Konto to Abmelden in order, so an unknown row fails (a Premium row allowed; „Benachrichtigungen & Erinnerungen“ after Einstellungen on every build since job 479), no Apple EULA row on the web, the help and legal rows' snacklist.app URLs (DE `/support`, `/impressum`, `/datenschutz`, `/nutzungsbedingungen`; EN `/en/...`, `/en/terms`; the site is stubbed) and the version line from `app/pubspec.yaml`; then „Benachrichtigungen & Erinnerungen“ opens `/more/notifications` with the name switch and no push section (none on the web, whatever the push flags). Read-only |
| `journeys/sign-in.mjs` | `drive.sh sign-in [--lang en]`, plain launch: „Abmelden“ in Mehr ends on `/start` (still there 2 s later) with „Los geht's“, „Ich habe schon ein Konto“ and the Impressum and Datenschutz links; „Ich habe schon ein Konto“ opens `/login` with „Neu bei Snacklist? Los geht's“, which goes back to `/start`; `/more/invites` signed out opens `/login?next=...` with that button, which goes to `/start?next=...`. Logs the localStorage keys a sign-out removes (job 486). Signs the first member out |
| `journeys/tips.mjs` | `drive.sh tips [--lang en] [--dark]`: More › Tipps, then a hint on the list 10 s after a start, its X and the note, and no new hint within 15 s of a reload (at most one per 24 h) |
| `journeys/tips-first-shop.mjs` | `cd .cursor/skills/verify-snacklist && node journeys/tips-first-shop.mjs <evidence dir> [--lang en]` after `launch.sh --fresh` (tips `checklist`, job 204): Mia's one tick and Noah's one saved edit each do „Einmal einkaufen“ with items still open |
| `journeys/account-deletion.mjs` | `drive.sh account-deletion [--lang en] [--dialog premium\|none]`: the Konto page's email copy button and the clipboard; with `--dialog`, whether „Konto löschen“ shows the Premium warning (then cancels) |
| `journeys/edit-item.mjs` | `drive.sh edit-item [--from Apfelsaft] [--to Mineralwasser]`, or `--to Semmeln --onto Brötchen` for the synonym case, each on a fresh `demo-familie` (on `demo-family-en`: `--lang en --from "Apple juice" --to "Sparkling water"`): a rename onto an open item merges, „Zusammengeführt“, Rückgängig; with `--onto` (a synonym) nothing merges and the duplicate hint shows |
| `journeys/offline.mjs` | `drive.sh offline [--lines "zwei Gurken\|two lemons"]`: lines added offline get the same name and Menge as online |
| `journeys/cold-start-offline.mjs` | `node journeys/cold-start-offline.mjs <dir> [--os-none stays\|flips] [--slow-channel 3000] [--airplane] [--wait s] [--starts n]`: signs in, closes the tab, opens the app again in the same profile and fails if „Offline“ shows in any 50 ms poll (`--airplane`: unless it shows within 2 s). `--os-none` makes `navigator.onLine` false while the stack answers, as iOS's path monitor says none (job 325) |
| `journeys/add-sheet-compact.mjs` | Historical checks. The visible category mode is retired. See [categories](features/categories.md) for the current proof. |
| `journeys/add-match-rows.mjs` | `cd .cursor/skills/verify-snacklist && node journeys/add-match-rows.mjs <evidence dir> [--lang en]` on `demo-familie`, plain launch (`add-match-rows` and `add-sheet-compact` are full since 2026-11-25) (quick-add `qa-match-rows`, job 324): typing what is on the list shows the merge, tick-off and back-on-the-list rows above the + row, each one tap and checked in the database; Enter next to an open match adds a separate item; „Milch“ never offers „Hafermilch“ |
| `journeys/theme-rd1.mjs` | Run on `demo-familie` to capture the list, Undo snackbar, switcher, add sheet, More, settings and stores. |
| `journeys/learned-order.mjs` | `drive.sh learned-order` on `demo-familie` checks placement controls, runs detection manually after five ticks, compares the order and checks that the settings switch starts on. Reseed afterwards. |
| `journeys/store-apps.mjs` | `drive.sh store-apps [--expect on\|off]` on `demo-familie` (German only); `--expect on` (the default where the build has the flag) on a plain launch (`open-store-app` is full since 2026-11-25), `off` after `VH_FLAGS_OFF=open-store-app` (store-apps): „Laden hinzufügen“ offers REWE after „Re“, „Lidl am Markt“ asks „Ist das Lidl (Deutschland)?“, „Ja“ matches it on the server, the details' App card and the list header's key (with Butter moved there) open the Play page, the tip goes after the first tap; off, none of it. Deletes the stores it made |
| `journeys/store-done.mjs` | `cd .cursor/skills/verify-snacklist && node journeys/store-done.mjs <evidence dir>` on a fresh `demo-familie`, plain launch (`open-store-app` is full since 2026-11-25) (store-apps `sa-done-card`, job 399): Noah's items at „Lidl am Markt“ (linked to Lidl) and an unlinked „Hofladen“; Mia's last tick there shows „Lidl am Markt ist erledigt“ with „Lidl Plus öffnen“, Noah sees none, the unlinked store gets none, the card at 310 % text, X kept over a reload, back after a new item, closed offline stays closed. Deletes what it made |
| `journeys/onboarding-store-chains.mjs` | `cd .cursor/skills/verify-snacklist && node journeys/onboarding-store-chains.mjs <evidence dir> --scenario de\|unlisted\|at\|us [--lang en] [--dark]`, plain launch (`open-store-app` is full since 2026-11-25) (onboarding, job 321 OB1): the guided start's store step with the browser region's chains as chips and no hint lines; the stores the sign-up made are matched (an own one is not). Signs up a fresh user |
| `journeys/new-household-store-chains.mjs` | `cd .cursor/skills/verify-snacklist && node journeys/new-household-store-chains.mjs <evidence dir> [--locale de-AT]` on `demo-familie`, plain launch (household-invites, job 321): „Neuer Haushalt“ from the switcher offers the same region chips without the hints and makes the household with the tapped chains matched |
| `journeys/list-manage.mjs` | Historical checks. The visible category mode is retired. See [categories](features/categories.md) for the current proof. |
| `journeys/baumarkt.mjs` | `cd .cursor/skills/verify-snacklist && node journeys/baumarkt.mjs <evidence dir> [--lang en]` on a fresh `demo-familie` (it types Schrauben and friends; it fails if one is already on the list, for example after `item-icons.mjs`): the store „Baumarkt“ added under „Anpassen“, its seven categories (in the database; the list shows them as headings only with `hide-categories` off), DIY items in its section in walking order, Milch outside it |
| `journeys/item-icons.mjs` | `node .cursor/skills/verify-snacklist/journeys/item-icons.mjs <evidence dir> [--lang en] [--remote-revision n]` (stores-walk-order `sw-rows`): a mixed list's row icons in light and dark, then a newer remote icon table (one plain GET, no names) and its icon on a row; `--remote-revision 1` must FAIL. It first puts every open item away, so the seeded rows are gone afterwards: drive tick-and-undo, edit-item and the other journeys that need them before it, or `launch.sh --fresh` after it |
| `journeys/onboarding.mjs` | `drive.sh onboarding [--lang en] [--dark]` (needs no seeded household; signs up two fresh users; `--lang en` runs an `en-DE` browser, since the store step offers the region's chains and `en-US` has none): the start screen, every guided-start step, a reload resuming at the stores, the account, the name step („Wie sollen wir dich nennen?“), the household made from the answers, two invites, a second browser joining through the invite page's „Im Browser beitreten“, JH2's „Konto erstellen“ and its own name step, and „Jo ist beigetreten“ live, the list |
| `journeys/onboarding-t1.mjs` | `cd .cursor/skills/verify-snacklist && node journeys/onboarding-t1.mjs <evidence dir> [--lang en] [--reduced]` (onboarding, job 454): signed out through the usage question to „Mit wem“, then the slide between steps frame by frame on Playwright's paused clock (who → name, name → stores, Back), joined into strips; „Weiter“ leaves the name field unfocused, the new step's heading gets the focus, one „Weiter“ mid-slide; `--reduced` asks for reduced motion. Signs nobody up |
| `journeys/onboarding-dead-ends.mjs` | `cd .cursor/skills/verify-snacklist && node journeys/onboarding-dead-ends.mjs <evidence dir> [--lang en]` (onboarding, job 461): the name suggestion follows a kind changed on the way back, the name field stops at 80 characters (an emoji is cut whole), an own store typed without its check and an item typed without + are kept by „Weiter“; then signs up a fresh user and reads the household the setup made |
| `journeys/household-cap.mjs` | `node .cursor/skills/verify-snacklist/journeys/household-cap.mjs <evidence dir> [--lang en]` on `demo-familie` (household-invites `household-cap`): Ida in 20 households is refused joining Mia's „Nachbarn“ and a 21st household, stays in 20, and joins with the same invite once she has left one |
| `journeys/rate-snacklist.mjs` | `drive.sh rate-snacklist [--lang en]` on a fresh `demo-familie`: no „Snacklist bewerten“ row on the web, a whole list ticked off counts one trip in the device counters, putting one back takes that trip off the count again (`rating-triggers-v2`, full since 2026-11-25; with it off, ticking it again stays one trip), 10 s offline is no failure and 70 s is. It answers „Kaufst du gerade ein?“ with „Nein, nur abgehakt“ whenever it comes (the first tick; the no snoozes it for an hour). It ticks off every item and adds one, so drive it last or `launch.sh --fresh` after it |
| `journeys/hex-surfaces.mjs` | Historical checks. The visible category mode is retired. See [categories](features/categories.md) for the current proof. |
| `journeys/top-bar-and-name-dialog.mjs` | `node .cursor/skills/verify-snacklist/journeys/top-bar-and-name-dialog.mjs <evidence dir> [--lang en] [--dark] [--se]` on `demo-familie` (it needs Noah): the top bar synced, with a partner's new item and offline, then a store's rename dialog with and without a keyboard's height; logs the field-to-button gap; `--se` fails when the keyboard hides the field |
| `journeys/api-lists-stores.mjs` | `node .cursor/skills/verify-snacklist/journeys/api-lists-stores.mjs <evidence dir> [--lang en]` on `demo-familie` (job 345): switches the local `public_api` on if it is off and `integration_lock` off (both back after), makes a read-write API key, and through the API makes the list „Baumarkt“ and the store „Rewe“, sets the store's walk order, adds items there and ticks one; then the app shows the list in the switcher, the store's items in that order and the ticked item under „Zuletzt verwendet“, and `/v1/items/recent` and `/v1/suggestions` match it. Leaves the list and store behind: `launch.sh --fresh` after it |
| `journeys/unified-keys.mjs` | `cd .cursor/skills/verify-snacklist && node journeys/unified-keys.mjs <evidence dir> [--lang en]` on `demo-familie`, plain launch (`unified-keys` is full since 2026-11-23; it turns `integration_lock` off for the run) (ai-assistants `ai-unified-keys`, job 397): with `unified_keys` off and on Integrationen & Zugänge shows the same two sections (job 500): „MCP-Server“ and „API“, each opening with „Schlüssel für „<Haushalt>““, an MCP token made as an old build does under „MCP-Server“ without a scope, „Zugriffsschlüssel erstellen“ and „API-Schlüssel erstellen“; with the switch on a read-only key made with „API-Schlüssel erstellen“ lists under „API“, reads on MCP and gets the `insufficient_scope` tool error on `add_items`, the old token reads and writes on the API, the read-only key gets 403 there; with 18 filler keys (20 in all) both create buttons answer „Höchstens 20 aktive Zugriffsschlüssel. Widerrufe erst einen.“; revoked (it waits for the revoke's PATCH before it probes), 401. Restores the switches and revokes every key it made. Rewritten for job 500, PASS 2026-11-28 (German and English) |
| `journeys/theme-focus.mjs` | `cd .cursor/skills/verify-snacklist && node journeys/theme-focus.mjs <evidence dir> [--lang en] [--dark] [--stops N]` on `demo-familie`, plain launch (theme `theme-focus`, jobs 487 and 488): adds Supermarkt and Drogerie through the API, then Tabs through the guided start's stores step (own-store field open, signed out), the list, the add sheet with „Joghu“, Läden, Mehr and Einstellungen, N stops each (default 8), one PNG per stop. Fails when a stop's changed pixels reach more than 1 px past the control, a stop shows no cobalt or navy band at least 1.5 px wide, focus lands on a control not on screen, or the page logs errors; a caret-only stop is logged, a scrolled step shown, not measured |
| `journeys/tester-groups.mjs` | `node .cursor/skills/verify-snacklist/journeys/tester-groups.mjs <evidence dir>` on `demo-familie` (job 337): with the member's e-mail on a customer domain, a long press on More's version line unlocks nothing; the SQL puts the member in `internal` and `beta-de`, then More shows „Testfehler senden“, and after the analytics yes the flag request carries `is_internal` and `tester_groups`; the member's own RPC lists the groups and an insert as the member is refused. Restores the e-mail and drops the rows |

How-to clips (GIF for emails, MP4/WebM for the site) of the same build: [snacklist-howto-clips](../snacklist-howto-clips/SKILL.md).

## Gotchas

- `launch.sh` leaves the users' build in `app/build/web`, which the e2e config serves. A bare `cd e2e && npx playwright test` then runs the specs against flag-on screens they do not expect (vmaint-20261127: alexa.spec's new account landed on „Wie sollen wir dich nennen?“, not `/welcome`). Run specs with `scripts/verify.sh --only e2e -- tests/<spec>`, which builds the e2e app first.
- `flutter build web --output` leaves `assets/FontManifest.json` out and no text renders. `launch.sh` builds into `app/build/web` and copies it. A later e2e gate run in the same checkout rebuilds `app/build/web` with its own defines; the copy here stays.
- Clicking „Erste Schritte ausblenden“ (the checklist's X) takes focus from the add field. Test autofocus after a reload, as `ready.mjs` does.
- When checking that an item has disappeared, ignore its screen-reader announcement in the ARIA snapshot.
- A Flutter web textbox can expose the typed prefix while the painted field still shows its hint. Compare the PNG and ARIA snapshot. `quick-add` captures that state and refocuses once if the Clear input button is absent. A missing catalogue row after text entry still fails. Never repeat the add action to recover.
- Catalogue suggestions follow the app language since #761: German terms in German, English ones in English („mil“ → „Milch“, "mil" → "Milk"). A word both lists share, like "Ched" → "Cheddar", works in either.
- `fg` accepts port blocks 500 to 649. On the Hetzner runner `env.sh` sources `~/groceries-ops/env.hz` for PATH.
- A host whose `~/flutter` is older than CI's version makes `launch.sh` stop with "flutter on PATH is …, CI uses …". An older SDK would still build, but it rewrites `app/pubspec.lock` (so doctor never sees a matching build) and serves an app users don't get. Unpack the matching SDK as `~/flutter-<version>` (found without any variable) or somewhere of your own with `FLUTTER_DIR` set; never change a shared `~/flutter`.
- After a box reset Playwright's Chromium can be missing: `launch.sh` then stops at its sign-in check with "Executable doesn't exist at …/ms-playwright/…" while the stack and the server are up. Run `cd e2e && npx playwright install chromium`, then `launch.sh` again.
- `/join/<code>` is the static invite page (`app/web/join/`, served by `e2e/serve.mjs` as on Vercel), not the app: click „Im Browser beitreten“ / "Join in the browser" to reach the app with the invite.
- The local stack signs up without email confirmation, while the hosted project requires it (`features/sign-in.md`).
