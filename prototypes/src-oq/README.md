# OQ · Refined OP2 onboarding

Run `npm ci`, `node build.mjs`, then `node verify.mjs` in this directory.
Set VERIFY_CHROME to override /usr/bin/chromium. Serve prototypes/ as
the web root and open /onboarding/oq/ or /onboarding/oq/?o=2&lang=de&theme=dark&text=150.

OQ0 imports OP2's phone and paywall directly at build time. Its earlier
copy, claims, account flow and store links are intentionally visible for
comparison. Changes to OQ1–OQ3 live here. The static List simulation follows
app/lib/shell/shell.dart, app/lib/list/list_screen.dart and
app/lib/list/list_view/item_row.dart on main at 47b10225. Tap an item
during onboarding to remove it. In List, tap to tick it off or use Edit
to change it. More contains simulated tool connections. Restart or switch
options to clear local state. Purchases, accounts, sharing, analytics,
tool connections and notifications are simulated in memory.

The matrix runs four paths across four options, two languages, two themes
and two text sizes. The three refinements also test declining the invitation
after subscribing. This gives 128 + 24 routes. The verifier captures the
English shared journey and German dark large-text offer for each option
under docs/screenshots/oq. It also checks the reduced-motion welcome.

The page compares Partner, three items, two stores, Saturday, default
reminder, skipped discovery, Claude and Siri where offered, yearly signup
and sending the invitation when paid. Both paths count setup and List.
Taps count navigation, excluding field entry, optional multi-select
choices, scrolling and plan exploration. Scroll is the maximum number of
screens with vertical overflow at 150% across those two journeys with
the policy closed. For deliberate measurement changes, run
`node verify.mjs --record`, rebuild, and rerun without the flag.
