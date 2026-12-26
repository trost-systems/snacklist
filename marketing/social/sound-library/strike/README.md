# Strike-through · sound review 4

G uses the unchanged 161 ms Ink glide recording. F · Closer keeps F’s duration and peak time, trims its low end and brings out the edge of the contact. F · Original is the comparison. The three previews have matched weighted levels. The quieter app option trims each by 9 dB.

Open listen.html offline. Tap a row, replay the last tap with another sound, or play the same three ticks in order. Reset, the completion message, sound selection and playback controls belong to the audition. The practice list has four fictional items. It does not update a household, and the app has no new sound setting.

## Picture and timing

These are the app’s actual Flutter ItemRow, StoreDivider and CategoryDivider components in a 358 px wide test fixture with bundled fonts and system emoji. The native strike runs from left to right with the existing easing over 180 ms. The fade and close take a further 260 ms. The name and quantity are struck together. The count changes after the close. A moving edge clips the text during that close, as in the app.

Tap time is time zero. G’s strongest contact is 58 ms into the stroke. F peaks at 7.8 ms in both versions. The MP4s use the same picture and sample placement for each take. The light and dark movies run at 60 fps. The sync sheet identifies the three tap frames. The offline player uses smaller versions of the same captured rows for each possible selection in either theme. Browser and device latency can affect interactive playback.

## Rebuild from the project

Run `bash marketing/social/sound-library/strike/record.sh` with the app’s dependencies prepared. It stages a temporary Flutter test next to the app’s font helper and removes it when finished. Set EMOJI_FONT to a compatible color font if needed. Then run `python3 -B marketing/social/sound-library/strike/make.py` with NumPy, Pillow and FFmpeg. The inputs are the original F and G WAVs from the previous round. Use `--publish-only` for player or packaging edits after the media build. Outputs go to marketing/social/out/strike.
