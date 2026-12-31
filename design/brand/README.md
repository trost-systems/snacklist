# Snacklist · brand masters

Give someone the relief of getting a small task off their mind. A familiar detail and a visible result carry the story.

## Market 01

[Open the offline guide](market/index.html) or [choose a file by placement](market/README.md). The kit contains the two-leaf apple, Sprig lettering, eight light and dark palettes, web fonts, theme characters, sample controls and the Dewdrop outro. Use the [manifest](market/SHA256SUMS) to verify a copy. Changing the installed icon or publishing a campaign takes a separate rollout decision.

## Dewdrop

Use **Dewdrop** for a branded close. The three seeds meet in one check. The apple grows around it and two leaves open as the Sprig name settles. Let the story finish first. Play the full 2.4 seconds once.

- Choose [feed 4∶5](market/dewdrop/dewdrop-4x5.mp4) or [vertical 9∶16](market/dewdrop/dewdrop-9x16.mp4). Both MP4s already include the jingle.
- For a custom edit, centre the [transparent MOV](market/dewdrop/dewdrop.mov) on light paper and start the [stereo WAV](market/dewdrop/dewdrop.wav) on the same frame. Keep the four clear lead frames. The [MIDI score](market/dewdrop/dewdrop.mid) preserves note timing.
- For reduced motion, use the [stacked Sprig logo](market/lettering/sprig/stacked-full.svg).

## Action sounds

- [The cue sheet](cue-sheet.csv) lists 17 approved 48 kHz, stereo, 24-bit WAVs. Read paths from this folder. Focus and typing have separate cues. Pick a landing sound for the specific prop in each film.
- The [typing notes](../../marketing/social/sound-library/APPROVED.md) credit the CC0 keyboard recording. [Single stroke one](sounds/T10-B-1.wav) and [stroke two](sounds/T10-B-2.wav) let you match different typing speeds.

The [brand assets skill](../../.agents/skills/snacklist-brand-assets/SKILL.md) covers the app, site, film and still artwork. Its cue tool can place effects at a given second or frame. From the repository root, run the following for an add at one second, a tick at frame 72 of 30 fps footage and the start of the ending at four seconds.

```sh
python3 .agents/skills/snacklist-brand-assets/scripts/cues.py 03@1 01@72/30 17@4
```

Add `--out` with a new WAV path to render through FFmpeg. Pair cue 17 with the transparent MOV only. Keep automatic web demos silent. App sounds and launch motion need a separate product decision.

## Release boundary

The current installed mark comes from [the icon generator](../app-icon/build.mjs). The [design studio](../studio/README.md) holds the app rollout notes, alternative designs and private campaign proofs.
