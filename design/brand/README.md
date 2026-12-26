# Snacklist · brand masters

Give someone the relief of getting a small task off their mind. A familiar detail and a visible result carry the story.

## Market 01

[Open the offline guide](market/index.html) or [choose a file by placement](market/README.md). The kit contains the two-leaf apple, Sprig lettering, eight light and dark palettes, web fonts, theme characters, sample controls and the silent Orchard ending. Use the [manifest](market/SHA256SUMS) to verify a copy. Changing the installed icon or publishing a campaign takes a separate rollout decision.

## Published motion and sound

- [On the taps](motion/on-the-taps.mp4) is the approved 2.4 s ending. The 1080 × 1350 video already includes the marimba.
- [Transparent Lottie](motion/on-the-taps.json), [stereo mix](sounds/17-R-on-the-taps.wav), [MIDI](motion/on-the-taps.mid) and [final frame](motion/on-the-taps-still.svg) share the same design. Align sound with frame zero. Use the still for reduced motion.
- [The cue sheet](cue-sheet.csv) lists 17 approved 48 kHz, stereo, 24-bit WAVs. Read paths from this folder. Focus and typing have separate cues. Pick a landing sound for the specific prop in each film.
- The [typing notes](../../marketing/social/sound-library/APPROVED.md) credit the CC0 keyboard recording. [Single stroke one](sounds/T10-B-1.wav) and [stroke two](sounds/T10-B-2.wav) let you match different typing speeds.

The [brand assets skill](../../.agents/skills/snacklist-brand-assets/SKILL.md) covers the app, site, film and still artwork. Its cue tool can place effects at a given second or frame. From the repository root, run the following for an add at one second, a tick at frame 72 of 30 fps footage and the start of the ending at four seconds.

```sh
python3 .agents/skills/snacklist-brand-assets/scripts/cues.py 03@1 01@72/30 17@4
```

Add `--out` with a new WAV path to render through FFmpeg. Use the unscored animation if the mix includes cue 17. Keep automatic web demos silent. App sounds and launch motion need a separate product decision.

## Release boundary

The current installed mark comes from [the icon generator](../app-icon/build.mjs). The [design studio](../studio/README.md) holds the app rollout notes, alternative designs and private campaign proofs.
