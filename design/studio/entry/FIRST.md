# Market · the first list

**For review, 20 December 2026.** You’ve run out of oil and dinner is still on the stove. Can someone put it on the list before the next thing needs their attention?

## Walk through it

Open `design/studio/out/market-first.html` after rebuilding. The two shorter films are also embedded there. Each step in the walkthrough waits for a tap. Switch colours or brightness at any point. The review uses [captured Flutter screens and measured touch areas](../../../app/test/onboarding/market_first_review_test.dart). It accepts no credentials, makes no connections and records no decisions. The screen omits the operating system keyboard, status area and home indicator.

1. Choose **Get started**. Either answer about usage data leads to **Your first list**. The notice stays readable and its choices carry equal weight.
2. Tap **Olive oil**. Try the small cross and choose another staple. Return to the oil. Continue straight to the account or try **Name and stores**. Pick REWE and compare Cancel with Done.
3. **Type** tries “2 bananas” using local suggestions. **Join** tries a code with a private draft. Compare it with **Pick → Join with a code** before choosing anything. Which list is shared? What happens to your groceries?
4. **Shop** is a separate signed-in example. Add olive oil, close details, check it off, then Undo. Compare the first prompt with the finished trip. The item stays above First steps and the checklist fades before the last row moves.
5. The simulated-phone gallery follows real local sign-ups across reloads. A store added to the list is available to choose. It does not assign every item to that store.

The inline version pairs Pickle in light mode with Berry in dark mode. The full file includes both modes of all four themes, a returning shopper, a retry, German at up to 310% and a 640 × 320 screen. **Start** and **Shop** are distinct situations. In the first film the person already answered the optional usage question. The cut from account creation to the signed-in example leaves sign-up and name entry off camera.

After saving a real first item, [try the optional shopping example](TRIP.md). It has a separate preview flag.

## Rules to carry forward

| Moment | What goes on screen | Why |
| --- | --- | --- |
| Notice the last drop | One action in progress, an uncluttered Sprig signature, one line of practical help and one raised button. Use the existing [illustration](../campaign/last-drop.svg). | The scene names the problem before introducing the software. |
| Pick a first item | Offer oil, milk, salt and toothpaste. Keep a familiar field and a way to start empty. Show list settings on one quiet line. | The four items are a working set, including one thing outside the kitchen. The first tap must earn its place by creating a real row. |
| Type | Reuse the full-height [picker](FOCUS.md) and its fixed close chevron. Preserve the typed amount. Use only bundled suggestions before sign-in. | A personal list has no shared shopping history yet. |
| Keep the draft | Say where it lives. Removing one item leaves the rest. Save the private intent, text and generated item ID together. | A reload or a retry must not lose the item, create duplicates or put it in a different household. |
| Change course | Check the code and show the audience. Warn only when a private draft has changes. A destructive choice gets an outline. Cancel keeps the draft intact. | Joining someone’s list never contributes the contents of a private draft. |
| Return signed in | Start a new list with the same four controls. Selecting a staple immediately uses the normal item operation and opens compact details with the keyboard down. | The pattern means the same thing on both sides of sign-up. |
| Finish shopping | Leave **Recently used** and **Undo** available. Keep the starter suggestions out of a finished list that has history. | Finishing a shop is a success. No immediate request to start again. |

Use [MarketLastDrop and MarketStarters](../../../app/lib/design/market_first.dart) for this art and grid. The grid measures the translated labels at the chosen text scale and stacks when needed. The short landscape layout moves the illustration beside the content. Larger type uses a smaller heading token with the full platform scale. Legal links scroll with the sign-in form if space is tight. Widgetbook has **Studio → Market → theme → Erster Artikel** in German and English, with local selection and Undo.

## Scope and evidence

- The [Market preview](../../../.cursor/skills/verify-snacklist/features/quick-add.md#market-preview) remains off by default. Putting the first private item ahead of list settings also needs [independent lists](../../../docs/INDEPENDENT_LISTS.md). A signed-in session determines the actual list model. Grouped households retain their setup choices and order. The existing consent, approval, membership and billing rules still apply.
- The [device draft](../../../app/lib/onboarding/onboarding_cubit.dart) survives a reload. The account flow saves it. A failure keeps the draft available for retry. The ordinary [sign-in name read](../../../app/lib/session/your_name.dart) can try once more when the API reports a just-issued session is ahead of its clock. Sign-out, a different account or a newer read cancels the pending retry. No saves or expired sessions are retried by this change.
- [Functional tests](../../../app/test/onboarding/market_first_test.dart) cover an empty start, duplicated input, store edits, returning shoppers, consent, keyboard input, late flags, a failed setup and the transition before the last checkbox closes. The [local verification recipe](../../../.cursor/skills/verify-snacklist/features/onboarding.md#market-first-list-preview) tests the two server switch states with disposable data.
- Before a release, try fresh installs with a real keyboard, VoiceOver and TalkBack. Verify sign-in with each enabled provider, interrupted callbacks, invite links, and the very first shop with someone who has never seen the design. Watch what they do before explaining the controls. Keep the two films silent. No sound or native splash change ships here.

## Rebuild and verify

Use the [studio prerequisites](FIELD.md#rebuild-and-verify) and repository-pinned Flutter SDK. Start with a new output directory. Set `SCREENSHOT_DIR` only for these two suites. The artwork exporter checks the existing PNG with `--check` and rebuilds it when run without that argument.

```sh
set -eu
node design/studio/entry/last-drop.cjs --check
export SCREENSHOT_DIR="$PWD/design/studio/out/first-frames"
export MARKET_FILM=first-pickle-light
mkdir -p "$SCREENSHOT_DIR"
(
  cd app
  ../.fvm/flutter_sdk/bin/flutter test --no-pub -j 1 --reporter expanded \
    --update-goldens --dart-define=APP_URL=https://snacklist.invalid \
    test/onboarding/market_first_test.dart test/onboarding/market_first_review_test.dart
)
node design/studio/entry/first.mjs "$SCREENSHOT_DIR"
node design/studio/entry/first-check.cjs
```

The [builder](first.mjs) writes `market-first.html`, `market-first-inline.html`, `market-first.mp4` and `market-first-shop.mp4` to the ignored studio output directory. The films use 30 fps Flutter frames with reading pauses. The [offline check](first-check.cjs) exercises 34 stops, 68 combinations in the inline edition and 272 in the full one, at nine widths across Chromium, WebKit and Firefox. It checks downloads against the original MP4s.

The optional phone gallery appears when six additional captures are present. Use `first-web-{type,draft,signed}.png` for the English simulated phone and `first-web-{first,german,active}.png` for the German one. Use fictitious data, keep credentials and personal information out of every frame and keep the exports local.
