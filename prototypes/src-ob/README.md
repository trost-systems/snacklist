# Round OB

From prototypes/src-ob run `npm ci`, `npm run build`, then `npm run verify`.
Node 22+ and Chromium at /usr/bin/chromium (or VERIFY_CHROME) are expected.
The dependency-free build reads Flutter Market Pickle tokens, assets and
localized strings, then emits the static overview, round and local bundles.
The shell, overview history and licensed fonts come from HA at 1373ec64.

Serve prototypes as the web root. OB-W v6 is the default at /onboarding/ob/?o=obw.
Choose dinner or groceries, select pantry items to exclude or groceries
to include, then open the live mock list. The scripted dinner takes four
taps across three screens including the list (tomato pasta, oil and salt
at home, Show my list). There is no timer, preview gate or household survey.
Group by store and the Premium offer are optional actions on the list.
The offer is also in More. Append &step=pay for direct price comparison.

- /onboarding/ob-v5/?o=obw uses the exact JS and CSS from 8c279ad7.
  Only the HTML asset references point to versioned filenames. Its original
  local preference key remains separate from the new v6 store-only key.
- /onboarding/ob-v4/?o=obw remains the c38e6bf3 comparison with in-memory
  preferences. The build leaves both snapshots untouched.

The example chat was removed. No list goes to an assistant. Sign in to
simulate backup and reveal Invite member on an owned list. The demo shows
a code without sending anything. Reloading discards the mock list.

For the original dinner comparison try
/onboarding/ob/?o=ob2&lang=de&theme=light&text=150&step=pay
or use the jump controls. Jumps reset the demo. Sample join code is 246810.
In v6, choosing Done with the store checkbox checked saves only store names
to snacklist.obw.storePreferences. Back cancels. Clear saved stores in More
removes them. An unchecked box leaves existing saved stores unchanged.
All other state is in memory.
No analytics, real sharing, authentication or payments are involved.
Restore simulates an existing yearly purchase when none was made.
OB-W v6 defaults to US for English and DE for German. Use the Storefront
control or append &store=DE, &store=US, &store=GB or &store=AU to pin
a storefront across language changes. Remove store from the URL to follow
the language again. See [LEGAL-COPY.md](LEGAL-COPY.md) for all pricing
sources and the bilingual review inventory. Today and OB1–OB5 retain their German storefront.

OB-W uses the recorded Apple App Store prices for all four storefronts.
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

verify.mjs uses 20 ms Playwright pacing for image loads and measures screen and tap counts for the free walkthrough to the list. It chooses the first row for single-choice questions, one
starter where needed, two pantry items for OB2, two stores and two staples
for OB4, and the six-item sample for OB5. It declines consent and defers
sharing. Decision groups are a manual design count. Times are modeled.
Screenshots are written to prototypes/src-ob/node_modules/.cache/ob to leave tracked docs untouched.
