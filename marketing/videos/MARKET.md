# Market landing page recordings

The eight source takes show the Flutter app at `bc562c5ee503c6a61af25ea715b7b50dae90bfc8`
in German and English. Treat these as a preview until that design and its quick-add and
independent-list flows are live. The still under “See the current app” has its own release cycle.

Record against an isolated local stack with fictional accounts. The mobile-sized web build
uses a test-only speech adapter to exercise the mobile dictation UI. No microphone audio or
external AI service is needed. The chat is an editorial illustration: lasagna ingredients
land on the list, then a party list appears with a dummy invite link.
List rows, input, suggestions, notifications and updates come from the app. Timings are edited
for readability. Do not infer service latency from them.

## Edit decisions

| Film | What to see | Loop | Poster | Largest delivery file |
| --- | --- | ---: | ---: | ---: |
| `add-tick` | Honey in the field, its suggestion, the new row, then the strike-through and Undo | 11 s | 4.65 s | 864,436 B |
| `household-sync` | Anna adds oat milk. Jonas sees “1 new from Anna” and checks it off for both | 12 s | 5.52 s | 884,868 B |
| `voice-add` | The mic hears milk, eggs and butter. Stop turns the sentence into three items | 10.8 s | 7.34 s | 707,444 B |
| `mcp-chat` | A connected assistant adds grandma's lasagna ingredients, then makes a party list and returns an invite link | 13 s | 5.00 s | 514,921 B |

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
- **Assistant.** The film is an illustrated Market chat. First the assistant adds the
  ingredients for grandma's lasagna and the new rows are highlighted. Then it makes a party
  list and shows a dummy invite link. On main, MCP `create_list` sits behind
  `mcp_lists_stores` (off) and no MCP tool returns an invite link; the film still shows that
  scene. Keep the list header in view during both replies.

The brand fonts, colours and product art come from the Market source. Check even the suggestion
that nobody selects. This set uses bread, milk, butter, eggs, honey, honeydew, oat milk, olive
oil, tomatoes and mozzarella. Each has a dedicated illustration.

## Recut and verify

The delivery files are in [site/public/media](../../site/public/media/README.md).
The recording project is kept outside Git with the footage. The local review export uses
`design/studio/out/market-website/films/source/`. It contains the capture drivers, time-stamped
frames, SVGs, edit decisions, lossless masters, encoder and per-file checksums. A fresh clone
contains the delivered media. To recut, restore the recording project to the location above.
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
source frames must match. In this set the largest mean absolute RGB difference after decoding
the first and last frames was 0.182% of full scale, rounded up. The largest poster is 53,424 B.
Check the caption words and the localized `demo.*` descriptions against each film.
Only then replace the matching 56 files in `site/public/media/`. Leave the hero stills alone.
Run `node site/scripts/copy-needed.mjs`, `node site/build.mjs` and `node site/checks/kitchen.mjs`.
Open each recording in the built pages and check both motion settings, the pause frame,
rotation and the space reserved for the play button.
