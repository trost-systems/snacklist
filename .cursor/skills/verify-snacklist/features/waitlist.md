# snacklist.app landing page, downloads and waitlist

The checked-in stage in `site/config/stage.ts` is `launch`. This version of `/de` and `/en` opens on the last drop of oil. It offers an interactive example and direct downloads. Registration is closed. Old confirmation links offer the app. Unsubscribe still works.

**Campaign links.** On `/de` and `/en`, both sets of download badges can pass the source, campaign and post slot to the chosen store for organic X and LinkedIn posts. The website counts no visits or clicks. Without JavaScript the badges open the same listings without tags. Mobile store redirects from `/get` use the same rules. Try `?utm_source=x&utm_medium=organic&utm_campaign=founder&utm_content=w1-founder-x-1` and check for Apple `pt=128982820&ct=x-founder-w1-founder-x-1&mt=8` or the four tags inside one Play `referrer`. The QR code stays unchanged.

**Last verified.** 1 January 2027 at `a2925e26` for campaign links. Site tests covered both languages and mobile redirects. Chromium checked both pages with and without JavaScript.

**Earlier checks.** 28 December 2026 against Market `7ea93171` in the local production build. Checked the list demo, support and setup guide in both languages and both appearances through 200% text. All eight optional list stills match the Flutter export. Publish the website once Market is public.

## Sub-features

- `form` email (required, hint „Am besten die E-Mail deiner Apple-ID bzw. deines Google-Kontos“), platform radio (required), Legal's form text under the button; no launch-news box (it is on the confirmation page).
- `form-errors` empty or invalid fields show labeled, announced errors and send nothing.
- `form-success` after sending: „Fast geschafft, check dein Postfach“; the same answer for a new, known or confirmed address.
- `confirm` On /de/warteliste/bestaetigen and /en/waitlist/confirm, test an old fragment with a fictional token. The live page offers „App laden“ / “Get the app” and never sends the token. Only prelaunch previews show a confirmation form.
- `stages` The launch header links to `#app`. Both stores and the web app are available after the example and at the end of the page. The wide download block includes a QR code for `/app`. The current app screenshot is under „Aktuelle App ansehen“ / “See the current app”. Only the `waitlist` and `beta` stages show the founder note and form. Their buttons say „Auf die Warteliste“ / “Join the waitlist” or „Zur Beta anmelden“ / “Join the beta”.
- `shared-list-example` A visitor can add an item on Mia’s side, edit it, check it off on Sam’s side, undo the check and restart. A matching item opens for editing. All list state stays in memory on this page. With scripts disabled, a static example and the navigation links remain available.
- `get` snacklist.app/get sends an iPhone to the App Store and Android to Google Play (both store URLs are set), everything else to /de or /en.
- `unsubscribe` the link in every mail opens /de/warteliste/abmelden (EN /en/waitlist/unsubscribe); the button deletes the entry at once. Later mails also offer one-click unsubscribe in the mail client.
- `no-app-links` the site loads nothing from app.snacklist.app or app.hummlist.com. It links there only from the privacy pages (the account deletion page, app.snacklist.app/konto-loeschen.html) and, at the launch stage, the nav's „Web-App“ and the line under the badges.
- `support-faq` On /support and /en/support, check that the assistant answer puts „Anleitung kopieren“ / “Copy setup instructions” before „Klappt nicht? Manuell einrichten“ / “Didn’t work? Set up manually”. The shopper still reviews access in Snacklist. Check that the setup guide offers copy and paste before manual connection, and the Premium answer keeps shared lists available without directing anyone to a retired shopping history screen.
- `landing-stores` Under „Wo kauft ihr zuerst ein?“ / “Which stop comes first?”, the four buttons move one store to the top of the numbered route. The remaining stores keep their original order. Supermarket comes first by default, including without JavaScript. Check the selected button’s edge before and after a tap in light and dark mode.
- `assistant-address` The separate browser page on mcp.snacklist.app offers the public server address and guides in both languages. Test the copy button, denial and retry at 200% in both modes with `node site/checks/mcp.mjs`. Visiting the page grants no access.
- `landing-videos` Open a recording to see the Market app. Add honey and tick it off. Anna adds oat milk and Jonas checks it off for both. The dictation example adds milk, eggs and butter. The assistant example adds tomatoes, mozzarella, lasagna sheets, ground beef and Parmesan, then checks off just the tomatoes. Each silent recording has a localized description, captions, a poster and separate phone and wide cuts.

## How to get to it (user POV)

1. Open snacklist.app. The browser language selects `/de` or `/en`.
2. Tap „Liste testen“ / “Try the shared list”, then „Olivenöl“ / “Olive oil”. Tick it off on Sam’s list and try „Rückgängig“ / “Undo”.
3. Pick „Bäckerei“ / “Bakery” to put it first in the example route.
4. Open a recording. With reduced motion, press Play to begin. Pause to read the current frame. Rotate the phone and resume at the same point in the matching layout.
5. Choose „App laden“ / “Get the app” for the download block. On a small screen the menu opens the guides and language switcher.
6. Check old confirmation links lead to the right language’s downloads. Run `SITE_STAGE=waitlist node site/checks/waitlist.mjs site/dist` on a local waitlist build to test both email links with a stand-in. The only forwarded requests in a launch build are for unsubscribe.

### Earlier stages

1. Build `waitlist` or `beta` locally. The following labels are for `waitlist`.
2. Header or hero button „Auf die Warteliste“ / "Join the waitlist": it scrolls to the form in the closing block.
3. Fill „E-Mail-Adresse“ / "Email address", pick „iPhone“ or „Android“, press „Auf die Warteliste“ / "Join the waitlist".
4. In the mail: „E-Mail bestätigen“ / "Confirm email", then on the page optionally tick „Schreibt mir auch, wenn die App offiziell startet (eine E-Mail, freiwillig).“ and press „E-Mail bestätigen“.
5. In any mail: „Eintrag sofort löschen“ / "Delete this sign-up now" (confirmation mail) or „Abmelden“ / "Unsubscribe" (later mails), then the button on the page.

## Driving it with Playwright

For launch, run `cd site && npm ci && npm run build`. From `site/checks` install the check dependencies and run `node kitchen.mjs`, `node stores.mjs ../dist` and `node get-app.mjs ../dist`, one at a time under the shared browser lock as described in `site/checks/README.md`. These use only the website.

For the full local waitlist mail path use `SITE_STAGE=waitlist` for both the build and preview. Preconditions include a local Supabase stack with this checkout's migrations; `supabase functions serve` with `WAITLIST_PROXY_SECRET`, `WAITLIST_HMAC_SECRET`, `RESEND_API_KEY` and `RESEND_API_URL` pointing at a stand-in that logs mails; `cd site && npm run build`; the preview server (`site/scripts/preview.mjs`, `startPreview({ port })`) with `WAITLIST_UPSTREAM_URL=http://127.0.0.1:<api port>/functions/v1/waitlist` and the same proxy secret. Only `test@snacklist.app`, `test+<anything>@snacklist.app` and (until the old entry goes) `hello+<anything>@hummlist.com` addresses.

- Form with a stub upstream. Run `.cursor/skills/verify-snacklist/helpers/verify_coverage.py --site` from the repository root in a disposable checkout. Set `SITE_STAGE=waitlist` for both the build and the browser check when running manually. Otherwise the local API can return 410 even when the form renders. The runner uses port `<VH_PREFIX>10` (57610 by default). The browser test checks errors, success, honeypot, confirm and unsubscribe pages, no cookies, no off-origin requests, no console errors.
- Sign up: `getByLabel(/E-Mail-Adresse/)`, `getByRole('radio', { name: 'iPhone' })`, wait 2 s (sends within 1.5 s of page load are dropped as bots), `getByRole('button', { name: 'Auf die Warteliste' }).last()`; result: an element with `data-state="done"`; the form is `#test form`.
- Confirm: open the confirm URL from the stand-in's log, `getByRole('button')` with „bestätigen“; result `data-state="confirmed"`; again: `data-state="invalid"`.
- Landing: `PORT=<prefix>90 node site/scripts/preview.mjs` after the build. `getByRole('group', { name: 'Wo kauft ihr zuerst ein?' })`, click each `getByRole('button', { name: 'Bäckerei' })` (and the others); result `aria-pressed="true"` and the list's first `listitem` reads „Bäckerei“, the other three in the order Wochenmarkt, Supermarkt, Drogerie minus the pressed one. `page.locator('video')`: four, each with an `aria-label` (DE and EN at /de and /en).
- Unsubscribe: the URL from the welcome mail, button with „löschen“; result `data-state="deleted"`, and the row count for that address is 0.

## Gotchas

- Every build fails on a `⟦…⟧` placeholder. The launch stage only builds once the `X-Robots-Tag` header is gone from `site/vercel.json` (job 93's guard); tests use `stageBuild('launch')`.
- A sign-up's `launch_news` is ignored; only the box on the confirmation page sets it.
- The local stack's oneshot workers drop work after the answer, so locally the function answers after storing; hosted it answers first.
- Sends within 1.5 s of page load, or with the hidden `website` field filled, answer like a success and store nothing.
- Without `WAITLIST_MAIL_ALLOW=*` only `test@snacklist.app`, `test+…@snacklist.app` and (until the old allow-list entry goes) `hello+…@hummlist.com` addresses are stored.
- Never read real waitlist rows (Peter's rule); count only your own test addresses.

**Verified on 28 December 2026 at `6268578e`.** The waitlist stage passed 108 browser checks with 14 stub calls. Live mail was outside this check.
