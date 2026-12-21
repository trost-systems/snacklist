# Snacklist · brand review 01

> **Round two is now available.** [Pop and personal themes](pop/NOTES.md) records the first review and the new proposals. This page preserves the original comparison.

**The decision for this round is which idea deserves a second draft.** Everything on the board is open, including the mark, name treatment, palette, composition, product controls and sounds. The existing kit remains the published reference.

## Start with a moment

You tilt the olive oil. One drop. The pan is hot, your hands are busy, and by the time you sit down to make a shopping list the thought is gone.

**Put it on the list before you put the bottle down.**

That’s the first promise I'd test. The next one is the relief of finding it there when either of you shops. In between, the product should take as little attention as possible. The phone, a speaker in the kitchen and an agent planning meals are three ways to keep that promise. Lead with the food and the person who needs it.

Our first audience hypothesis is households in which different people notice, finish and replace everyday things. Try the same promise on three jobs.

| When it happens | What the person should be able to do | What builds trust |
| --- | --- | --- |
| The last drop of oil goes into dinner | Say it with occupied hands | Hear or see which item was added, then keep cooking |
| The last cup of a partner’s favorite yogurt is gone | Add the right variety immediately | The other shopper can identify it at the shelf |
| Supplements run low over breakfast | Type the name once, without organizing it first | Find it again on the right list when shopping |

The yogurt and the variety are illustrative. These are scenarios to test with people, without attributing invented stories to a customer.

## A five-minute review

1. **Look for five seconds.** Start on Website. Switch A → B → C with the oil held constant. Hide the screen. What was being sold? What was the moment? Which detail can you draw from memory?
2. **Try the job.** In App, replace the prefilled example with “Magnesium” and press Enter. Check it off and undo. Try the voice simulation with an empty field. Look away after tapping. Would you trust that it worked? Try with sound off first.
3. **Change the subject.** Select Yogurt and compare the Campaign designs at phone size. Can you tell that each pair belongs together? Would someone understand the product without reading the caption? Switch between the organic and paid copy.
4. **Stress the system.** Use DE, Dark and Large type in App or Controls. In Controls use Tab, Space and Enter, compare the small marks, then open the current Flutter screenshots. The surrounding review tools stay in English.
5. **Leave a short verdict.** Pick the strongest version per surface. Open My shortlist, write one reason to keep a detail and one reason to change a detail, then copy before leaving. A blank choice is useful. Selections stay in memory and disappear on reload.

The HTML runs locally. No microphone, account, list writes, analytics or publishing. The same sample stays in view as you change direction. Changing the language or scenario starts that example again. App is a simplified interaction study. Checked rows stay visible for comparison. Controls rehearses busy and success states locally. The real list has a different row exit and handles sync.

## Three bets

| Direction | Visual rule | Strongest opportunity | What could rule it out |
| --- | --- | --- | --- |
| **A · Pop** | An outlined apple contains the check. Tangerine, dark plum, asymmetric corners, a raised Add button and a drawn underline. One oversized object caught in the act. | Own the tiny moment of noticing. The silhouette and the Add action still work at phone size. | If the illustration feels childish or the weight of the outlines slows repeated use, simplify the interior UI and test again. |
| **B · Pantry** | A sprig with a human figure, warm paper, spruce, a serif headline and a very close crop of food. Quiet, round controls. | Make the kitchen and the person you shop for feel familiar. | If people remember an olive oil brand or a recipe, reveal the added item earlier and retest product recognition. |
| **C · Signal** | Voice bars form a rising tick. A single centered waveform changes into confirmation. Electric lime against ink violet, square controls and a prominent voice action. | Make the hands-busy promise tangible in seconds. | If people assume voice is required, prioritize ordinary typed entry and keep the waveform for actual voice moments. |

**My starting choice is A.** The apple check connects groceries and completion at 24 px. The big illustration can sell the moment in a feed while the everyday list uses the same mark and much less color. Test A against B on spontaneous recognition. Treat C as an alternative interaction hypothesis. Keep the results separate until we understand why a direction won.

For the next iteration I'd try one signature movement. The last drop stretches into a stroke beneath “Olive oil”. That stroke lands under a new row while the bottle is still tipped. Reserve the strike **through** the name for buying the item. The distinction between adding and buying needs to survive silent playback and reduced motion.

## What the Astra references changed

Observed on X on 18 December 2026. Counts were visible when reviewed and can change. They indicate reach. They cannot establish whether a design helps someone add groceries.

- [Matteo’s single control](https://x.com/matteodotsui/status/2131776178218561556) had about 1.07 million views. A tiny interaction can sustain a whole demonstration. Test Add, confirmation and Undo by themselves before building a page around them.
- [toyxyz’s drawing sequence](https://x.com/toyxyz3/status/2131669576094249384) had about 8.26 million views. A legible sequence gives you a reason to watch the ending. Try the drop becoming the list entry, with a clear still at either end.
- [Peter Gostev’s ice-pop hero](https://x.com/petergostev/status/2131720868820656458) had about 296,000 views. His asset workflow suggests rendering expensive art ahead of time. Pantry uses two local WebPs. Typography and interaction stay live.
- [LangCore’s redesign exercise](https://note.com/langcore/n/nd42ecb6a14e8?hl=en) and [OhMyUnicorn’s same-brief comparison](https://ohmyunicorn.com/labs/dream-loop/webdesign-astra63/) informed the controlled comparisons. Keep the moment, benefit and language stable, then vary the visual choices together. Run a second round changing only the disputed variable.
- [Afterlight’s development account](https://developers.openai.com/blog/building-afterlight-with-astra) and [Muzli’s designer review](https://muz.li/blog/gpt-6-3-astra-for-designers/) informed the prototype and inspection loop. Check the interaction at real size and inspect frames at the point of change.

All concepts here were made for Snacklist. No art, footage or branding from these posts is included.

## What earns a place in the kit

| Round | Decision | Evidence before adopting it |
| --- | --- | --- |
| 1 · Recognition | Choose a promise and a visual direction to refine | Unaided five-second answers from people who share shopping. Rotate the first example. Record the words people use for the product, the problem and the next step. |
| 2 · Capture | Pick the fastest understandable entry sequence | Compare with the current app on the same phone. Start empty. Try one hand, full hands, the wrong list, a duplicate, a correction and a reconnect. Watch for hesitation, mistaken success and successful recovery. |
| 3 · Identity | Settle the mark, wordmark, type, colors and image rules | Try 16, 24 and 48 px, platform icon masks, single color, a store tile, an ad thumbnail, a dark header and an end frame. Verify German diacritics and fallback. Review recognizability and clearances before release. |
| 4 · System | Approve tokens and reusable interaction contracts | Prove them in Widgetbook and a real vertical slice of the app. Compare light, dark, keyboard, screen reader, long German labels, reduced motion and large text. Confirm typography and controls on a second surface. |
| 5 · Campaign | Build a family of reusable stories | Review an organic post, paid variation, landing hero and silent 9:16 cut with the same promise. Repeat with an unglamorous object like salt. Check caption legibility, thumbnail and end frame. |
| 6 · Release | Decide what ships and retire superseded rules | Version the kit, record the decision and proof, refresh brand guidance, regenerate app and web assets, then check the live flows and keep a rollback path. |

Start testing with a handful of households. Compare first successful additions and whether the other shopper can find the intended item later. Use repeated observations for design decisions. For a live campaign use consented aggregate events from landing visit through first successful add, then a later return. Check what is already permitted before instrumenting anything. Keep names, item text, audio and typed content out of analytics.

**This round ends with a direction and a reason.** The app behavior, implementation plan, public copy and launch assets each get their own review. The companion SYSTEM.md records the existing foundation and the next component decisions.
