# List arcade · option 02

Each recording starts on the List tab in the dark English release web build.
Tap the gamepad next to Edit and choose a game. The four groceries are
Bananas, Apples, Bread and Milk. Each recording ends with “All checked off!”
and a return to the main list, with all four items under Recently used.

| Game | 844 × 390 | 390 × 844 | Gesture |
| --- | --- | --- | --- |
| Berry Sling | [Landscape](landscape/berry-sling.mp4) | [Portrait](berry-sling.mp4) | Pull down and left, then let go |
| Banana Loop | [Landscape](landscape/banana-loop.mp4) | [Portrait](banana-loop.mp4) | Sweep right and release |
| Fridge Magnets | [Landscape](landscape/fridge-magnets.mp4) | [Portrait](fridge-magnets.mp4) | Drag each magnet into the basket |
| Hook & Reel | [Landscape](landscape/hook-and-reel.mp4) | [Portrait](hook-and-reel.mp4) | Tap as the hook lines up |
| Sticker Slice | [Landscape](landscape/sticker-slice.mp4) | [Portrait](sticker-slice.mp4) | Swipe across the sticker |
| Perfect Pour | [Landscape](landscape/perfect-pour.mp4) | [Portrait](perfect-pour.mp4) | Hold the glass and release in the green zone |

The portrait recordings are Terra’s original runs. The landscape recordings use the
same pointer gestures with the new layout. Each take used a separate fictional
household seeded with [`arcade-four`](../../../test/fixtures/scenarios/arcade-four.yaml)
on local Supabase. A signed-in session confirmed four bought and zero open after
every game.

## Landscape layout

<img src="landscape/phone.png" alt="Sticker Slice with the grocery picker on the right, phone" width="43%"> <img src="landscape/tablet.png" alt="The same round on a landscape tablet" width="55%">

The phone and tablet screenshots use browser viewports. Browser recordings keep
a fixed orientation. An iPhone 17 Pro simulator running iOS 26.2 separately
exercised the Arcade route and iOS orientation code in a small Flutter host.
Opening from a 402 × 874 screen showed the 874 × 402 chooser. Closing it
returned the host to 402 × 874. Starting in landscape left the host in
landscape after exit.

## Two shoppers on the same list

A [separate journey](../../../.cursor/skills/verify-snacklist/journeys/arcade.mjs)
checks sync and Undo. After the first win, Mia sees Undo on her phone and
Noah sees Bananas under Recently used on his tablet. Undo restores the
same item on both screens. The journey compares the ID and status of every
row with the starting set.

<img src="phone-undo.png" alt="Mia can undo Bananas after it synced" width="22%"> <img src="tablet-sync.png" alt="Noah sees three open groceries and Bananas under Recently used" width="64%">

To repeat this check from the repository root, use a local verification
stack with a dedicated port block as described in the
[verification guide](../../../.cursor/skills/verify-snacklist/SKILL.md).

```sh
helpers=.cursor/skills/verify-snacklist/helpers
"$helpers/launch.sh" --scenario arcade-four
"$helpers/doctor.sh"
"$helpers/drive.sh" arcade
"$helpers/cleanup.sh"
```
