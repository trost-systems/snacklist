# Royal Errand soundboard

Open `studio/sounds/index.html` beside the films for a dry audition or a scene with music. The portable studio includes the approved 17 stereo 48 kHz, 24-bit WAVs, two individual key presses and the editing notes. They match the Snacklist brand assets library. The historical audition clips and older cork, paper and melodic accents are superseded. No sound generation is needed.

## Choose by visible result

| ID | Place it on |
| --- | --- |
| 01-G1 | The start of the strike on a row or the long stroke of the parchment check. |
| 02-C | The restored row or the ink lifting off. Undo takes one sound. |
| 03-E1 | One row arriving, including a quantity like two apples. Give distinct arrivals their own beats. |
| 04-G | Several items settling together. One group cue covers the batch and its banner. |
| 05-A | The name appearing when someone offers to bring an item. A seal can stand for a name. |
| 06-A2 | The name clearing when the person withdraws. A tick that ends an offer just gets 01-G1. |
| 07-A | The moving edge of the opening sheet. |
| 08-A | An option taking effect, such as a stepper or “I’ll bring it”. Let the named result cover Done when it immediately follows. |
| 09F-F8 | The field taking focus, once. |
| 09T-T10-B | The first of two typed characters 300 ms apart. For different intervals use `key1` or `key2` at each character. |
| 10-F | Listening begins in an edited voice demo. Keep it clear of speech. |
| 11-F / 12-F | A new request going out or a distinct reply arriving. Leave the starting message silent if it is already visible. Keep the fifths below the tune. |
| 13-I | The end of a deliberate visual emphasis, such as the clerk’s circle. |
| 14-A | The midpoint of a phone reveal or a cut from chat to list. |
| 15-A | A physical change of direction, such as Sir Biscuit turning back. |
| 16 | Tailor impacts to the material and timing in the scene. There is no shared WAV. |
| 17-DW | Start the full [Dewdrop WAV](../../../../design/brand/market/dewdrop/dewdrop.wav) at frame zero of the close. Use one copy across all export steps. |

## Set timing and level

Use `studio/actions.csv` for the film ID, visible time in seconds, selection ID and short description. Use the film’s full timeline and start on frame zero. At 25 fps the frame interval is 40 ms. The mixer subtracts the anchor from `studio/sounds/cue-sheet.csv` automatically. For example, 02-C at 35.950 s starts at 35.814 s. Both single keys have 10 ms of lead. The pack’s `placements.csv` describes its original audition excerpts. Those times are relative to the excerpts.

Let one result play once. A reveal, click and confirmation on the same beat can mask each other. When a list is the point, give the list priority. Listen to the score under closely spaced actions and leave quiet moments for reactions. Reserve pitched interface sounds for the matching approved actions. Keep the music out of the sign-off.

`studio/soundboard.py` mixes stereo cues after the hall, with brief smooth reductions in the score and no overlap between the old and new cues. Adjacent key presses share a dip. Set a new composition’s pre-export level in `LEVEL`, route the finished score through `save_score`, and measure the final AAC. Aim near −15 LUFS integrated and keep at least 1 dB true peak headroom. The optional app test levels are separate. A sound in a film makes no promise about the live app.

## Verify

```sh
studio=marketing/visual-studies/party/royal-errand/studio
python3 "$studio/soundboard.py" 02 07
python3 "$studio/soundboard.py" --board
```

The first command prints contact times and exact 44.1 kHz start samples. The second refreshes the offline player from the cue sheet, actions and screening room. Use the [studio workflow](studio.md) to render or remix. The pilot has its own `studio/pilot/score.py`. Listen in stereo and mono, including the first frame after each edit, and verify 17-DW against the exported tail. After promoting the individual cuts, rebuild any reels that include them and check the chapter joins.
