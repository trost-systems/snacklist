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

## Round CP

Run `npm ci && npm run build && npm run verify:cp` here. Serve prototypes as
the web root and open /display/cp/?o=cp1&sample=many&lang=en&theme=light&text=100.
The Chromium script writes to /tmp/verify-cp or VERIFY_OUT. It checks the
table from findings.json, counts actual clicks, and exercises reopening,
manual folding, CP4 dismissal, CP5 exceptions, the overview and redirects.

Today follows the selected list and its store dividers on main 4dd1e5a9.
Tap the list name for the flat switcher from household/switcher_sheet.dart.
For CP5 choose ⋯ beside Groceries, enable the switch and reopen. Switch
to Office to compare the unaffected sections. CP1–CP4 instead apply to
both lists. Following PR 1033, the enabled mode tracks manual expansions
for this session. With it off, normal saved folds return on next launch.
Preferences, saved folds and the selected list are browser-local per
option. Reset clears them and the tip. Account and grocery editing are
outside this round.

The six older hosted pages are static builds of PR 939 at 441a9cc4.
To regenerate only those bundles run `git fetch origin refs/pull/939/head`
and `sh archive.sh` here after npm ci. Their original paths still work.
The /round shortcut redirects to /onboarding/t/. Short HA and CP paths
redirect to the corresponding round. Older standalone rounds retain their
PR links from HA.
