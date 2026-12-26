# What Market should carry forward

Research snapshot · 19 December 2026 · Snacklist main at `9c6d29b9`

- Review at phone size, with a second view of the same list.
- Keep the shopping row visible while someone adds or corrects it.
- Try adding two items, correcting one, then finding an existing one.
- The other shopper should see exactly what was saved.
- Leave live accounts, network prediction, dictation and permissions outside this study.

## Which version to start from

Use the rollout in [flags.json](../../../releases/flags.json), then read the active branches in code. The old and current designs still have tests. In particular, jobs 490, 498 and 501 tell one story. The two-action merge and tick row displaced the typed choice, so the existing item itself became the target. Its hint then moved onto that item. The final version rolled out on 29 November. A test for a disabled flag or a design screenshot from job 490 alone would give a misleading answer.

Start with [Quick add](../../../.cursor/skills/verify-snacklist/features/quick-add.md) (`qa-ae2-peeks`, `qa-compact-chips`, `qa-compact-close`, `qa-device-catalog`) and [Edit item](../../../.cursor/skills/verify-snacklist/features/edit-item.md). Compare [the on-list match](../../../docs/screenshots/501/web-en-06-duplicate-hint-on-row.png) and [the editor](../../../docs/screenshots/501/web-de-09-hold-edit.png) with the current study. These links resolve from the repository.

## What we learned and what to challenge

| Moment | Current Flutter behavior or earlier proposal | Question worth testing |
| --- | --- | --- |
| Notice the last drop of oil | A single bottom field, generous hit area and no extra Add step. Start typing on desktop. A missed tap near the field must never buy a hidden item. | Does the camera help at capture time, or would people expect it beside a specific item? Test failed taps with one hand. |
| Type “2 oat” | Local parsing keeps up with the current keystroke. A chosen row keeps the quantity. Rows stay still under a finger as the server enriches the result. Enter and a tap can both add, even offline. | Does the literal reading deserve first place when a household has bought the same item five times? Compare corrections as well as time. Keep a way to enter an unfamiliar name. |
| Find the result | The real list stays readable and scrollable. Two visible suggestions leave space to see the last addition. A New tag persists during this entry session. An unrelated tap dismisses safely. | Does the tall illustrated header still earn its space with a real phone keyboard and large text? Try collapsing the illustration if the relevant row gets crowded out. |
| Correct a fresh add | The quantity, store and details controls apply immediately. Typing another item retires those controls without a Done step. No separate success banner competes with the item. Screen readers still hear the result. | Can a shopper tell which row the controls affect after three adds? Ask them to change the second one. Count wrong-row edits. |
| Find four bananas already there | The matching row explains what happened, stays actionable and scrolls into view. The typed choice and Enter deliberately create a separate entry. Earlier experiments offered merge here. | Ask for two ripe bananas for today and four green ones for Friday. Then ask for six of the same kind. Track unintended duplicates and silent changes to existing quantities. |
| Edit an earlier item | At `9c6d29b9` a tap checked off the entire row and editing required a hold or right click. The revised Flutter row reserves check-off for the checkbox. Tapping the name or details opens the editor. Dragging scrolls. Editing stages changes. Done saves changed fields only. Cancel drops them. A deliberate rename collision has its own merge and undo rules. | Can a first-time shopper discover editing? With a separate checkbox, count accidental checks, accidental editor openings and time to check five items. |
| Inspect a product | A real product reference is a proposal. A separate photo target lets a shopper inspect packaging without buying it. | Do shoppers try the name, image or checkbox first? Test a shampoo bottle beside an almost identical conditioner. |
| Invite a shopper | In this concept, switch lists from the title, then Invite alongside the intended list. The recipient and scope appear before a simulated send. | Can someone distinguish inviting a new person from reviewing access or removing an existing member? |

## Market decision · 19 December

**Tap the name or details to edit. Tap the checkbox to check off. Tap a product photo to inspect it.** Use the same targets on a highlighted match during entry. Give the checkbox the full height of the row and at least 48 × 48 logical pixels. A drag scrolls without activating the row. There is no long-press action or gesture setting. Keep right-click and F2 for desktop editing.

Peter saw people miss the hold gesture. Editing is frequent enough to deserve a direct tap. The two mistakes have different consequences. Opening an editor by mistake costs a dismissal. Checking off the last bottle of oil by mistake can leave both shoppers believing someone has already bought it.

### Why keep Undo as well

[The Flutter app](../../../.cursor/skills/verify-snacklist/features/tick-and-undo.md) names the checked item and offers Undo for about four seconds. The next check-off replaces it. At `9c6d29b9` the highlighted match skipped this snackbar. The revised Flutter implementation offers Undo above the input while keeping suggestions accessible. Recently used gives people a second chance if they notice the mistake later. Neither helps someone who never sees what disappeared.

In the prototype, a check-off from the list, a highlighted match or a photo gives the shopper the same named Undo. The action stays available while it has keyboard focus. A second check-off replaces the first notice. Recently used below the list lets either shopper return an item to its old position, including after the notice closes. The demo keeps the newest 20 entries per list and uses simple name matching. Keep deliberate check-offs to one tap.

### Evidence and limits

- A [64-person experiment at Aalborg University, pp. 8–11](https://vbn.aau.dk/ws/files/309440650/MTA191030_MasterThesis.pdf#page=10) tested a checklist with a hidden delete gesture. In the condition with no gesture cue, 27 of 32 long-press trials succeeded. Participants tried multiple versions. Success meant eventually deleting the item, with no first-try requirement. The timed hints showed no statistically significant benefit in success. The task was deletion, and there was no tap-to-edit alternative in the study.
- [Plan to Eat’s redesign](https://www.plantoeat.com/blog/2026/10/introducing-the-redesigned-plan-to-eat-app/) offers checkbox-only and whole-row completion. Its [shopping settings](https://learn.plantoeat.com/help/the-shopping-list-settings-in-the-app) pair these with tap or hold to get more options. The company gives no comparative error rates. [AnyList](https://help.anylist.com/articles/getting-started/) keeps row taps for shopping and [exposes editing with a pencil](https://help.anylist.com/articles/feature-overview-item-details/). This is a credible third design if a smaller check-off area hurts shopping speed.
- [Buy Me a Pie shoppers](https://buymeapie.userecho.ru/communities/1/topics/116-avoid-ticking-off-by-mistake) reported missing unintended check-offs while distracted and having to inspect the purchased list. [OurGroceries](https://www.ourgroceries.com/user-guide) offers alternative completion gestures and ways to find recently crossed-off items. These examples show a failure worth testing. They cannot tell us how often it happens in Snacklist.
- A [40-participant thumb-target study](https://graphicsinterface.org/proceedings/gi2008/gi2008-8/) found higher speed and accuracy with the preferred hand. Check reach with either hand. [Android’s accessibility guidance](https://support.google.com/accessibility/android/answer/7101858?hl=en) allows a small visible checkbox within a larger touch area.

### Test without giving away the gesture

Show only Anna’s resting list in **Quick add**. Hide the guide and the second phone. The prefilled Edit item scene teaches the answer. Ask someone to change four bananas to six and specify that two should be ripe. Observe the first tap, unaided completion, unintended check-offs and what they do to recover. Record uncertainty as well as time.

Ask them to inspect the shampoo photo, then check off five items with one hand. Count accidental editor openings, wrong purchases and time. Ask what remains to buy before mentioning Undo. A missed purchase that goes unnoticed matters more than a successful recovery after a prompt.

Separately, check off toothpaste and bananas in quick succession. Undo the bananas, then find and restore the toothpaste. Check the order on both screens. Repeat after letting the notice expire. Try the same recovery when an item matches during entry.

## Scope of the simulation

- Two shoppers share an in-memory list. Quick changes update it immediately, including while typing. The real app debounces typed changes. Full edits are drafts. Apply only changed fields on Done. Cancel should leave the other shopper's changes intact.
- This is a limited catalog with example due items, list-local recents, simple leading quantities, exact name matching and re-adding a checked item. Full ranking, synonyms, brand and detail parsing, store learning, unit grammar, list moves, split claims, rename merges and offline reconciliation stay in Flutter and Supabase. Preserve those paths in implementation. A missing behavior in this study is never a decision to remove it.
- Treat a physical keyboard, mobile input method, screen reader, large system type and a real second device as separate checks. Check scrolling and thumb reach on a moving phone. A drag that starts on the checkbox must leave the item alone. A browser demo cannot establish device reliability.
- Compare [compact add](../../../app/test/list/add_sheet_compact_test.dart), [visible list and duplicates](../../../app/test/list/add_ae2_list_peeks_test.dart), [stable suggestions](../../../app/test/list/add_sheet_stable_test.dart), [editing](../../../app/test/list/edit_item_sheet_test.dart) and [list and claim edits](../../../app/test/list/edit_sheet_lists_claims_test.dart) before adapting widgets. The associated decisions are in [the log](../../../docs/DECISIONS.md), especially jobs 76, 149, 322, 324, 490, 498 and 501, and the current behavior is exercised in the [add journey](../../../.cursor/skills/verify-snacklist/journeys/add-ae2.mjs).
