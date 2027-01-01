# Round HA

From prototypes/src-ha run `npm ci`, `npm run build` and `npm run verify`.
Commit the resulting static files in prototypes. The build reads main's Flutter
strings and Pickle palette and copies Market artwork. Shared tokens and fonts,
overview, phone shell and controls come from rounds commit 441a9cc4.
Serve prototypes as the web root. Try /heard/ha/?o=ha2&lang=de&theme=dark&text=310
or add &flow=six for the extended walkthrough.

Verification starts its own loopback server and uses /usr/bin/chromium
(override with VERIFY_CHROME). Screenshots go to /tmp/verify-ha or VERIFY_OUT.
Use `npm run verify -- --print` to remeasure before updating the table.
Only HA2's option order persists in browser storage. Sign-in, invite, Premium
and data collection are simulations.
