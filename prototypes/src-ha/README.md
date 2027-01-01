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

The shared Market shell follows main 7ca3a3cb. Today adapts list_screen.dart,
list_view/dividers.dart, item_row.dart and the List/More shell to the proposed
combined list view. Production groups a selected list by store. CP uses
the same folding pattern per list. Editing groceries and account actions
are outside this round. Reopen remounts the phone and reads browser-local
preferences per option. Reset clears just that option, including its tip.

The six older hosted pages are static builds of PR 939 at 441a9cc4.
To regenerate only those bundles run `git fetch origin refs/pull/939/head`
and `sh archive.sh` here after npm ci. Their original paths still work.
The /round shortcut redirects to /onboarding/t/. Short HA and CP paths
redirect to the corresponding round. Older standalone rounds retain their
PR links from HA.
