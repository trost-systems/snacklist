# Premium round PP

Serve prototypes/ as the root. PP uses browser modules directly. The shared
overview is built by src-ha. The HA snapshot comes from #1028 at 1373ec64.
Only the overview entry and its generated bundle should differ for HA.

Run from repository root with Node 24 and Chromium available.

    npm ci --prefix prototypes/src-ha
    node scripts/verify-pp.mjs

Use VERIFY_CHROME to select Chromium and VERIFY_OUT for the screenshots
(default /tmp/verify-pp). Pass --update to regenerate metrics.json and metrics-de.json after
reviewing layout changes, then verify again without that flag. Screenshot
filenames encode option (0 = Today), screen (0–4 in selector order),
theme (1 = dark), and size (1 = 310%). Heights include the scrollable
header and exclude system status and tabs. A tap opens management.
Scrolling and subsequent vendor steps are separate.

No SDK, sales, account reads or analytics. Select Success, Renewing, Cancelled,
Expired or Free to reset a scenario. The store is simulated. Returning from
Apple without a confirmed change keeps the original state. Dates are
independent fixtures. Prices follow docs/PURCHASES.md. Production would
need verified transaction and renewal information, not a catalog price
substituted for an existing subscriber's terms.

English is the default. Choose Deutsch or open /premium/pp/?lang=de.
The verifier captures 240 screenshots, with de- prefixed to German files.
It checks both languages against the live buy labels, management link and MP-05 renewal copy. It also checks German status and menu text and the store handoff from More in every scenario.
Each language has its own measured heights.
