# Pop · app review 02

## Direction after round one

Advance **A · Pop**. Keep the playful tone and the alternating corner radii on the raised button. The illustrated apple check remains a candidate. The existing production mark stays in use. **B · Pantry** could inspire a campaign for hobby cooks. Its familiar food styling made the list feel generic. **C · Signal** is retired. The visual language suggested an audio player. Voice remains a useful way to put an item on the list while cooking.

Personal themes came up through repeated requests from a member of the founding household. That is a reason to prototype them. We have no adoption data or decision to ship them. The four characters, their names and all color combinations are new proposals.

## One decision first

**Would you want to see the character every day?** Stay on Market and Tomato. Compare Full art, Items only and Color only before trying a different palette. The middle option keeps the little grocery illustrations and returns 44 px of vertical space. Try the same comparison on a long list.

My starting point is Market with Items only for a busy list. Try the larger character where it has space, such as a new list, the last check, an invitation or a social post. Keep the character out of the way of the result. A customer who likes the full treatment could choose it.

| Trial | Question | Watch for |
| --- | --- | --- |
| Market | Does a strong shop sign and an illustrated list make checking items feel satisfying? | How quickly you find the next row. The scallop edge should still identify Pop without a character. |
| Notepad | Does a rule down the left help your eye move along the checkboxes? | Names compete with very little art. Test circular checks for a possible radio-button reading. |
| Repeat | Would the shortcut save time often enough to justify the extra height? | Try adding olive oil once. The control stays put and becomes unavailable while the item is on the list. Watch how much scrolling the next store takes. |

**Try the household scenario together.** As Ben, choose a theme and add an item. Switch to Anna. Pick a different look, check the item off and switch back. Each shopper sees the same list. Each can keep a different color scheme, art setting, light or dark appearance, language, sound preference and unfinished text. The layout selector is a shared experiment control. The local demo clears its undo history on shopper change. Preferences and edits reset on reload.

For the next check, one person should pick a look without seeing the other’s choice. See whether each can explain what the other just changed on the list. Try an ordinary ingredient, the specific yogurt someone likes and a non-food item. If a preference changes what people think a check or alert means, revise that preference.

## Proposed design rules

- **Keep the action recognizable.** A 2 px contour, alternating 17 and 6 px corners, a 4 px press depth and an explicit verb give the main button its silhouette. Smaller checkboxes echo it at 8 and 3 px in Market. Retain the same reach and action order as the theme changes.
- **Give each color one job.** In themes.json, cover identifies the theme, action fills the primary control and kicks is an illustration accent. The light and dark sets define paper, ink, muted text, rule and confirmation tint. The label and line through the name carry state even if color and sound are unavailable. Keep destructive, error, focus and offline states consistent in the real design system. They still need a separate review.
- **Personalize the view.** For a first native trial I would keep appearance settings local to each person and device, with system appearance as the default. Changing the list, item ownership or a household member’s preferences would require a distinct interaction. Explore curated themes before free color editing.
- **Keep the identity stable.** Each theme can change the cover art and palette. The recognizable mark, type, button shape and check motion should survive. Test Tomato as the default public treatment. In an ad, use a second theme when the story is about two people sharing the list.
- **Match the amount of art to the task.** One expressive character can carry an empty state or campaign. For a populated list prioritize readable names, quantity, store and the entry field. Unknown items get a neutral bag in this demo. For the app, compare it with leaving the icon slot empty.
- **Keep sound optional.** The trial uses 03-E1 on one local add, 01-G1 when the strike begins and 02-C on restoring a check. It uses the cue-sheet trial gains. A remote edit stays silent. The sound toggle starts off.

## Scope and evidence

This is a local interactive design study. The two shoppers share in-memory sample data. The prototype uses an empty bottom field, an explicit Add action, a small suggestion set and temporary feedback with undo. The current Flutter entry flow offers richer quantity parsing, store assignment, dictation and details. The demo omits those, prices, navigation, permissions, server writes and real sync.

The next native proof should compare one direction with the existing list on a real phone. Start empty, add several items, try the keyboard and dictation, undo a mistaken check and confirm that a second client sees only the intended changes. Verify large type and screen reader behavior, mute, offline recovery, two-store scrolling, price and claim controls and a list long enough to make 44 px matter. No production code or published brand guidance has changed.

## Assets and reproduction

Open pop.html from the package or design/studio/out/pop.html from the worktree. The package includes four full characters, four portraits, ten grocery illustrations, the candidate apple check, theme values and a contrast sample. All illustrated assets are vectors with the colors embedded. The system control glyphs come from [Google Material Icons](https://fonts.google.com/icons) in the Flutter SDK, converted to SVG paths. The original Material notice and Bricolage Grotesque and Inter font notices accompany the study.

From design/studio/pop, run the following with Node, Python and the repo’s e2e Playwright install.

```sh
python3 -B compile_pop.py
node check.cjs
```

The browser check samples 720 resting combinations across three layouts, four palettes, three art settings, two languages, both brightness settings and five widths from 320 to 920 px. It checks overflow, cropped names and counts, and character clearance. Separate interaction checks cover the suggestion sheet, duplicate, undo, long input, keyboard, normal and reduced motion, empty list, shared additions and independent shopper preferences. The build checks 40 text and background pairs at 4.5 or better. These tests do not establish accessibility conformance.

Review at 358 px caught a moving suggestion target, a hover treatment that looked checked, a clipped store count, cramped Notepad text and a scrim that moved with the suggestion sheet. The revised version fixes the shortcut positions, reserves the tick for a real change, adjusts the list spacing and anchors the scrim independently. The motion is input-driven. There is no auto-playing loop.
