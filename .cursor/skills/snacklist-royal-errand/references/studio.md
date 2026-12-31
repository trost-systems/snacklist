# Royal Errand studio

Run commands at the repository root. The skill includes the film checker. Story work and checking a supplied master with FFmpeg and ffprobe work without the production files.

## Find the production files

The editable studio lives separately from Git. Look for `marketing/visual-studies/party/royal-errand/studio/README.md` in the Snacklist workspace. For a fresh checkout, look for the matching `Royal-Errand-studio-*.zip` in the team's private production files or Notion. The **Snacklist sound library** editor pack contains just the audio. A finished film or a sound pack alone cannot restore the scene rigs.

Extract the studio archive into an empty directory such as `build/royal-errand/`. Set `royal=build/royal-errand/royal-errand` in the examples below. Keep `quest.png` next to the `royal-errand/` directory for the pilot. Read `$royal/studio/README.md` and check for the scene scripts, artwork, fonts, soundboard and both sign-off masters. For revisions, inspect the matching film and poster alongside the scene source. The review archive supplies these separately. Preserve local edits when restoring a snapshot.

If inputs are missing, identify what the requested shot needs. Continue any story work or checks that the available files support. Keep working files, review renders and private links out of the public repository.

## Check the products

From the repository root, `node design/studio/products/check.mjs --scene royal` checks the existing series vocabulary. For a new episode put its exact names, one per line without notes, in a local shot list. Run `node design/studio/products/check.mjs --file items.txt --out take-art` with a fresh target. Use that [illustration kit](../../../../design/studio/products/README.md) to check the phone against the matching object in the tapestry. Keep its silhouette and distinguishing detail even in a woven treatment. Popping corn is still kernels when it goes on the list.

Include quiet props that are shopping items, neighbours behind a popup, suggestions, food named by the assistant, checked items, the poster and crops. Require a dedicated illustration even for a photographed product. Fix any missing or wrong drawing before filming. A shared set of words or a passing media check can't prove a new script or frame was covered. Compare the actual frames with the shot list at phone size. Keep the approved studio source intact and make a separate revision when changing a film.

## Find the closest reference

| Need | Look at |
| --- | --- |
| A responsibility changes hands in a continuous shot | `cooperative-quest-handoff.mp4`, about 12–20 s |
| A transaction, loss, run cycle or Undo | `02-the-runaway-cheese.mp4`, `studio/cheese.js` |
| A play bow, chair pull or paw passing food | 01 at 0–10.8 and 18.9–24 s, `studio/thirteenth.js` |
| Wings closing around a post or a foot shifting from support to grip | 08 at 1.6–3 and 19.1–22.6 s, `studio/pigeon.js` |
| Gripping a tool, catching a toss or pouring from a spout | 11 at 0–11 and 16.7–22 s, `studio/pancake.js` |
| A quill grip, a reach that recoils or a bent foreleg | 07 at 7.6–13.9 and 14.8–22.3 s, `studio/hay.js` |
| A seated hound with one paw holding an apple and the other hanging free | 09 at 19.5–23.6 s, `studio/toll.js` |
| A quiet reveal or an assistant conversation | `03-the-dragons-day-off.mp4`, `studio/dragon.js` and `studio/phone.js` |
| Physical comedy, connected spaces or live sync | `05-one-lemon-by-air.mp4`, `studio/lemon.js` |
| Two characters acting on one prop, then a list without a brand header | `10-the-siege-of-sandwich.mp4`, `studio/sandwich.js` and `studio/phone.js` |

Before animation, sketch a handful of key frames. Specify the initial state, hand or paw contact, transfer, reaction and resulting state. Decide where signatures, quantities or ticks appear, where the eye should wait and which frame can be the standalone poster. Plan the final phone timing now. The story, portrait and demo together run about 32–40 seconds before the sign-off. Preserve the joke's timing if the idea needs a different duration.

## Cloth and characters

- Full-bleed 4:5. A 15th-century Flemish millefleurs wool tapestry, midnight navy meadow, madder red, antique gold, forest green and cream flax. Small embroidered wildflowers, visible irregular yarn, heraldic profiles, sober faces. Keep the hero silhouette clear against the ornament. Avoid modern cartoon expressions, glossy 3D surfaces, added frames and a second logo at the bottom.
- Sir Biscuit is a long-bodied ivory hound with floppy light brown ears, a narrow muzzle and a red harness with a gold buckle. Lady Goose is white, with an orange bill and feet, a small coronet and a red embroidered cape edged in gold. Keep the same figure proportions, accessories and facing direction through a cut. Keep the original materials and props. Reuse an existing rig where the silhouette, line of action and joint spacing fit the pose.
- For new art inspect `../quest.png` relative to the working set, the current posters and `studio/art/`. The prompts in `art-direction.md` include stills with title ribbons. For film, separate clean scenery, foreground objects, movable figures and a blank parchment. Draw legible live lettering in the renderer. Keep an unaltered reference. If a promised prop was striped crisps, show those very bags at the feast.
- Animate from joint pivots and points of contact. Use the clean thigh, shin, hock and paw construction in `cheese.js` for the far side. Darken far limbs slightly. Inspect both extremes and the crossing pose against the background. A cutout carrying a piece of its neighbour shows up mid-stride. Plant paws, hinge the jaw or head to the load, then let momentum take over when contact breaks. No rubber-sheet distortion of a single still.
- In a tracking shot use a common world origin, ground, scale and camera for actors, props and bystanders. Advance a rolling object by distance divided by radius. Keep relative size consistent across release, bounce, chase and cuts. Overlap figures in the same scene. A second independently scrolling strip makes the chase look detached.
- For handoffs keep the object and parchment pinned. Let the old name disappear, let the newcomer enter and look, then write the new name. Let a viewer see possession before loss, an open task before a volunteer, and an empty space before a replacement. A stitched wipe is useful for a location or time change.

### Make a rig for the pose

A **cutout rig** is the set of artwork pieces, pivots and rules that move them. A **pose swap** replaces a drawing at the same attachment point when a gesture changes. Plan the silhouettes for each shot before cutting the sheet.

1. Make a short pose sheet with the resting frame, preparation, biggest bend, contact and release. Compare the same shoulder, elbow, wrist and fingertips across the row. Check how far a hand or paw should reach in relation to the head and chest. Establish the lengths and the bend direction before animating.
2. Remove the existing limb from the torso mask. Inspect the uncovered fabric. Cut upper arm, forearm, cuff, hand and any moving fingers separately where the action needs them. Use a new drawing for a pinch, open reach or weight-bearing paw. Keep the original weave and use rounded overlaps. An edge from a different limb or a straight rectangular cut must never show at the bend.
   For a hand that looks swollen or stiff, start with a complete pose from the character sheet or generate one using the original as a reference. Ask for the same sleeve and wrist in each gesture, with the prop already in the grip. Check finger overlap and hand size against the face. Keep the relaxed fingers together and cut out just the digits that need to move. See `studio/art/steward-hands.png` and the prompt in `studio/art/seven-nine-prompts.md`.

3. Put the prop contact in local coordinates. For the steward, the feather passes behind the thumb and in front of the fingers. On the separate reaching hand, the fingertips meet the crust in succession and the index lifts just before the wrist recoils. The horse’s forearm, knee, cannon, fetlock and hoof bend around the planted shoe. For the hound, the seated elbow belongs under the chest. Let the lower leg swing with a small delayed rotation of the paw.
4. Use `studio/poses.js` for grain, outlines and fixed-length joints. `bendAt` rejects a target outside the limb’s reach. Adjust the target, shoulder or torso if necessary. Keep wrist angles plausible and silhouettes separate through the whole arc. Check behind each turned piece and along the inside of a bend. Protect the face from moving foreground props.
5. Inspect the quiet hold as well as contact. Look at 358 px and at full size. Step the swing extremes and ±2 frames around each grip change, press, handoff and release. The poster uses the same rig and the same pose as its frame. Have a fresh reviewer check the isolated frames for unintended readings.

### Review a transfer in motion

- For a shared prop, write down who supports it before, during and after contact. In 01 the hare leans in, sets down its gift, then draws its paw back before Sir Biscuit lowers his nose. A reaction that starts one beat early can turn a thank-you into a bite.
- Keep the supporting foot on the ground through a weight shift. When a drawing changes from a flat foot to cupped toes, keep the same shank and replace only the digits at their common pivot. View the frame on each side of the swap at 40 ms intervals.
- Derive release and catch positions from the actual moving prop at the two instants. In 11 the pan moves between launch and catch. The whisk disappears behind the batter surface, while the flying pancake passes in front of the plate. Check every frame where the depth order changes. An object can vanish for a single frame between two clean stills.
- Review at normal speed to judge intent, then use an isolated half-speed crop to check anatomy. Preserve every frame and double the time between frames. See `studio/movement-proof.py` and the chapter list in `studio/01-08-11.md`. The unmodified masters stay at 25 fps.

## Build the picture

Use the repository's Snacklist UI craft references when composing new phone visuals. Show the real action with the series' simplified illustrated UI, a full-size list and just enough neighbours to see insertions or removals. Start with the list title and count or a generic assistant conversation. Reserve the Snacklist icon and name for the ending. Use Bricolage Grotesque for headings, Inter for UI, navy type, honey for new and mint for a tick. Carry a woven item image across the cut. Allow a short touch ring at the finger location. Avoid invented controls, system chrome, vendor chat styling and footer explanations. Check at 358 px wide.

The canvas is 1080 × 1350 at 25 fps. Design coordinates use W = 1254 and H = 1.25 W. Seek from absolute seconds. The portrait starts at the last cut, and the phone fills the frame 2.4 s later. Show the actor whose screen it is. Keep each chat turn on screen long enough to read before the next, then let list changes arrive individually. Finish on a legible result. These are play-once films.

For a new episode, add the scene script to `stage.html`, a programme and explicit render branch to `stage.js`, and the correct portrait and phone branch to `phone.js`. Check the existing fallback branches for 05 before adding another ID. The art loader takes PNG basenames as keys. Register the name, proof moments and measured output gain in `film.cjs`. Set the poster time on a multiple of 0.04 s. The encoder writes it only when a frame is within 0.01 s. Register duration and music in `score.py`, score level in `soundboard.py` and visible cue times in `actions.csv`. Keep cut lengths and music bars aligned.

## Ending and export timing

Hold the completed list through the end of the score. The programme length, score WAV and screening room’s `data-outro` use that same time. The displayed duration is 2.4 seconds longer. For example, 10 cuts at 39.6 s and ends at 42 s. `data-phone` still jumps to the first full phone frame.

Use [Dewdrop](../../../../design/brand/market/README.md) once. A private studio archive may automatically append an outdated ending. Before export, point its picture and sound inputs at `design/brand/market/dewdrop/dewdrop-4x5.mp4` (video stream only) and `dewdrop.wav` (cue 17-DW). Refresh any cached soundboard references to match the current cue sheet. If the editor adds the close separately, disable the automatic append. Leave the episode score out of the ending.

Start the WAV and picture at the same instant and preserve the 128 ms lead. Convert the 30 fps picture to exactly 60 frames at 25 fps using `fps=25:round=near`. Resample the 48 kHz WAV to 44.1 kHz stereo. The MP4 already has audio, so map only its picture when mixing the WAV. Check the exported MP4 from the last phone action through the final note. The canvas proofs stop before this shot.

## Score and sound

Use [Soundboard and timing](soundboard.md) and the approved 17-cue pack. The episodic score keeps its own lute, pipe, percussion and physical sounds. The shared action layer covers the tapestry and the demo. Dewdrop plays only at the end. On a revision preserve the seeded accompaniment, score length, level and unrelated action times.

## Render, compare and deliver

Use Node with the repo's `e2e/node_modules/playwright` and Chromium, ImageMagick 7, FFmpeg with libx264, and Python 3 with NumPy. Replace 05 and its times with the episode being worked on. For a picture edit, check proof stills first.

```sh
royal=marketing/visual-studies/party/royal-errand
studio="$royal/studio"
check=.cursor/skills/snacklist-royal-errand/scripts/check_film.py
node "$studio/film.cjs" proof 05
node "$studio/film.cjs" proof 05 11.58,11.62,11.66,11.70,11.74
python3 "$studio/score.py" 05
node "$studio/film.cjs" export 05
python3 "$check" "$studio/film/05-one-lemon-by-air.mp4" --signoff design/brand/market/dewdrop --sheets "$(mktemp -d)" --at 11.66 14.53 27.78
```

For an audio-only revision, first check that the studio MP4 has the reviewed picture and final sign-off. Keep the public copy beside the player intact until the check passes. The remix command copies the picture, discards the old audio and mixes the new score and the 17-DW WAV once.

```sh
python3 "$studio/score.py" 05
node "$studio/film.cjs" remix 05
python3 "$check" "$studio/film/05-one-lemon-by-air.mp4" --original "$royal/05-one-lemon-by-air.mp4" --signoff design/brand/market/dewdrop --sheets "$(mktemp -d)" --at 17.13 18.83 25.21 27.68 29.99 32.4
```

The checker decodes the master, checks streams and duration, reports loudness and optionally compares compressed picture hashes. Use `--signoff` for the standard ending. It compares all 60 frames and the stereo sound at the cut with the approved masters. Omit it for an earlier draft without that ending. Its sheets include a one-second overview and compact frames about 80 ms either side of selected beats. Inspect frames and listen at the actual cuts. Step any suspicious contact at 40 ms intervals. For new visuals, review the poster alone, watch muted at phone width, then watch with sound. Note checks you couldn't perform.

Keep proof files separate. After review, deliver the finished MP4 beside `screening.html` with its matching PNG poster for a new film. Keep the player, phone jump, studio notes and story status aligned. An audio-only revision leaves the poster intact. Preserve unapproved drafts and avoid publishing on the strength of a local review.
