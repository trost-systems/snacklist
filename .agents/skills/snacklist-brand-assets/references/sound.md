# Choosing a sound

The [cue sheet](../../../../design/brand/cue-sheet.csv) maps all 17 selections to 48 kHz, stereo, 24-bit WAVs. File paths in the sheet are relative to `design/brand/`. The ID prefix describes the action. The suffix identifies the approved take.

Choose the result that matters to the viewer. If a chat reply, a batch of groceries and a confirmation banner all appear together, play **04-G once**. If the reply is a separate story beat earlier, 12-F can have that beat. Skip a cue if the scene is already clear and speech, music or another effect needs the space.

| Cue | Visible event to sync |
| --- | --- |
| 01-G1 | The strike starts drawing left to right. The 161 ms broad pen stroke fits the 180 ms film gesture. |
| 02-C | The crossed-off item returns. Let the reverse movement lift the ink. |
| 03-E1 | One new row lands with a light touch. |
| 04-G | Several items settle together. Use a single group sound. |
| 05-A | Someone claims an item and their name appears. |
| 06-A2 | The claim lifts away. Keep the clean opening. |
| 07-A | The sheet slides into view. Follow its moving edge. |
| 08-A | A choice visibly takes effect. Skip if it already has a more specific result. |
| 09F-F8 | The input field takes focus. |
| 09T-T10-B | The first of two typed digits appears. The second follows 300 ms later. |
| 10-F | Listening begins in an edited demo. Leave room for the first spoken word. |
| 11-F / 12-F | A request leaves / a reply arrives. The two notes move in opposite directions. |
| 13-I | The important detail finishes coming into focus. Different from tapping into a text field. |
| 14-A | The edit cuts to the phone. |
| 15-A | The character pivots or changes direction. |
| 16 | Match the object, material and individual impacts in that scene. No shared WAV. |
| 17-R | Start at frame zero of the original [On the taps](video.md) nested squares. The Orchard apple has no selected sound. |

Keep recurring actions light and tactile. Reserve message-like tones for the conversation and the full marimba motif for the close. A wooden prop can suit a medieval story. It does not change the sound of using the phone.

## Timing

For an action, subtract `anchor_ms` from the visible contact time. A batch that settles at 3.000 s needs 04-G at 2.832 s. For “On the taps”, the first tap at 127 ms is already inside the file. Start 17-R with the shot.

Run [cues.py](../scripts/cues.py) from the repo root. With no arguments it lists the sounds. Supply times as seconds or frame number divided by frames per second, counting the first frame as zero.

```sh
python3 .agents/skills/snacklist-brand-assets/scripts/cues.py 09F@5/30 09T@16/30
python3 .agents/skills/snacklist-brand-assets/scripts/cues.py 04@3 01@4.2 17@6 --out /tmp/scene.wav
```

The first command prints starts at samples 5072 and 25120. For irregular typing, replace the pair with individual strikes such as `key1@16/30 key2@28/30`. Both files include 10 ms of lead. If a shot lacks enough lead, carry the sound in from the previous shot or adjust the edit.

The second command uses FFmpeg to render an isolated effects track ending at 8.4 s. Mix it at time zero with the silent “On the taps” animation starting at 6 s. Omit 17 if the edit already includes the audible MP4. The helper uses full master levels and keeps all tails. Check headroom when layering sounds. For app tests use the separate trial gains in the sheet.

## Source note

The two Cherry Blue strikes come from [EricsSoundschmiede’s Freesound recording 382057](https://freesound.org/people/EricsSoundschmiede/sounds/382057/), marked [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). They were cut at 2999 and 3774 ms from the MP3 preview, filtered, retimed and level matched. T10-B keeps the press and softens the return. The CC0 designation refers to that source recording.
