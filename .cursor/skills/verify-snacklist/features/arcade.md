# Arcade on the List tab

The gamepad beside Edit opens six short games on the selected shopping list. The chooser and the game show the list name and number of open groceries. A win checks one real item off for everyone on that list.

## Sub-features

- `arcade-landscape` Opening Arcade asks the device for landscape until you leave. The games share one orientation preference. On wide screens the game fills the left side, with the shopping list, instructions and Undo on the right. The playfield stays still when Undo appears.
- `arcade-play` Pick an open grocery. The picker shows its quantity, brand, details and store when available. Magnets can also be dragged directly. A miss or cancelled gesture leaves the item open.
- `arcade-sync` A win moves that row into Recently used. A changed grocery needs a fresh selection. Changing lists closes the game.
- `arcade-undo` Undo brings the most recent win back, including after the last open grocery. A refused tick restores the row. Another shopper's purchase has no local Undo.

## How to get to it (user POV)

- On „Liste“ / "List", tap the gamepad „Arkade“ / "Arcade" beside „Anpassen“ / "Edit".
- „Beerenschleuder“ / "Berry Sling" and „Bananenwurf“ / "Banana Loop" let you aim at a grocery. Pull the berry down and left or draw the banana's loop to the right, then release when the dots cross the ring.
- In „Kühlschrankmagnete“ / "Fridge Magnets", drag a magnet into the basket. Tapping only selects it.
- In „Angelspaß“ / "Hook & Reel", tap the water when the hook lines up. In „Sticker-Schnitt“ / "Sticker Slice", swipe through the sticker. In „Gut eingeschenkt“ / "Perfect Pour", hold the glass and release in the green zone.
- Use „Rückgängig“ / "Undo" to bring back the last grocery. The back arrow opens the chooser. The cart „Zur Liste“ / "Back to list" shows the main list again.

## Driving it with Playwright

Preconditions: run `helpers/launch.sh --scenario arcade-four` and `helpers/doctor.sh`. Start each full game with a fresh seed.

- Two screens. Run `helpers/drive.sh arcade`. Mia opens Arcade in portrait. Resize to 844 × 390 and check that all six games fit. Mia plays Sticker Slice on the landscape phone while Noah watches on a dark tablet. Only Bananas changes to bought. After Undo both lists and all stored row statuses match the start. Return to the list and resize to portrait.
- Entry. Click the button "Arcade", then the button named for a game. The open count reads "4 left". Select a grocery using the button whose name begins "Select to play: ".
- Game. Use the bounds of `[flt-semantics-identifier="arcade-field"]` for gestures. Complete four plays. Expect "All checked off!", then tap "Back to list" and find all four under "Recently used". Check the four stored statuses through a second member's session.
- Cleanup. Run `helpers/cleanup.sh` after verification.

## Gotchas

- The two shooters never snap to a grocery. A guide that misses is a miss.
- A browser, split-screen window or tablet may keep its current orientation. Portrait stays playable. On a phone, check that opening Arcade rotates the chooser, changing games keeps it sideways and leaving restores normal rotation.
- Earlier purchases can be put back from [Recently used](./tick-and-undo.md). Undo inside the game only applies to the last win.
- Browser verification uses simulated device sizes. Physical iOS and Android touch handling and native screen reader actions haven't been checked.
