# Snacklist social shorts

## Start here

The [approved masters](../../design/brand/README.md) and [brand guide](../../.agents/skills/snacklist-brand-assets/SKILL.md) work from a clean checkout. Use those files for a new edit. The links into `out/` below point to local review exports. The private speech takes, working files and renders stay outside Git. Existing films can have an earlier ending.

## Review archive

[Watch the 54-second reel](out/signoff/snacklist-review-reel.mp4) or [get the review pack](out/signoff/snacklist-voiced-review.zip). The pack contains three videos in both formats, six covers, English captions and [draft posts](SKETCHES.md). The 4:5 cuts are for LinkedIn and X. The 9:16 cuts leave space for vertical platform controls.

| Reel start | Cut | Length | On screen |
| --- | --- | --- | --- |
| 0 s | [C · The call](out/signoff/call-eryn-feed.mp4) | 28.6 s | Anna and Ben on the phone. The two full-screen titles pair a U-turn with a straight arrow. Ben smiles and reaches checkout. |
| 28.6 s | [B · Four speakers](out/signoff/camping-feed.mp4) | 16.0 s | Ben claims the speaker, Max the firewood, Joe the flashlight and Tom the tent. |
| 44.6 s | [A · The blue lid](out/signoff/yogurt-feed.mp4) | 9.8 s | The shelf is the last spoken joke. The actual yogurt row gives the answer. |

## Sound library

**Approved sounds** · [Download the 17 selected cues](out/sound-09/Snacklist-sounds.zip) · [Watch the reel](out/sound-09/current-picks.mp4) · [Editing notes](sound-library/APPROVED.md). Use F8 for focus and T10-B for typing.

**Review 9** · [Compare T10 with five damped edits](out/sound-09/listen.html) · [Watch the selected cues](out/sound-09/current-picks.mp4) · [Get the WAVs and timing](out/sound-09/sound-09.zip) · [Decisions](sound-library/DAMPEN.md).

**Review 8** · [Listen to the keyboard recordings and new cues](out/sound-08/listen.html) · [Watch the shortlist](out/sound-08/shortlist.mp4) · [Get the WAVs and timing](out/sound-08/review-8-wavs.zip) · [Recording sources](sound-library/KEYBOARDS.md).

**Review 7** · [Try the revised cues](out/sound-retakes/listen.html) or [watch the 36-second shortlist](out/sound-retakes/shortlist.mp4). [Decision notes](sound-library/RETAKES.md) · [WAVs and timing](out/sound-retakes/review-7-wavs.zip).

**Review 6** · [G1 Clear](out/sound-ink/wav/01-check/01G1-clear.wav) is the current strike-through. [Hear the proposed set in 41 seconds](out/sound-ink/one-pass.mp4), [compare five new takes for 02–17](out/sound-ink/listen.html) or [get the WAVs and cue sheet](out/sound-ink/G1-and-80-wavs.zip). [Decisions and playback notes](sound-library/INK.md).

**Review 2** · [Compare five sounds per action](out/sound-auditions/listen.html) or [hear the 85 new choices in sequence](out/sound-auditions/all-85.mp3). The earlier sounds are references. [Listening notes](sound-library/AUDITIONS.md) · [WAVs and timing sheet](out/sound-auditions/snacklist-85-wavs.zip).

**Review 1**

[Try the 17 sounds](out/sound-library/listen.html) on 25 scenes or a practice list. [Review the catalog and timing](sound-library/GUIDE.md), [get the clean sounds and selected mark](out/sound-library/snacklist-sounds.zip) or [rebuild the library](sound-library/README.md). The app trim is a proposal only.

## Logo animation

B and C end with the [1.6-second animation](out/brand/snacklist-outro-feed.mp4). The checkmark and wordmark have their own shot after the story. A retains its original Eryn recording and end card. The [motion kit](out/brand/snacklist-motion.zip) includes the video assets and a pair of silent launch concepts. See the [usage notes](MOTION.md).

### Connection studies

**Selected sign-off · Round 5, On the taps** · [Play Round 4 and On the taps together](out/tap-sync/listen.html) or [watch the staggered version](out/tap-sync/on-the-taps.mp4). Run `npm run motion:sync` after building the motion B and Round 4 assets below. The new [Lottie file](out/tap-sync/on-the-taps.json) uses the same soundtrack as Round 4.

**Round 4** · [One list](out/marimba-check/mix.mp4) keeps the first four notes of Skip. The fourth note (E4 at 598 ms) marks the start of the check. The chord from Two hands lands at the top of the upstroke. [Compare the mix with 3 and 4](out/marimba-check/listen.html). Run `npm run sounds:marimba-mix` with motion B in place to rebuild the video, WAV, MIDI and [review kit](out/marimba-check/snacklist-marimba-mix.zip).

**Previous round** · [Compare five marimba scores with motion B](out/marimba/listen.html) or [listen without video](out/marimba/compare.mp3). Run `npm run sounds:marimba` after building the original motion kit below. It reads the B master, keeps its video stream intact and replaces the soundtrack in five new copies. The [kit](out/marimba/snacklist-marimba.zip) includes the stand-alone player, comparison, five clean cuts, 48 kHz WAVs, MIDI and B’s Lottie file.

[Try the motion and sound pairings](out/connection/listen.html) or [watch all three](out/connection/compare.mp4). These are separate studies. Run `npm run connection` with the local musical instruments below and the video toolchain to rebuild the [review kit](out/connection/snacklist-connection.zip). [Timing and playback notes](CONNECTION.md).

## Sound auditions

[Hear two ways to connect the opening of 10](out/legato/compare.mp3). A holds G through E. B glides down from G to E in one strike. Both use the original short piano ending. The [WAV and MIDI pack](out/legato/snacklist-legato.zip) includes the pitch bend in B. Run `npm run sounds:legato` with the setup below.

[Hear the sustain pedal on 10 and A](out/sustain/sustain.mp3). The original duet starts at 0 seconds and A at 4 seconds. Both keep the marimba rhythm and let the final piano chord ring for 2.45 seconds. The [WAV and MIDI pack](out/sustain/snacklist-sustain.zip) includes the pedal changes as MIDI CC64 on the piano channel. Run `npm run sounds:sustain` with the setup below.

[Compare three edits of the piano and marimba duet](out/duet/compare.mp3). The original 10 plays first, then A, B and C at two-second intervals. Each edit brings the first two notes closer, cuts them short and lets the high C ring over a soft piano chord. [Get the WAV and MIDI files](out/duet/snacklist-duets.zip) or run `npm run sounds:duet` with the same setup as the musical examples below.

[Play the musical examples](out/notes/listen.html) or [hear the 20-second MP3](out/notes/listen.mp3). The motif G4 → E4 → C5 dips, then rises like the checkmark. The first four examples change its tone color. The next five explore timing, note length, pitch and harmony on piano. The last pairs marimba and piano. Use the instrument selector for other combinations. The [audio pack](out/notes/snacklist-notes.zip) includes 25 stereo WAVs, matching editable MIDI scores and the offline player with listening tips and prompts.

Run `npm run sounds:notes` here to rebuild with Python 3, NumPy, FFmpeg and the local Logic instrument library. The [score and renderer](musical-notes.py) use the installed Steinway Grand Piano 2 and Acoustic Guitar presets and synthesize the marimba and synth. MIDI playback depends on your instruments. The WAVs preserve the mix. This audio-only command needs no animation files or ElevenLabs account.

[Compare five confirmation sounds](out/confirm/listen.html) or [play the 10-second reel](out/confirm/snacklist-five-confirmations.mp4). Choose between a switch, a bubble, a checkout scanner, a finger snap and an arcade reward. Each uses a new ElevenLabs recording timed to the upward arm of the check. The [download](out/confirm/snacklist-five-confirmations.zip) includes the offline player, the reel, an MP3 and the five WAV and MP4 pairs. Run `npm run sounds:confirm` after `npm run motion` to rebuild from the local takes and index in `out/confirm/takes/`.

[Compare five pencil checks](out/check-off/listen.html) or [watch the 10-second reel](out/check-off/snacklist-five-checks.mp4). Clean check keeps the original pencil strokes from sound 01 and removes both wooden hits. The other four change the timing, weight and texture of the pencil. The [pack](out/check-off/snacklist-five-checks.zip) includes the offline player, the reel, an MP3 and five pairs of WAVs and MP4s. Run `npm run sounds:checks` after `npm run motion` to rebuild from the local `out/sound-desk/takes/01.src` and its index. No new generation is needed.

[Compare ten sounds](out/sound-desk/listen.html) or [watch the numbered reel](out/sound-desk/snacklist-ten-sounds.mp4). Every preview copies the approved 48 frames. Each sound is 1.6 seconds long, with an extra 0.4 seconds between starts in the reel. The [download](out/sound-desk/snacklist-ten-sounds.zip) includes the stereo 48 kHz, 24-bit WAVs and the ten individual video previews. To use one in an edit, align its WAV to the start of the animation and mute the old chime.

Options 01–07 cover pencil, paper, marimba, acoustic strum, jar, piano and synth. Options 08–10 try a runaway cart, a snack monster and a full choir. Each started as an ElevenLabs sound effect. The [mixes](sound-options.mjs) use the local takes with additional timing, pitch, synthesized sounds and level matching. The [review script](sound-review.mjs) builds the offline player and the reel.

Run `npm run sounds` in this directory to rebuild the alternatives after `npm run motion`. This requires the private `out/sound-desk/takes/` directory and its index. The command leaves the current video and audio masters untouched.

## Production

Eryn (`kdnRe2koJdOK4Ovxn2DI`) plays Anna and Facundo (`qnvusyIjzlSoWYJ0C2Nm`) plays Ben. The two new lines come from take two of the same ElevenLabs MCP generation. The app screenshots in A and B use fictional data. C is illustrated, including the “3 items added by Anna” snackbar. The real app shows a count near the highlighted rows.

[Timing and take selections](quick.mjs) drive the [mix](mix.mjs), [shopper](aisle.js), [group chat and dairy aisle](sketches.js), and [titles and app shots](selected.js). See the [editorial plan](PILOT.md) and [scorecard](scorecard.csv) for the suggested experiment.

## Rebuild locally

Use Node, FFmpeg with ffprobe, zip and unzip, and the Chromium version from the repo’s e2e package. Keep both local, ignored take directories (`out/takes/` and `out/callback/takes/`) with the project. A fresh checkout needs copies of the takes. Rendering uses local files without making speech requests. Use the ElevenLabs MCP for new takes.

```sh
npm ci --prefix e2e
(cd e2e && PLAYWRIGHT_SKIP_BROWSER_GC=1 npx playwright install chromium --only-shell)
cd marketing/social
npm ci
npm run trio
npm run motion
```

Every shopping item needs a [dedicated drawing](../../design/studio/products/README.md). Run `node render.mjs --cut=camping --check-art` before an edit, with `camping`, `yogurt` or `call`. This checks the existing shot list and relevant stills without voices, recording or output. Keep [the shot lists](../../design/studio/products/scenes.mjs) current, including background rows and spoken items. Check each crop and see the [product checklist](../../.agents/skills/snacklist-brand-assets/references/video.md#product-art). The illustrated Market captures are for internal review while the new list is in preview. The previously approved movie exports have their original look.

For one edit, run `node render.mjs --cut=camping` with `call`, `camping` or `yogurt`. Append `--proof` for stills. Run `npm run review` after rebuilding individual cuts. It checks dimensions, frame count, stereo audio timing and ZIP integrity. It assembles the reel by chapters and includes only the selected cuts in the pack.

## Recapture the app

The [capture fixture](capture.dart.txt) uses the real Flutter list, the app’s light theme, English localization, release flags plus the Market preview, fonts and the test repository. Keep the matching files under `assets/.products/` with the PNGs. The renderer refuses cropped or stale source files. Set `SOCIAL_PATH` to an empty absolute directory to test a capture without overwriting the checked-in stills. The 358 × 780 screen is captured at 3×. B uses 130% system text. To recapture, run from the project root using the Flutter version in CI and a local emoji font.

```sh
(
  set -eu
  cd app
  fixture="test/design/social_capture_$$_test.dart"
  cp ../marketing/social/capture.dart.txt "$fixture"
  trap 'rm -f "$fixture"' EXIT
  flutter test "$fixture"
)
```

If the list layout changes, check the row bounds in the fixture against the crops in the animation. No household login or network connection is needed for the fixture.
