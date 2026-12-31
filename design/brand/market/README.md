# Snacklist · Market 01

[Open the guide](index.html) after downloading this directory. The marks, four themes and [working controls](components/example.html) are local files. They need no account, web server or build. This kit is versioned independently of the app. It does not change installed icons, app features or the public site.

## Choose a mark

| Placement | File |
| --- | --- |
| Light background, at least 160 px wide | [Sprig with apple](lettering/sprig/horizontal-full.svg) |
| Header between 116 and 159 px wide | [Compact Sprig](lettering/sprig/horizontal-small-full.svg) |
| Dark background | [Reversed Sprig](lettering/sprig/horizontal-reverse.svg) or [reversed compact](lettering/sprig/horizontal-small-reverse.svg) |
| Cover or final frame | [Stacked signature](lettering/sprig/stacked-full.svg) |
| Symbol without the wordmark | [Two-leaf apple](lettering/symbol/apple-full.svg) or [small apple](lettering/symbol/apple-small.svg) at 16–24 px |
| Company profile or square avatar | [1024 px PNG](lettering/symbol/avatar-1024.png) |

Keep the letters as outlines. Scale the whole lockup together and leave clear space around it. The apple keeps its colours when the shopper changes themes. Use the character that matches the theme in an illustration. Keep it away from permission decisions, destructive actions and error details.

## Design a screen

1. Choose Pickle, Berry, Lemon or Tomato. Select the brightness independently. Apply both to the whole list. [The example](components/README.md) shows where to load the CSS and how to scope a theme.
2. Take values from [the tokens](foundations/market.tokens.json) or [the matching CSS](foundations/market.css). Pair `on-cover` with `cover`, `on-action` with `action` and `text` with `paper`. Use `focus-on-cover` on the coloured heading and `focus` on paper. [Contrast measurements](foundations/contrast.csv) cover the defined pairs only.
3. Use Bricolage Grotesque for headings and Inter for reading and actions. Ship [the font licences](foundations/fonts/LICENCES.txt) with the fonts. Keep text readable through 200% in English and German. Allow actions to wrap or stack and leave room for the keyboard.
4. Keep one prominent action. Use the two corner radii together and a minimum 48 px target. Label an input above its border. Show the result of a change immediately and retain the draft if saving fails. Never depend on colour alone for the selected state.
5. For a list item, keep the checkbox separate from the item name. The name opens details. The checkbox checks the item off. A suggestion tap adds an item directly. The reminder in the example uses an explicit Save because the shopper is confirming a schedule.

For controls on dark paper, use the [component edges](components/README.md#edges-on-bright-controls). Light reading text works on the page but can disappear against a bright button.

## Mobile navigation

Use Glide for the two phone destinations. Centre a 278 × 56 px tray and leave 4 px around the selection. Keep the two 48 px high targets equal and the labels stationary. Grow the tray if text needs room. Keep the system gesture area clear and leave the add field visible above it.

Slide the fill and its outline together over 230 ms with `cubic-bezier(.19,.8,.21,1)`. Use `on-selection` inside the moving fill and `boundary` on the rest of the tray. Change the ink where the edge crosses each glyph. With reduced motion, move the selection instantly.

## Phone headers

Leave the clock and battery to the phone. On iOS keep the bright cover under dark icons. For white icons, place the cover just below the top safe area with a 17 px left corner and a 6 px right corner. Fill the space above it with the list’s dark paper. Android can tint that area, so use the list’s paper in both appearances. Match the phone’s appearance there even when the app has its own theme. The title and controls keep their position.

In the local photo study, keep the full image and its pan limits below the clock. Use white in the phone’s light mode and black in dark mode. Leave browser chrome alone.

## End a video

Use **Dewdrop** once, after the story resolves. Both MP4s include the jingle. Keep the four clear lead frames and hold the finished Sprig name. Each take runs for 72 frames at 30 fps (2.4 s).

| Use | File |
| --- | --- |
| Feed and ads, 1080 × 1350 | [4∶5 MP4](dewdrop/dewdrop-4x5.mp4) |
| Reels and Shorts, 1080 × 1920 | [9∶16 MP4](dewdrop/dewdrop-9x16.mp4) |
| Overlay for a custom edit | [Silent transparent MOV](dewdrop/dewdrop.mov), 1080 × 1080 |
| Mix for the transparent layer | [17-DW stereo WAV](dewdrop/dewdrop.wav), 48 kHz, 24-bit |
| Edit the note timing | [MIDI score](dewdrop/dewdrop.mid) |
| Reduced motion | [Stacked signature](lettering/sprig/stacked-full.svg) |

Centre the square layer over light paper (`#fff8e9`). Start the WAV at frame zero. Three taps lead into a fixed check. The last note opens the second leaf. Keep the check still as the fruit grows around it. Preserve silence in autoplay demos and app launch. Give each product visible in a video a dedicated illustration.

## Verify or refresh

`SHA256SUMS` pins the selected identity, font, colour, type, character, motion and sound files. The guide, example, poster and tests are maintained separately. From the repository root run

```sh
python3 design/brand/market/check.py
node design/brand/market/verify.cjs --all
```

The first command needs Python 3.9 or newer. It checks files against the selected hashes, flags extra motion or audio files and recalculates 208 colour pair measurements. The second uses the Playwright install in `e2e`. Omit `--all` for Chromium only. It tests the offline guide, both example languages and the simulated failure and retry.

For a new selection, compare the proposed files against the approved originals, check the guide at small sizes, then update the affected exports, manifest and matching digest in one reviewed change. Copy the entire directory for a new handoff so CSS-relative font paths continue to work. A separate rollout decision governs the app, campaigns and store images.
