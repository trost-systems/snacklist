# Store screenshots

Use `scripts/store-screenshots.sh --market` for current store artwork. The script writes local files only.
Keep source captures, private receipts and operator notes with the review evidence. Commit the public
[store artwork and copy](../marketing/store-listings/README.md) for use by the protected publisher.
Leave the historical files in `marketing/store-assets/` alone.

## Market listing

The first four images follow the same errand. The last drop of oil goes into the pan. Mia adds bread while
the shopper is out. Groceries are shared and Gifts is private. Fold the market section to see the bakery.
On phones the shopper finds the same oil by typing a few letters, then undoes an early check mark.
Tablets finish on the product details and Mia’s offer to bring bread. The dark closing frame is an app setting.
The colours belong to the shopper. A colour does not identify a person, a store or an access level.

| Set | Output PNG | Frames per locale | View |
| --- | --- | ---: | --- |
| `appstore-iphone69` | 1320 × 2868 | 6 | Portrait, 358 logical pixels wide |
| `appstore-ipad13` | 2064 × 2752 | 6 | Portrait, native rail and two columns, close-ups of the two sheets |
| `play-phone` | 1080 × 1920 | 6 | Portrait, 360 logical pixels wide |
| `play-tablet7` | 1440 × 2560 | 6 | Full portrait app, no added text |
| `play-tablet10` | 3200 × 1800 | 6 | Full landscape app, no added text |
| Play feature graphic | 1024 × 500 | 1 | Pickle making dinner, centre clear for playback |
| Play icon | 512 × 512 | 1 | Unchanged Sprig master, same bytes for both locales |

The full run covers de-DE and en-US on the main listings. It makes 60 screenshots, two graphics and two icon
placements. The bundled iOS 1024 px icon is a separate comparison file. The four-frame
[studio study](../design/studio/listing/README.md) remains available separately.

### Build and inspect

Use the Flutter SDK from `.fvmrc` (set `FLUTTER_DIR` if needed), Node 22.18 or later, Git, jq, ffmpeg and
ffprobe. Install the locked dependencies in `e2e/` and `marketing/store-screenshots/` and the matching
Chromium with `(cd e2e && npx playwright install chromium)`. The Flutter fixture and offline compositor
need no store account, server, hosted analytics, simulator or live data.

```bash
# With no variables this records HEAD and leaves the version unspecified.
# To review a particular candidate, supply its verified full commit and version.
# export MARKET_SOURCE=<40-character-commit> MARKET_RELEASE=<version+build>
scripts/store-screenshots.sh --market
out=marketing/store-screenshots/out/market
node marketing/store-screenshots/market/check.mjs "$out"
node --test marketing/store-screenshots/market/market.test.mjs
node app/fastlane/metadata/check.mjs
deno run --allow-read scripts/store-brands.ts

# Check reproducibility before making another private copy.
before="$(mktemp)"
cp "$out/manifest.json" "$before"
scripts/store-screenshots.sh --market
node marketing/store-screenshots/compare.mjs "$before" "$out/manifest.json"
```

The version label is supplied by the release owner. The source check compares the working app, translations,
native projects, assets and SDK/dependency pins against the commit. The source label alone cannot identify
a store binary. Recheck the target build and any runtime flags at handoff. Market and independent lists are
part of the app after #958 and #959. Earlier builds require their own availability evidence. A historical
`market-quick-add` entry in the release ledger is insufficient.

The default output is disposable. Set `STORE_SHOTS_OUT` to an empty private parent directory to keep a
second copy. Each successful run replaces its own `market/` folder there. Use
`--market --compose-only` for new words or artwork on the same captured app and fixture.
`--locale de-DE` and `--store play` select a subset. Pass `--selected` to the checker only for those proofs.
Run locally while review is pending. A manual Actions run would create a repository artifact.

- Open `index.html` offline. Read the two phone rows at 112 px first, then the larger sheets and individual
  full-resolution images. Check every locale and size, quantities, truncation, modal corners, dark contrast
  and the new-item highlight. `proofs/` holds thumbnails and both sheet sizes. Each locale has an overview.
- `manifest.json` binds ordered files to store, slot, locale, dimensions, format, bytes, SHA-256, captions,
  alt text, hold, crop and capture receipt. `CAPTIONS.md` and `summary.md` give readable review tables.
  `text-manifest.json` covers the 16 listing fields separately, hashing both file bytes and the value without
  the final newline. `copy/` holds the matching text. Keep Play’s Fastlane language folders text-only.
- Keep `raw/` and its hidden `.products/` receipts with the private evidence. The
  [Flutter test](../app/test/household/market_listing_test.dart) pumps the app shell with fictional independent
  lists, local repositories and platform variants. It checks the incoming highlight, list switcher, fold,
  suggested match, Undo, editor and assignment. These captures demonstrate the UI. They do not measure
  live sync latency or verify a purchase, device microphone or store account.
- Edit `market` in `marketing/store-screenshots/captions.yaml` and the order in `sets.mjs`.
  [The compositor](../marketing/store-screenshots/market/frame.mjs) verifies product receipts and draws
  outside the app. A sheet uses the app’s rounded outline to exclude the background scrim. The checks
  cover word limits, art collisions, contrast, the 20% lettering budget, safe area and lossless RGB
  encoding. The checker rebuilds each app crop and compares every placed RGB pixel with the export.
  The 32-bit Play icon comes from `design/brand/market/lettering/symbol/avatar-512.png`.
  Use `python3 design/brand/market/check.py` and `node design/app-icon/build.mjs --check` to check the masters.

### Delivery after approval

1. The release owner compares the actual editable version, locales, inherited assets, videos, tablet sets,
   custom product pages, experiments and Play custom listings with the private manifest. Public storefront
   samples cannot establish these. Rebuild any missing variant. Check for legacy art in alternate languages
   and video poster frames. Follow [N-438 and the copy gates](store/LISTING.md#store-upload-gate-list).
2. Peter reviews both languages, sequence, artwork, Play icon replacement, text and destination inventory.
   Legal reviews the exact hashes, claims, notices, rights and subscription disclosures. Release authorization,
   store review and publishing remain separate decisions. Never rename held files to remove the hold.
   A changed file or target needs fresh review. The generator has no approval or upload switch.
3. For an authorized handoff, use the [Apple sizes](https://developer.apple.com/help/app-store-connect/reference/app-information/screenshot-specifications/)
   on an [editable version](https://developer.apple.com/help/app-store-connect/manage-app-information/upload-app-previews-and-screenshots/).
   Follow [guideline 2.3.3](https://developer.apple.com/app-store/review/guidelines/#accurate-metadata).
   Reconcile the App Information fields, version text, promotions and keywords separately. Replace each whole
   set in numeric order. Keep the app icon bundled with the binary.
4. For Play, map the three screenshot sets, localized feature graphic and
   [icon](https://developer.android.com/distribute/google-play/resources/icon-design-specifications) to their
   individual [listing asset slots](https://support.google.com/googleplay/android-developer/answer/9866151?hl=en).
   The production publisher stages the approved images and copy in the same edit as the matching
   production track. Do not run the separate text lane during a release.
   Preserve managed publishing and existing edits. Check translations, alt text and all device previews
   in draft, then reconcile the public result after the separately authorized release. CDN renditions
   can be resized or recompressed. Compare upload receipts to original hashes and the visible order separately.

## Historical web pipeline

The remaining sections explain the older asset set. Its household, voice, assistant and legacy branding
examples are historical. The unqualified command can replace the entire default output directory.

The Play Store and App Store screenshots, the Play feature graphic and the Play icon come from one
command. It films the real Snacklist web build against a local Supabase stack with the demo
household „Unser Haushalt“ (Anna and Jonas, generic stores only) and frames the captures in the
look Peter picked in job 214: FR2 Großschrift (honey, a two-line Bricolage headline, a subline,
the app as a card with an ink border, no shadow (Peter, job 369: only buttons cast one), on the canvas foot) with FR1's Wabenband in
cobalt behind the cards. Nothing is uploaded anywhere.

### Reproduce the older captures

```bash
scripts/store-screenshots.sh                          # de-DE and en-US, Play and App Store
scripts/store-screenshots.sh --locale de-DE --store play
scripts/store-screenshots.sh --premium-label          # „Mit Snacklist Premium“ on the assist shot
scripts/store-screenshots.sh --compose-only --premium-label  # reframe the last captures
scripts/store-screenshots.sh --keep                   # leave stack, server and seeded runs up
scripts/store-screenshots.sh --videos                 # then marketing/videos/remake.sh add-tick household-sync
```

It needs what the verify-snacklist skill needs (Docker, the Supabase CLI, CI's Flutter, Node,
ffmpeg) and uses this checkout's port block in `supabase/config.toml` (CI uses the canonical
543xx). The steps:

0. The build is the launch build: `marketing/capture-flags.mjs` takes every flag at full rollout
   in `releases/flags.json`, drops `marketing/CAPTURE_FLAGS_OFF` (`grocery-log`,
   `prices-and-trip-total`, `trip-mode`, `total-priced-only`: off at launch, HP2) and adds
   `marketing/CAPTURE_FLAGS` (`hide-categories`, `add-sheet-compact`, `redesign-rd1`).
   `marketing/capture-web.sh` passes exactly that list to `launch.sh` (`VH_FLAGS_FULL=0`,
   `VH_DEFINES`), so `flagOn` agrees; the demo videos' Linux build and the hero use the same
   script. After the build the script reads the `FLAGS_ON` compiled into `main.dart.wasm` and
   `main.dart.js` and stops if an off flag is on or a capture flag is off; each capture also stops
   on a Verlauf tab or a price chip (`marketing/launch-look.mjs`). Change the two files when a flag
   launches or retires, and say in the PR which flags were on.
1. `.claude/skills/verify-snacklist/helpers/launch.sh` starts the stack, builds the release web
   app (wasm, production defines) when `app/` changed, and serves it.
2. `marketing/store-screenshots/capture.mjs` films every shot under `/tmp/fg-e2e.lock` with one
   browser into `out/raw/<locale>/<set>/`.
3. `marketing/store-screenshots/compose.mjs` frames, checks, and writes the store files, a
   contact sheet per locale, `manifest.json`, `summary.md` and `CAPTIONS.md` (every caption per
   frame and locale, for Legal).
4. The seeded runs are torn down (`teardown.mjs`) and `helpers/cleanup.sh` stops what the launch started, unless you passed `--keep`.

`--compose-only` runs step 3 alone on the captures in `out/raw` of the last run: `--premium-label`
needs no new capture.

On GitHub: Actions, workflow "Store screenshots" (`.github/workflows/store-screenshots.yml`), "Run
workflow" with a locale, a store, the Premium label and `market`. The set is the run's
artifact `store-screenshots-<sha>` (`-premium-label` added with the label, `-market` for the Market
covers). The workflow runs only when someone starts it, and never
uploads to a store.

### Older output

`marketing/store-screenshots/out/` (git-ignored). Every file is a 24-bit RGB PNG without alpha.

| Set | Size (px) | Viewport (dp) | Shots | Words |
| --- | --- | --- | --- | --- |
| `play-phone` | 1080 × 1920 | 432 × 960 | all 6 | headline, subline, sticker |
| `play-tablet7` | 1440 × 2560 | 600 × 960 | list, sync, add | none (spec D4-B) |
| `play-tablet10` | 1800 × 3200 | 800 × 1280 | list, sync, add | none |
| `appstore-iphone69` | 1320 × 2868 | 440 × 956 | all 6 | headline, subline, sticker |
| `appstore-ipad13` | 2064 × 2752 | 768 × 1024 | all but invite | headline, subline, sticker |
| `play/feature-graphic.png` | 1024 × 500 | | | the tagline only, no name or logo |
| `play/icon-512.png` | 512 × 512 | | | `app/web/icons/Icon-512.png` on cobalt |

Files are `<locale>/<set>/<n>-<shot>.png`, `<n>` being the position in the listing. Sets with
words show the screen down to the floating add bar; the tablets show the whole screen, add bar and
tabs included, nearly as wide as the canvas. Every
viewport is under 840 dp, so tablets show the phone layout with the bottom tabs, as on a real
tablet in portrait, and never the More list (it shows the Premium row). The registry of sets,
sizes, viewports and shots is `marketing/store-screenshots/sets.mjs`; capture and compose both
read it.

### Older shots

| Shot | What it shows | How the data arrives |
| --- | --- | --- |
| `list` | Jonas's list, two honey rows under „2 neu von Anna“ | Anna's two inserts at the Wochenmarkt through the API, as her app writes them |
| `sync` | Anna's list with Kaffee in honey, Jonas's chip row (amount, store, details; the compact sheet has no „Hinzugefügt“ note) as a sticker | Jonas types it in his add sheet |
| `add` | the compact add sheet with „3 Jogh“ and „Joghurt · 3 · Schon mal gekauft“, two earlier adds dimmed behind it | typed |
| `voice` | Anna's list, the stores above the Supermarkt folded, three honey rows under „3 neu von Jonas“, a speech bubble with the sentence | the sentence sent to the local `voice` function with Jonas's personal access token, as the Siri Shortcut sends it |
| `assist` | Anna's list as in `voice`, three honey rows under „3 neu von Jonas“, a chat sticker (request, reply, the items) | `add_items` on the local `mcp` function with Jonas's personal access token |
| `invite` | the household and list switcher sheet from the list's header: the household, „Einladen“, its members, the lists Wocheneinkauf, Baumarkt, Geburtstag (the sections below, among them the voice default naming Siri and Alexa, stay out); not on the iPad set, where the sheet is a centred card that leaves no clean cut | the lists made through `rename_list` and `create_list` |

The chat sticker is our own 6b style (snacklist-ui-craft, "Generic AI chat"): no assistant's
name, logo, layout or colours. The invite shot shows no code and no link.

The scenarios are `test/fixtures/scenarios/store-screenshots.yaml` and
`store-screenshots-en.yaml`. Shots that change data get a fresh `fg seed` run each; `invite` has its own run with the extra lists.

## Captions

`marketing/store-screenshots/captions.yaml` holds every word the files show besides the app's own:
per locale and shot the headline (`h`, two lines), the subline (`s`), the alt text (`alt`, at most
140 characters) and a `status` (`draft`, `approved`, `blocked` or `on-hold`), plus the sticker words and the feature
graphic's tagline. The voice sentence and the assistant's items there are also what the capture
sends to the functions.

Legal's caption rules (N-187 to N-195, job 252) hold for every frame, both stores, both locales:

- Neutral captions ship now. `voice` says „Per Sprachbefehl auf die Liste.“ / "Add items by
  voice."; `assist` says „Mit KI-Assistenten auf die Liste.“ / "Add to your list with
  AI assistants." (assist headline „Sag’s dem Assistenten.“ / "Ask an assistant.", job 255) No assistant, maker or logo is named (N-191), and neither is MCP or the API.
- Siri: only the plain „Funktioniert mit Siri“ / "Works with Siri", and only on the App Store set
  (`appstore:` in `captions.yaml`). No Siri icon, no „Hey Siri“, no ™ or ®, no „einfach“ (N-189),
  never on Play (N-195), where the voice frame says the neutral line. The de-DE Play frame is `status: blocked` (`play:` in `captions.yaml`): German dictation
  needs a real-device German capture, and none exists. The en-US Play frame is `status: blocked`
  until a real-device English test after #487 (English in-app dictation). Held frames are rendered as
  `<n>-voice.BLOCKED.png` (`.ON-HOLD.png` for `on-hold`) so a folder upload cannot pick them up (job 255).
- No Alexa caption (N-187) until the skill is live in the Alexa Skill Store for the locale.
- No „kostenlos“ / "free" (N-190), no price, no „API“ or „Automationen“ (N-194), no list cap and
  no alcohol or tobacco (age 4+).
- The API frame is gone: its screen showed the API section, which is off for users, the MCP
  tile's hint that names AI brands, and (below it) the Siri section, which Play may not show. The
  `assist` frame is the AI-assistants frame.
- Play shows no Apple frames or Siri UI and the App Store no Android imagery: the frames are the
  web build's own screen on a plain canvas.
- `--premium-label` adds „Mit Snacklist Premium“ / "With Snacklist Premium" under the `assist`
  subline. It is off until the release that switches `integration-lock` on (N-193, planned 1 Dec),
  and then both stores get it. Apple 2.3.2 asks for it; 2.3.7 forbids a price, so it names none.
- The invite caption „Lade alle ein. So viele Listen, wie ihr wollt.“ stays (Peter's call). The
  50-list cap is not shown anywhere, and the research note's PM remark on it is Legal's to settle.

`out/CAPTIONS.md` lists every caption per frame, set and locale.

## Checks

The run fails, and `summary.md` lists why, when:

- a file has the wrong size, an alpha channel, or more than 8 MB;
- a set's size breaks its store's rule (Play: 9:16, sides within the limits, the long side at most
  twice the short one; App Store: an accepted size);
- the frame's own text covers more than 20 % of a Play file (Play's guidance);
- a headline line is wider than its column, a subline runs over two lines, or a sticker or text
  leaves the canvas;
- the feature graphic's tagline or app card enters the centre zone (x 432 to 592, y 170 to 330);
- a caption, alt text, sticker, tagline or the frame's own words names Premium (but the
  `assist` label with `--premium-label`), a price or „kostenlos“/"free", „beste“, „Nr. 1“, „Top“ or
  „Neu“, a retailer chain, an AI brand, the old product name, a split or shortened "Snacklist",
  Alexa, API, automations, MCP, „Hey Siri“, „einfach“ or a no-setup claim, a trademark sign, a
  list cap, alcohol or tobacco, or Siri on Play;
- an alt text is missing or longer than 140 characters, or the shots in `captions.yaml` differ
  from `sets.mjs`.

### Compare legacy captures

A rerun on the same commit and machine writes byte-identical files. Compare two runs with:

```bash
cp marketing/store-screenshots/out/manifest.json /tmp/before.json
scripts/store-screenshots.sh
node marketing/store-screenshots/compare.mjs /tmp/before.json
```

What makes it so:

- **Fixed data.** Each run seeds the scenario afresh. Its times count from the seeding, items
  have their own times, and adds that land in one category come one insert each, so rows that
  sort by time never tie on a random id.
- **Fixed clock.** Each page runs on Playwright's fake clock from its first script, starting at
  the moment its run was seeded. Before its frame a shot pauses the clock on the 16 ms frame grid
  and steps it by a named amount: the honey rows 0.8 to 1.5 s after the strip announced them, the caret
  off (750 ms after a key) in list frames and on (300 ms) in the add sheet.
- **Frames.** The card's crop is cut only in plain background between rows, found from the
  pixels, with up to 64 capture pixels of it kept next to the content; the band is one
  function over the whole strip of a set, so neighbouring shots meet in one band.

A different Chromium or font build can change anti-aliased pixels; compare runs on one machine.

### Add or change a legacy shot

1. Add the shot to `SHOTS` (and a set's `shots`) in `sets.mjs`, and to every locale in
   `captions.yaml` with `status: draft`.
2. Add a scene to `SCENES` in `capture.mjs` that returns the page on a paused clock and the rows
   its caption points at.
3. While working on it: `node capture.mjs --locales de-DE --sets play-phone --shots <shot>` (under
   the e2e lock), then `node compose.mjs --locales de-DE --stores play --sets play-phone`.
4. Run the whole command twice and compare, then read the contact sheets.
