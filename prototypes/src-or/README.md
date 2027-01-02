# OR · Onboarding Refined

Run `npm ci`, `node build.mjs`, then `node verify.mjs` here. Serve
`prototypes/` as the root. The default is /onboarding/or/?o=2.
Try ?o=4&lang=de&theme=dark&text=150 for the sheet at large text.
Use mock items. Switching options or restarting clears the in-memory draft.
Invitations, billing, reminders and consent are simulations. Nothing is sent.

The build uses the existing OD2 renderer for OR0 and reuses its Market picker,
HA2 answers, list rows, fonts and chrome. OR0 deliberately keeps the legacy
input, disclosures and close control. The new copy and close rules apply to
OR1–OR5. The single-line field models the Flutter add bar in JavaScript with
a small local catalog and keeps the quantity on suggestion selection.
Prices come from the German StoreKit fixture with illustrative matching USD
amounts. Buy labels, discovery answers and privacy details come from the ARBs.

## Measurements

Playwright uses /usr/bin/chromium or VERIFY_CHROME. Each path selects Saturday,
saves the default reminder, skips discovery, closes Premium and answers consent.
Shared means Partner, deferring an invitation if prompted. OR0 has one path.
Count separate screens including automatic setup and the final list. OR5 runs
setup in the discovery footer, giving six screens before the list. Count
navigation and answer taps, excluding item editing, optional changes, scrolling
and prototype controls. Input is available on screen one before any navigation.

Rows are the minimum fully visible at 100% with 15 items and a saved reminder.
Scroll is the maximum number of vertically scrollable screens at 150%, including
the list and measuring inline reminders expanded. A privacy drawer opened on
request is outside this count. To refresh after layout changes, run
`node verify.mjs --record`, inspect metrics.json and rerun `node verify.mjs`.
Screenshots cover the English route, shared differences and large German dark
paywalls in docs/screenshots/or/.
