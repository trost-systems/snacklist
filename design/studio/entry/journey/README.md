# A first trip that fits what you need

**Design study, 20 December 2026.** The first thing worth doing is getting a real item onto the list. An extra step earns its place if the answer changes the shopping trip. Someone who just finished the toothpaste should be able to leave with that one thing saved.

The [Flutter review](../TRIP.md) now connects this idea to saved groceries, voice instructions and the existing store offer behind a separate, disabled preview. Use that review for actual app screens. Use this earlier study for free-form choices and the invitation scenario.

## Review it

Run `node design/studio/entry/journey/make.mjs` from the repo root. Open `design/studio/out/market-journey.html` directly. It includes the local fonts, four Whole list palettes in light and dark, Last drop, Sprig and the grocery illustrations. The reset arrow clears the example. Tapping the current route on desktop also starts it over. A narrow screen has a route menu instead.

1. In **First list**, try Olive oil. Look at the actual list before answering anything else. Choose **Plan dinner with AI**. Pasta comes first because oil is already listed. Pick pasta and mark spaghetti and salt as already in the kitchen. The only new ingredient should be tomatoes. Go back, include tomatoes at home too and check what happens to the offer.
2. **Dinner tonight** starts with oil saved. Pick Eggs on toast and mark eggs as already at home. Expect bread and tomatoes. Leave the preview unchanged on one run. On another, accept it and continue free. The earlier oil stays on the list both times. Try the compatibility question, both plans, the billing details and the simulated handoff. Is it clear what you'd pay for and what you'd need to bring?
3. Try **First list** with Toothpaste. Compare the two example voice commands. Switch to a shared list or just keep shopping. An unknown typed item uses a generic voice example. No inference about the shopper is needed.
4. **An invitation** skips creating a list and the offer. Join Alex, see a second shopper add something, then tap a name to edit or tick the box to mark it bought. Try Undo.

The prompt on the new list is optional and dismissible. The list menu keeps the same actions available. The recipe choices use a small local vocabulary and move relevant examples up. They don't classify the entire grocery catalogue. Every ingredient is either already listed, at home, or needed. Only new items appear in the proposed addition. If there are none, the next step is to return to the list. The assistant message and result depend on the selections. The plan screen carries that meal and the added items forward.

## What this tests

**Hypothesis.** When a shopper who already uses an AI assistant sees it save precisely the ingredients they need, they can better judge whether connecting it to their own list is worth paying for. For someone who wants a free shared list, quick capture and inviting a partner are complete outcomes.

The extra effort is choosing dinner and checking the kitchen. Each decision removes a duplicate or changes the actual proposal. Anyone can take the items from the example. Premium would let a compatible assistant work directly with the person's lists in future conversations. No assistant, recipe subscription or meal plan is included. Free voice and sharing are separate. A chat answer cannot certify that an account or plan is compatible.

**Boundary.** This is an offline HTML study. The existing [first-list flow](../FIRST.md) covers the real draft, account, consent and save states. The study skips those steps. The list lives only in this tab and resets on reload. It has no network calls, telemetry, recordings, real invitations, sign-in or purchases. Copy question only writes the generic question and public connection URL after a tap. Failure falls back to selecting the text. Prices, example receipts and store controls are illustrative. Replaying a recipe is a review convenience. The actual store offer and the launch switches are independent of this study.

## Before implementing

- Give five people who already ask an assistant about dinner the task of planning a meal they would actually cook. Avoid telling them how the paid part works. Ask them to show what will be on the shopping list, explain what remains free and say what they would need after purchase. Use their words. If fewer than four can explain the boundary, or two hit the same blocker, revise it before testing sales. These criteria measure understanding. Paid conversion needs a separate experiment.
- Give a hurried shopper one non-food item and an invited shopper an existing list. They should be able to finish without touching a plan. Check discovery of the free exit, wrong-list errors and any belief that a real assistant was contacted. Verify buying and sharing separately on real accounts and devices before rollout.
- For a future experiment, compare the regular guided start and its eligible store offer with this adaptive invitation. Keep plans, prices and eligibility fixed. Assign a new eligible account once, before the paths diverge. Keep every assigned entrant in the denominator, including people who dismiss the suggestion, abandon setup or never see a price. Analyze invite and unsupported routes separately, outside the paid test.
- Use the share of assigned accounts with a confirmed paid purchase by day 35 as the primary outcome. Read annual and lifetime purchases separately, with net proceeds per entrant and refunds. Guard the time to the first saved item, first-trip completion, a second shopping trip and successful sharing. Check successful assistant use after purchase. Seeing plans or copying a question is diagnostic. Agree on sample size and a stopping rule from a measured baseline before starting. Do not infer a win from a few purchases.
- Keep item text, dietary choices, pantry answers, prompts, partner names and free text out of analytics. Review any future measurement against consent and the [event allow-list](../../../../docs/ANALYTICS.md). No events, entitlements, store changes or flags are added here.

## Repeat the checks

Install the repo's Playwright dependencies in `e2e/` and its Chromium, WebKit and Firefox engines. From the repo root run

```sh
node design/studio/entry/journey/make.mjs
node design/studio/entry/journey/check.cjs
```

Set `SL_SHOTS` to an output directory for frame review. The tests drive the built file with taps and keyboard submission. They exercise light and dark, English and German, all four themes, reduced motion, narrow layouts, invitation, free exits, switching plans, no network requests and all 270 combinations of four example recipes with each ingredient in one of three states. The clipboard is stubbed. Cart and pantry state are local throughout.
