# Round OB

From prototypes/src-ob run `npm ci`, `npm run build`, then `npm run verify`.
Node 22+ and Chromium at /usr/bin/chromium (or VERIFY_CHROME) are expected.
The dependency-free build reads Flutter Market Pickle tokens, assets and
localized strings, then emits the static overview, round and local bundles.
The shell, overview history and licensed fonts come from HA at 1373ec64.

Serve prototypes as the web root. OB-W v5 is the default at /onboarding/ob/?o=obw.
Its seven-screen comparison uses tomato pasta, oil and salt at home, Kroger,
and one shopper. Setup advances automatically after 0.9 seconds. The editable
preview also offers a six-screen route that skips prices. Purchase adds a
confirmation screen. Renewal dates are examples based on the demo date.

Visible setup is a deliberate design choice. On entry, the prototype applies
pantry exclusions and store assignments immediately and shows the actual
items and destinations. The short pause lets shoppers inspect the result.
“Show my list” skips the pause. Both paths use the same prepared items,
including edits and manual moves when returning from the preview.

Compare /onboarding/ob/?o=obw&step=pay with /onboarding/ob-v4/?o=obw&step=pay.
The second route holds the frozen c38e6bf3 HTML, stylesheet and JS with
relative asset paths and an in-memory preference store. It cannot change
v5 preferences. The build leaves that snapshot alone. The shared images
and fonts come from the same prototype assets.

The example chat uses the current unchecked items. Pasta and avocado each
have a matching recipe, with a green salad as the fallback. The mock
compares exact item names ignoring case. Nothing goes to Claude. The
partner preview also leaves the list untouched. Backup shows a simulated
successful sign-in and sync. Reloading discards the demo list.

For the original dinner comparison try
/onboarding/ob/?o=ob2&lang=de&theme=light&text=150&step=pay
or use the jump controls. Jumps reset the demo. Sample join code is 246810.
Only “Remember preferences” writes to this browser’s local storage.
Clear saved preferences in More removes them. All other state is in memory.
No analytics, real sharing, authentication or payments are involved.
Restore simulates an existing yearly purchase when none was made.
OB-W v5 defaults to US for English and DE for German. Use the Storefront
control or append &store=DE, &store=US, &store=GB or &store=AU to pin
a storefront across language changes. Remove store from the URL to follow
the language again. See [LEGAL-COPY.md](LEGAL-COPY.md) for all pricing
sources and the bilingual review inventory. The older
comparisons retain their German storefront.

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

verify.mjs uses 20 ms Playwright pacing for image loads and measures screen and tap counts for the free walkthrough via
plan selection. It chooses the first row for single-choice questions, one
starter where needed, two pantry items for OB2, two stores and two staples
for OB4, and the six-item sample for OB5. It declines consent and defers
sharing. Decision groups are a manual design count. Times are modeled.
Screenshots are written to prototypes/src-ob/node_modules/.cache/ob to leave tracked docs untouched.
