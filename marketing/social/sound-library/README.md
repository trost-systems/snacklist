# Snacklist sound library

## Approved sounds

[Download the 17 selected cues](../out/sound-09/Snacklist-sounds.zip) · [Watch the reel](../out/sound-09/current-picks.mp4) · [Cue sheet](../out/sound-09/approved/cue-sheet.csv) · [Editing notes](APPROVED.md)

Use 09F-F8 for field focus and 09T-T10-B Soft release for typing. The `approved` folder includes the two separate keys for retiming. Keep 16 specific to each object.

## Review 9 · Cherry Blue

[Compare the keystrokes](../out/sound-09/listen.html) · [Hear just the keys](../out/sound-09/T10-comparison.mp3) · [Watch with F8](../out/sound-09/T10-with-F8.mp4) · [Watch all the picks](../out/sound-09/current-picks.mp4) · [Get the WAVs and timing](../out/sound-09/sound-09.zip) · [Decision notes](DAMPEN.md)

Selected in this round were 04-G, 09F-F8, 09T-T10-B, 10-F, 11-F, 12-F and 13-I. The review files preserve the original and the other four edits.

Run `npm run sounds:dampen` from `marketing/social` with the outputs from Reviews 1, 6 and 8. This uses the local keyboard WAVs and checks both films against the selected cues. For player and guide edits use `npm run sounds:dampen -- --publish-only`.

## Review 8 · Typing, chat and focus

[Compare by action](../out/sound-08/listen.html) · [Watch the shortlist](../out/sound-08/shortlist.mp4) · [Hear the edits](../out/sound-08/hear-the-edits.mp3) · [Get the WAVs](../out/sound-08/review-8-wavs.zip) · [Review notes](FOCUS.md) · [Keyboard credits](KEYBOARDS.md)

The current list adds 03 E1, 06 A2 and 15 A. Use E1 as the landing for 04 and review 12 alongside 11. Keep 13 B available as the favorite while comparing five more gradual highlights.

Run `npm run sounds:focus` from `marketing/social` after Reviews 1, 6 and 7. The first run downloads the five listed CC0 Freesound previews if missing, checks SHA-256 hashes and caches them under `out/sound-08/work/keys`. Use `npm run sounds:focus -- --publish-only` for player or guide edits. Keep the two individual keystrokes with the combined example for each keyboard.

## Review 7 · Retakes and current picks

[Compare by action](../out/sound-retakes/listen.html) · [Watch the shortlist](../out/sound-retakes/shortlist.mp4) · [Hear the edits](../out/sound-retakes/hear-the-edits.mp3) · [Download WAVs and timing](../out/sound-retakes/review-7-wavs.zip) · [Read the decisions](RETAKES.md)

Use the current G1, 02C, 05A, 07A, 08A, 14A and original On the taps. The release in 06A2 removes the opening click. Review 03 before building 04. Choose 16 per object. Focus and typing have independent anchors. For notification pairs the letter groups an outgoing and incoming cue.

Run `npm run sounds:retakes` from `marketing/social` after Reviews 1 and 6. The build reuses local clips and masters. It checks the 41 retakes, 12 existing sounds, clip placements, encoded reel and archives. For guide and player edits use `npm run sounds:retakes -- --publish-only`.

## Review 6 · G1 and the other 16 actions

[Play the suggested set](../out/sound-ink/one-pass.mp4) · [Compare five takes per open action](../out/sound-ink/listen.html) · [Listen in order](../out/sound-ink/G1-and-80.mp3) · [Get the WAVs](../out/sound-ink/G1-and-80-wavs.zip) · [Read the review guide](INK.md)

**Current selection for 01** · Peter chose [G1 Clear](../out/sound-ink/wav/01-check/01G1-clear.wav). Start this exact 161 ms master with the left-to-right strike. The original film mixes, released app and selected On the taps master remain unchanged. The five 17 takes explore the same marimba score and motion.

Run `npm run sounds:ink` from `marketing/social` after Reviews 1 and 5. The build reuses their clips, references and G1 WAV, loads the local score from `musical-notes.py` and verifies the audio, timing, reel and packs. The new takes use local synthesis. Use `python3 -B sound-library/auditions.py --ink --publish-only` for player or guide edits. The player keeps Review 6 picks separate from earlier sessions.

## Review 5 · 01 Lighter pen strokes

[Compare G, G1, G2 and G3 on the list](../out/strike-g/listen.html) · [Listen in order twice](../out/strike-g/G-to-G3.mp3) · [Download the pack](../out/strike-g/lighter-g.zip) · [Sound and build notes](strike/lighter.md)

The original has the right broad pen movement but feels a little damp. Each variation keeps the 161 ms gesture. Clear retains the contact, Dry reduces the pressure and Feather skims the page. G1 Clear was selected after this review.

## Review 4 · Strike-through

[Try the real Flutter strike with G, closer F and original F](../out/strike/listen.html) · [Watch G at 60 fps](../out/strike/strike-g-light.mp4) · [Capture and sound notes](strike/README.md)

## Review 3 · 01 Tick off

[Audition F–J](../out/tick-03/listen.html) · [Hear all five](../out/tick-03/01-F-to-J.mp3) · [Get the player, WAVs and timing sheet](../out/tick-03/tick-03.zip)

Run `python3 -B sound-library/tick.py` from `marketing/social` with the original library's `work/data.json` and the existing ElevenLabs switch take (`out/confirm/takes/01.src`). H and J use short layers of this take. The rest is local synthesis. All five use a 120 ms weighted comparison window. The optional app mix applies a further 9 dB reduction. The original options and all other actions stay available in Review 2.

## Review 2 · Five sounds per action

[Compare the 85 new sounds](../out/sound-auditions/listen.html) · [Listening notes](AUDITIONS.md) · [One MP3 per action](../out/sound-auditions/snacklist-17-comparisons.zip) · [WAVs and cue sheet](../out/sound-auditions/snacklist-85-wavs.zip)

From `marketing/social`, run `npm run sounds:auditions` after building Review 1. This reads its `work/data.json`, WAVs and the existing ElevenLabs takes in `out/sound-desk/takes` (01, 02, 05 and 08) and `out/confirm/takes` (01 and 04). It makes no API calls. Keep these local media files with the project. Outputs live in `out/sound-auditions`. Use `npm run sounds:auditions -- --publish-only` for player or listening note edits, then run `python3 -B sound-library/check_auditions.py`.

Each arrangement in `variations.py` places layers in milliseconds relative to the visual contact. `auditions.py` matches the loudest 120 ms of weighted sound within each action, exports the new WAVs, then packages them with the original references as one lossless stereo FLAC for offline playback. The reference gain changes only in the comparison. The first 16 actions share picture timings with the original films. The five sign-offs follow the same 2.4-second animation. The master WAVs remain separate from the music and motion.

## Review 1 · Context

[Review guide and decisions](GUIDE.md) · [Interactive player](../out/sound-library/listen.html) · [Dry reel](../out/sound-library/watch.mp4) · [Music comparison](../out/sound-library/scored.mp4)

### Rebuild

From `marketing/social`, use Python 3.10+ with NumPy, FFmpeg with libx264, libmp3lame and drawtext, and ffprobe for checks. The build runs locally and makes no service calls.

- Prepare the social feeds and selected mark as described in the [social README](../README.md). The inputs are `out/signoff/{camping,call-eryn,yogurt}-feed.mp4`, `out/marimba-check/mix.{wav,mid}` and `out/tap-sync/on-the-taps.{json,mp4}`.
- The compact English add, household and voice captures are under `site/public/media`. Fonts come from the Flutter app.
- Supply the Royal Errand production folder containing episodes 02, 03 and 05, the pilot `cooperative-quest-handoff.mp4`, `studio/score.py` and `tick-off-samples/03-cork-pop.wav`. These local production assets may live in a different checkout.
- Run `npm run sounds:library -- --royal /path/to/marketing/visual-studies/party/royal-errand`. Omit the option for a production folder in this checkout. Only use the project’s own score script. It runs in a temporary copy to isolate the dry gestures and accompaniment. The build stops if its expected musical sections change.
- Run `npm run sounds:library -- --publish-only` for guide or player edits after building the media. Check the result with `python3 -B sound-library/check.py`.

### Edit

Source times in `catalog.py` are seconds on the original timeline. Each sound has one stable number, a contact point inside its WAV, one or more picture cuts and an optional quiet app trim. Keep existing numbers when revising a sound. The first cut appears in the linear reels. In the interactive player, 01 opens on parchment and the app comparison starts on the real list. The static HTML needs no server. User feedback stays in local browser storage when available.

`sounds.py` generates the new candidates with a fixed seed and leaves the chosen marimba WAV intact. `build.py` exports to the ignored `out/sound-library` directory. The sound pack includes 17 WAVs, cue sheet and brand files. The small player pack contains the offline review and guide. The review pack adds both reels, chapters and cue sheet. The clips pack includes all 25 examples. Preserve the reference films and their original mixes. Inspect the anchors again if the source edits change.
