# Round OB

From prototypes/src-ob run `npm ci`, `npm run build`, then `npm run verify`.
Node 22+ and Chromium at /usr/bin/chromium (or VERIFY_CHROME) are expected.
The dependency-free build reads Flutter Market Pickle tokens, assets and
localized strings, then emits the static overview, round and local bundles.
The shell, overview history and licensed fonts come from HA at 1373ec64.

Serve prototypes as the web root. The default OB-R2 route is /onboarding/ob/?o=obw.
OB-R2B uses /onboarding/ob/?o=obr2b. Both start with the OB5 paste field.
The preview updates as you type. Blank Continue leaves the list empty.
OB3 household choices follow. Share list opens simulated account creation
when signed out, then immediately shows the demo invitation. Text export
requires no account. Continue advances from the text preview and Back
returns to handoff. The inline preview has its own Back control.
Join is available at entry and handoff. It requires sign-in and code 246810.
Joining from entry asks the household question after code validation. A nonempty
private draft stays separate and accessible after joining. Only the owner
or an admin can invite others. A joined member can still export text.
The paywall illustrates the assistant tick_items action on open items.
It labels sample data for empty and demo joined lists and never changes
the actual list or calls an assistant.
Setup shows the actual result for 1.2 seconds. OB-R2 always shows Premium.
OB-R2B goes directly to consent for Just me. The other answers show Premium.
Close or continue free leads through optional consent to the editable list.
Purchases and restores show the simulated result first. No answers are
persisted or transmitted. Jump controls reset the demo with sample data.

### Comparing motion

Append `&anim=0` to either route for still frames, for example
`/onboarding/ob/?o=obw&anim=0` or `/onboarding/ob/?o=obr2b&anim=0`.
The URL preserves the setting through steps, variant changes and reloads.
Remove the parameter to restore three-second silent CSS loops. The system
preference `prefers-reduced-motion: reduce` always shows the finished frames.
The clips use local assets and never control navigation or setup timing.

- Paste shows the parser removing a duplicate. Entering items replaces the example with the live draft.
- The household screen illustrates Premium checking off the first item in chat. Empty drafts use a labelled example. The clip never checks an item on the real list.
- Handoff shows Alex adding eggs and the same item appearing for you.
- The optional store editor shows milk and toothpaste grouped by store type.

Entry, household and handoff decisions all precede setup. The only automatic
transition is from setup to the offer or, for OB-R2B without an offer, to consent.

### Frozen versions

- /onboarding/ob-v6/?o=obw preserves 411e75a2, including the original OB1–OB5 comparisons.
- /onboarding/ob-v5/?o=obw uses the exact JS and CSS from 8c279ad7.
  Only the HTML asset references point to versioned filenames. Its original
  local preference key remains separate from the new v6 store-only key.
- /onboarding/ob-v4/?o=obw remains the c38e6bf3 comparison with in-memory
  preferences. The build leaves all snapshots untouched.

No analytics, real sharing, authentication or payments are involved.
Restore simulates an existing yearly purchase when none was made.
The demo defaults to US for English and DE for German. Use the Storefront
control or append &store=DE, &store=US, &store=GB or &store=AU to pin
a storefront across language changes. Remove store from the URL to follow
the language again. See [LEGAL-COPY.md](LEGAL-COPY.md) for all pricing
sources and the bilingual review inventory.

The demo uses the recorded Apple App Store prices for all four storefronts.
Yearly and Lifetime prices were verified in App Store Connect on 2026-11-11.
The 2026-12-30 readbacks confirm GB yearly (£21.99) and all four monthly
prices. GB monthly uses Apple's £3.99 throughout. Google Play recorded
£3.39 for the same plan.

Groceries go to the first selected grocery store. Recognized household
items prefer the first selected drugstore. If neither has a suitable match,
the first stop wins. This keeps similar items together without guessing
which store stocks which item. Move to store overrides the default per item.
Use ?o=obw&step=pay&billed=1 to simulate a still-billed subscription and
select Lifetime to exercise the second confirmation.

verify.mjs uses 20 ms Playwright pacing, exercises both flows and checks the
storefront and plan matrix in English and German at 100% and 150% in both themes.
Screenshots are written to prototypes/src-ob/node_modules/.cache/ob to leave tracked docs untouched.
