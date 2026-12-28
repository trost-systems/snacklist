# Market landing page recordings

The German and English films show the Market list. Release them with the Market website
once shoppers can use Quick Add and share individual lists on the public builds.
Follow the [website checklist](../../design/studio/web/ROLLOUT.md). The eight list stills
were reproduced byte for byte from the app at `7ea93171` on 28 December 2026.

Record against an isolated local stack with fictional accounts. The mobile-sized web build
uses a test-only speech adapter for dictation. The illustrated conversation drives real list
updates through a local MCP client. The recordings require no external AI or microphone.
The app renders the list, suggestions, notifications and updates. Timings are edited for
readability and do not measure service latency.

## Edit decisions

| Film | What to see | Loop | Poster | Largest delivery file |
| --- | --- | ---: | ---: | ---: |
| `add-tick` | Honey in the field, its suggestion, the new row, then the strike-through and Undo | 11 s | 4.65 s | 864,436 B |
| `household-sync` | Anna adds oat milk. Jonas sees “1 new from Anna” and checks it off for both | 12 s | 5.52 s | 884,868 B |
| `voice-add` | The mic hears milk, eggs and butter. Tap the send arrow to add three items | 10.8 s | 7.34 s | 707,444 B |
| `mcp-chat` | Add five ingredients for Grandma’s lasagna and check off tomatoes on request | 13 s | 4.56 s | 670,169 B |

- **Add.** Start close on the input. After “Honig” or “Honey” is typed, ease the suggestions
  out of the field the way the app does, without scrolling to another screen. Cross-fade the
  caption to “Tipp auf den Vorschlag” or “Tap the suggestion”, and keep the sheet below the
  caption. Give the two suggestions a full beat before the tap. The three other rows leave
  room to read Undo and Recently used at the same time.
- **Share.** Keep both lists side by side on wide screens. Keep Anna’s input inside the
  viewport. When the field is focused, a full-screen sheet with the suggestions eases in
  like a sheet. On a phone, let Jonas’s list come forward, then show two matching crops with
  name tags before the tap. The change on Anna’s device must be visible too. The asset name
  is historical. The example uses one shared list.
- **Dictate.** The fixture supplies “Milk, Eggs and Butter” or „Milch, Eier und Butter“ through
  the speech platform. Record both states of the microphone and the actual parser result.
  The public web app does not offer a microphone.
- **Assistant.** Start with bread. In one batch add tomatoes, mozzarella, lasagna sheets,
  ground beef and Parmesan. Keep all five visible through the first reply. When the shopper
  remembers they have tomatoes, check off only that row in the same list. The four beats
  start at 0, 3.76, 6.27 and 9.44 seconds. Use the user's words in the caption tracks.
  Never publish local fixture credentials, invitation links or private account data.

The brand fonts, colours and product art come from Market. Check each illustrated product,
including the suggestion that nobody selects. Besides the five ingredients the set includes
bread, milk, butter, eggs, honey, honeydew, oat milk and olive oil.

## List stills

Render the real shopping list with a fictional, independent-list fixture. A checkout with
the Market app capture test, Flutter from `.fvmrc` and FFmpeg with libwebp is required.
Use the same revision of the app for both languages, appearances and widths.

```sh
shots=$(mktemp -d)
(cd app && SCREENSHOT_DIR="$shots" flutter test --update-goldens test/list/market_site_screenshot_test.dart)
for source in "$shots"/hero-*.png; do
  case "$source" in *-wide*) size=1000:1080 ;; *-compact*) size=716:800 ;; *) exit 1 ;; esac
  name=$(basename "$source" .png)
  ffmpeg -y -v error -i "$source" -vf "scale=$size:flags=lanczos" -frames:v 1 \
    -c:v libwebp -quality 91 "site/public/media/$name.webp"
done
```

Check the product artwork and both versions of `hero.image` in the landing copy. Keep the
earlier hero scene out of these exports.

## Verify a delivery

Run `node marketing/videos/check-market.mjs` with FFmpeg and ffprobe on the path.
It checks both locales against the app artwork, validates all eight list stills and
16 posters, decodes every MP4 and WebM, and compares the loop endpoints. Inspect the
cuts as well. A product list alone cannot catch an item that appeared in a suggestion
during recording. After editing any cue, regenerate `site/COPY_NEEDED.md` from the
delivered WebVTT files. The earlier recorder’s `copy.json` belongs to the previous films.

## Recut from the recording project

The delivery files are in [site/public/media](../../site/public/media/README.md).
The recording project is kept outside Git with the footage. Confirm the take and cut revisions before encoding. The earlier local review export uses
`design/studio/out/market-website/films/source/`. It contains the capture drivers, time-stamped
frames, SVGs, edit decisions, lossless masters, encoder and per-file checksums. A fresh clone
contains the delivered media. To recut, restore the matching recording project to the location above. Do not copy unreviewed output over the delivered cuts.
The earlier Linux scenes in this directory still reproduce the previous interface.

From the repo root, with the site checks’ Playwright Chromium installed and FFmpeg on the path,
run the following against a working copy of the recording project.

```sh
project=design/studio/out/market-website/films/source
node "$project/director.cjs" print add,sync,voice,ai en,de wide,compact review
node "$project/director.cjs" film add,sync,voice,ai en,de wide,compact cut
node "$project/balanced.cjs"
cp "$project"/media/*.vtt "$project/balanced/"
node "$project/inspect.cjs"
```

Compare the sheets and the videos in `balanced/` at phone and wide sizes. The first and last
source frames must match. Compare decoded endpoints and inspect the cut at the loop boundary.
Keep posters below 120 KB and individual videos below 900 KB.
Check the caption words and the localized `demo.*` descriptions against each film.
Only then replace the matching 56 files in `site/public/media/`. Leave the hero stills alone.
Run `node site/scripts/copy-needed.mjs`, `node site/build.mjs` and `node site/checks/kitchen.mjs`.
Open each recording in the built pages and check both motion settings, the pause frame,
rotation and the space reserved for the play button.
