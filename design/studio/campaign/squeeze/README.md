# One more squeeze

A silent follow-up to [Last drop](../film/README.md) for people who share the shopping. We move from kitchen to bathroom. A small rule ties the stories together. When you reach the last of something, add the next one **while you’re still holding it**.

## The eleven seconds

- A rolled-up tube makes a heroic effort. The result is barely enough toothpaste for one tooth.
- One delighted tooth turns up to claim it.
- Someone types the start of “toothpaste” or “Zahnpasta” in Quick Add and taps a previous purchase. The tap lands on the previous purchase, below the plain text option.
- Hold on **Toothpaste · Mint** at **Chemist**, still unchecked. The tooth gets brushed. Put the brush below the list in portrait and above it in landscape. The item stays put.
- Three strokes meet at one check and resolve into the two-leaf apple and Sprig signature. Keep the approved Dewdrop timing. This draft uses the picture only. For a scored production use the [Dewdrop mix](../../../brand/market/dewdrop/dewdrop.wav) once at frame 258.

Use the 4×5 feed cut as the first review. The extra height shows both the typed text and the tap. The 16×9 version gives the suggestion more width and crops away the keyboard area. The tall cut keeps the important action in the middle. Check the real placement with platform overlays before any run.

## Reproduce

From the repository root with the pinned Flutter SDK, local app packages and the Playwright engines installed in `e2e/`. Also install Node, ImageMagick 7, FFmpeg with libx264, ffprobe, zip and unzip. No account, external service, recording of personal history or web server is required.

```sh
bash design/studio/campaign/squeeze/make.sh
```

Open `design/studio/out/market-squeeze.html`. Pick a language and layout. Tap Play, scrub with the slider or its arrow keys, pause with Escape, or jump to one of five shots. The page starts on a still and pauses when hidden. The standalone player uses SVG and the same Dewdrop paths. The MP4 uses the lossless Dewdrop master. Both keep the first four transparent frames over the preceding shot.

- `out/squeeze/` contains six 30 fps H.264 films, six PNG covers, two native tap samples, the fixture captures in `frames/` and timing data.
- `out/review-frames/squeeze-*` contains contact sheets decoded from the finished videos. Review the tap and the final still on a phone, including German.
- `out/Snacklist-Squeeze-Study.zip` contains the offline player, films, covers, two reference clips, original SVGs, image descriptions and [draft copy](CAPTIONS.md). These are review assets. Recheck the preview build against the current release before posting.

## Keep the product evidence honest

The [widget test](../../../../app/test/list/market_history_test.dart) uses a fictional list, an in-memory repository and a simulated keyboard inset. It exercises the real Flutter suggestion, correction controls and row under the preview flags. It checks the shop, detail, open state, visible checkbox and group order. It does not measure network latency, ranking or a device keyboard.

The film uses original frames at 3× from a 360 × 780 screen. The illustration, outline and fingertip are editorial. Typing is condensed. On release the film cuts six frames (0.2 s) as the suggestions sheet shrinks. For comparison, `reference/tap-en.mp4` and `reference/tap-de.mp4` in the archive show every captured tap frame without overlays at 30 fps. There are stills on either side. The campaign edit leaves the Flutter transition unchanged.

## Small comprehension test

Before publishing, let five people who share a shop watch once at phone width, muted and without the post copy. Ask “What just happened?” and “What’s left to do at the shop?” Listen for a person adding toothpaste now, the saved detail, and a purchase that is still to come. Note any belief that the app scanned the tube, placed an order or purchased it.

If fewer than four describe the add, or anyone mistakes it for a completed purchase, try a longer hold on the unchecked item. Keep the other words, shot order and silence unchanged. Repeat with fresh viewers. This is a quick check on comprehension, with no inference about paid conversion.
