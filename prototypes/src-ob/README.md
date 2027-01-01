# Round OB

From prototypes/src-ob run `npm ci`, `npm run build`, then `npm run verify`.
Node 22+ and Chromium at /usr/bin/chromium (or VERIFY_CHROME) are expected.
The dependency-free build reads Flutter Market Pickle tokens, assets and
localized strings, then emits the static overview, round and local bundles.
The shell, overview history and licensed fonts come from HA at 1373ec64.

Serve prototypes as the web root. OB-W is the default at /onboarding/ob/?o=obw.
Its seven-screen comparison uses tomato pasta, oil and salt at home, Aldi,
and one shopper. Setup advances automatically after 1.4 seconds. The editable
preview also offers a six-screen route that skips prices. Purchase adds a
confirmation screen. Renewal dates are examples based on the demo date.

For the original dinner comparison try
/onboarding/ob/?o=ob2&lang=de&theme=light&text=150&step=pay
or use the jump controls. Jumps reset the demo. Sample join code is 246810.
Answers, access and list changes exist only in the page session. No analytics,
real sharing, authentication, payment or storage APIs are involved.
Restore simulates an existing yearly purchase when none was made.
OB-W tests a $49.99 USD one-time purchase in English. German prices and the other variants retain round PP pricing. The purchase flow assumes the App Store.

verify.mjs measures screen and tap counts for the free walkthrough via
plan selection. It chooses the first row for single-choice questions, one
starter where needed, two pantry items for OB2, two stores and two staples
for OB4, and the six-item sample for OB5. It declines consent and defers
sharing. Decision groups are a manual design count. Times are modeled.
Screenshots are written to docs/screenshots/ob.
