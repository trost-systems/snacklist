# OP · Onboarding Paywall & Flow

Run `npm ci`, `node build.mjs`, and `node verify.mjs` here. Set
`VERIFY_CHROME` to a Chromium executable if it lives outside /usr/bin/chromium.
Serve prototypes/ as the root. Open /onboarding/op/ or try
/onboarding/op/?o=3&lang=de&theme=dark&text=150. Restart and switching
options clear the in-memory draft. Jumping to setup or beyond from a fresh
start supplies a sample family. Jumping to setup pauses after all four tasks.

The page is a static simulation of the Market app. No purchases, reminders,
invites, analytics or accounts leave the page. Store links open external
destinations. The List and More pill follows app/lib/shell/shell.dart on
main at 5b3b8ce8. Stores live under More. The switcher shows the one list
created during setup. OP0 uses the original OR2 renderer and its legacy
account prompt and ready list. Only OP1–OP5 have the new completion paths.

The German links use the repository registry, preferring universal links and
falling back to the App Store. Main has no US entries. The standalone US
fixtures use the Costco, Kroger, Walmart, Target and ALDI App Store listings
and Whole Foods Market on Google Play. Trader Joe's links to its website.
Custom names receive no app badge. Links simulate association with a store,
without detecting installed apps. The StoreKit fixture supplies the amounts,
with matching illustrative USD values. Purchase copy, HA2 answers and the
policy details come from the app localizations.

## Measurements

Each of the eight locale, theme and text combinations runs both free paths
and the paid shared path where available. Tests also cover an empty paid
solo route with variable shopping days, no reminder and Other. Use
`node verify.mjs --record` to update metrics after intentional changes, then
rebuild and rerun without the flag. Screenshots are in docs/screenshots/op/.

The measured route uses three items, Saturday, the default reminder,
skipped discovery, and a consent decision. Shared uses Partner with two
stores. Paid uses Yearly, simulated signup and Send invitation. Input counts
navigation taps before the field is available. Navigation taps exclude
typing, adding items, optional store edits, plan exploration and scrolling.
Screens include automatic setup and the destination. Scroll counts the
maximum number of screens requiring vertical scrolling at 150% across
measured paths, with the policy drawer closed. CTA visibility is relative
to the 390 × 844 phone. These are interaction measurements, not purchase
or conversion data.
