# Site browser checks

These checks use the built `site/dist` pages and the Chromium dependency in this directory. Most
serve the build with `../scripts/preview.mjs`, including the headers, redirects, rewrites and clean
URLs from `vercel.json`. `kitchen.mjs` intercepts requests and reads the built files directly, so
it opens no listener. Build the appropriate stage before running a check. `waitlist.mjs` covers old
email links at launch and the registration flow in prelaunch previews. `kitchen.mjs` and
`get-app.mjs` need a launch build.

The browser checks are separate from `npm test` and the `site` CI gate. Run them after changing
the site's styles, templates, scripts or media. From the repository root run

```bash
cd site && npm run build
cd checks && npm ci
flock /tmp/fg-e2e.lock node crawl.mjs ../dist        # pages, links, CSP, axe, targets, focus, motion
flock /tmp/fg-e2e.lock node contrast.mjs ../dist     # text and non-text contrast
flock /tmp/fg-e2e.lock node lighthouse.mjs ../dist   # Lighthouse scores and report
flock /tmp/fg-e2e.lock node selftest.mjs ../dist     # verifies crawl failure detection
flock /tmp/fg-e2e.lock node stores.mjs ../dist       # landing stores card
flock /tmp/fg-e2e.lock node get-app.mjs ../dist      # launch downloads and QR code
flock /tmp/fg-e2e.lock node mcp.mjs                 # offline MCP help, keyboard and clipboard
flock /tmp/fg-e2e.lock node kitchen.mjs             # launch exercise in built /de and /en
flock /tmp/fg-e2e.lock node waitlist.mjs ../dist    # old links lead to downloads or unsubscribe

# Rebuild a prelaunch stage before checking the waitlist flow
cd .. && SITE_STAGE=waitlist npm run build
cd checks && SITE_STAGE=waitlist flock /tmp/fg-e2e.lock node waitlist.mjs ../dist
```

Pass the same `SITE_STAGE` to both waitlist commands. The local sign-up handler also reads it
at request time. With the default launch stage, sign-up and confirmation are closed.

On hosts without `flock`, use another way to keep the browser runs from overlapping. Most
server-based checks accept `--port` and some accept `--pages`. `kitchen.mjs` always reads
`site/dist`, does not accept those options and uses the CSP from `vercel.json`. Set
`KITCHEN_CHROMIUM` to a local Chrome executable if the Playwright browser is not installed. Exit
code 1 means a problem was found.

## What each check proves

`crawl.mjs` crawls every page reachable from `/de` and `/en`, plus `/`, a missing path
and the links from older emails, at
390 and 1440 px in light and dark with reduced motion, and once more at 1440 light with motion
allowed:

- no CSP violation, no failed, 4xx or off-origin request; every linked file answers 200;
- Bricolage Grotesque and Inter loaded, with an additional overflow check at 320 px and 200% text on every route.
- axe-core (WCAG 2.0, 2.1 and 2.2 A and AA): no violation;
- every button and non-inline link is at least 48 × 48 px;
- every tab stop shows a focus indicator that changes enough pixels by at least 3:1 (WCAG 2.4.13),
  including links in the shared compact navigation.
- with reduced motion nothing animates and no video plays; with motion a demo video plays only in
  view;
- a hex button's face sinks by its edge (`--hl-depth-edge`) on press.

`contrast.mjs` covers the landing pages, a guide, the changelog, the privacy policy, the report form and, in a waitlist build, the confirm page: text through
axe's color-contrast rule with the blocks' background images removed, and the pixels for nodes axe
cannot decide (at least 4.5:1, large text 3:1). Non-text: each hex control's contour against its
block and each focus ring against its surroundings (at least 3:1).

`lighthouse.mjs` runs Lighthouse for `/de` and `/en`, mobile (390) and desktop (1440), light and
dark. Chrome gets `--blink-settings=preferredColorScheme=0|1`, and each run proves the scheme took
effect from the page ground in Lighthouse's own final screenshot. Accessibility must be 100.
The launch build must pass the SEO checks. For prelaunch the check permits the expected
`is-crawlable` failure.

`waitlist.mjs` serves the build with the `/api/waitlist*` functions against a stub of the edge
function (an address with `+busy` is rate limited, `+down` fails upstream, token `good` confirms,
id `good` with sig `sig` deletes) and drives the form at 390 px:

- the email field is above the fold at 390 and 1440 px on `/de` and `/en`; the header button brings
  the form into view;
- an empty submit shows both field errors, marks the field `aria-invalid`, ties each error to its
  field with `aria-describedby` and moves focus to the first; an invalid address is named and never
  reaches the server; choosing a phone clears its error;
- 429 and an upstream failure show their message; a valid sign-up sends exactly the contract's body
  (address, platform, locale, launch news, consent version, empty honeypot, `elapsed_ms`) with the
  proxy secret and `x-region: eu-central-1`, and shows the success state with focus on it; a filled
  honeypot still shows success and reaches the edge function, which drops it;
- the confirm and unsubscribe pages send nothing on opening, show the neutral page without values,
  send one request on the button, show the result with focus on its heading and drop the values
  from the address bar;
- on every page: no cookie, no request off the origin, no console error.

`--shots <dir>` also writes the PR screenshots (landing at 390 and 1440 px, form errors, success,
confirm and unsubscribe before and after).

`stores.mjs` drives the stores card on `/de` and `/en`:

- without JavaScript the supermarket is the first of four stores and its button is pressed.
- at 390 and 1440 px in light and dark, picking a store puts it first in the route and presses
  only that button. Before and after each choice, the selected face contrasts with its border
  and raised edge by at least 3:1. With reduced motion the order changes immediately.
- by keyboard, Enter and Space on a focused store button switch the route;
- in forced colours, the pressed button's face differs from the other three.
- with motion allowed, the affected rows animate and settle on the new route.
- at 16 widths from 320 to 1440 px, for every store, each row and button stays inside the card's
  content box (and within the card's height) and the page never scrolls sideways;
- no console error.

`--shots <dir>` writes each state's screenshot.

`kitchen.mjs` loads the actual generated `/de` and `/en` launch pages in Chromium. It intercepts
all requests at a local test origin and fulfils them from `site/dist`, without a server or external
requests. It applies the real CSP and reports missing assets, console errors and CSP violations.

The check covers light and dark modes, 320, 358, 640 and 1200 px, and 200% root text at 320 px.
It checks the static result without JavaScript, the keyboard path and the add, quantity, edit,
duplicate, check-off, Undo and Restart actions. It also checks that custom text is rendered as
text, never appears in a request, does not change browser storage and disappears on reload. The
site's `test/kitchen.test.mjs` separately checks the localized static markup and asset references.
The same browser check opens a recording with reduced motion, verifies that the others stay
unloaded and switches between the 600 px and 601 px layouts while playing and paused.

`selftest.mjs` copies the build, breaks `/de` in one known way per check (a small button, an
autoplaying video, an external image, a wide paragraph, faint text, no focus ring, no press depth,
a spinning logo) and fails unless `crawl.mjs` reports every one.
