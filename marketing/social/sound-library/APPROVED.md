# Snacklist sound library

Use these 17 cues for Snacklist videos, site demos and ads. Choose a sound for 16 (an object landing) to suit the object in each scene. The app trim values in the cue sheet are starting points for listening tests. App playback is still optional.

## Placing a cue

Find the action in `cue-sheet.csv` and open its file under `wav`. Start the audio the **Anchor ms** interval before the visible event. For example, start 04-G 168 ms before the group lands. The timings in `placements.csv` are relative to each named source clip. The stereo WAVs are 24-bit at 48 kHz.

## Dewdrop

Start **17-DW** on frame zero of the 2.4 s transparent Dewdrop movie. The first tap follows 128 ms later. Both delivery MP4s already have the mix. Keep cue 17 out of the action layer and leave it off app launch.

## Focus and typing

Use **09F-F8 Light on** once when the field takes focus. Start it 61 ms before the focus ring appears.

Use **09T-T10-B Soft release** for typing. It keeps the Cherry Blue press and softens the return click.

- For the quantity “12”, start the paired WAV 10 ms before the first digit appears. The second press follows 300 ms later.
- For other typing rhythms, use `keystrokes/T10-B-1.wav` and `keystrokes/T10-B-2.wav` individually. Start each 10 ms before the corresponding character appears. Use these in place of the pair.

The keyboard source is [EricsSoundschmiede’s Cherry Blue recording](https://freesound.org/people/EricsSoundschmiede/sounds/382057/) under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). The two original contacts at 2999 ms and 3774 ms were cut from the Freesound MP3 preview, spaced to the footage, filtered and level matched.
