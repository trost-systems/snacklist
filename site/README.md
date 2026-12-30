# snacklist.app

The landing pages, guides, changelog and legal pages are static HTML built from Markdown and
YAML. `build.mjs` writes `dist/`. The site is a separate Vercel project from the app on
app.snacklist.app. Its scripts are local files in `public/`. `navigation.js` handles the shared
compact menu, `kitchen.js` runs the launch example, `demo.js` controls recorded videos and
`stores.js` switches the stores card. The waitlist, report and guide hand-off have their own
scripts described below.

From `site/` run

```bash
npm ci
npm run build                          # dist/ in the stage of config/stage.ts
VERCEL_ENV=production npm run build    # rejects unresolved [PETER: ...] placeholders
npm test                               # builds real content and fixtures, checks the output
npm run preview                        # local preview with vercel.json redirects and headers
```

`scripts/gates/site.sh` runs the site tests and a build as the `site` CI gate. The optional
browser checks are described in [checks/README.md](checks/README.md).

## Landing pages

`/de` and `/en` use `landing.mjs` and the stage in `config/stage.ts`. The current `launch` stage
uses `market-home.mjs` for the Market story. The last drop of oil leads to the local `#example`
link and the shared-list exercise with Mia and Sam. The download links follow the example. The
`waitlist` and `beta` stages retain their separate prelaunch layout, copy and sign-up form.

The example is rendered by `kitchen.mjs` with a localized static result for visitors without
JavaScript. `public/kitchen.js` adds the local interactive exercise and `public/kitchen.css` styles
it. Visitors can add, edit, check off and undo items, then restart. The two shoppers and their list
are an in-memory example in one browser. Typed text is not sent, tracked or saved. The local
product drawings are in `public/kitchen/`, with a bag used for an unknown typed item. The demo has
no sound. `test/kitchen.test.mjs` checks the bilingual fallback, local assets and privacy contract.
`checks/kitchen.mjs` exercises the built landing pages and their CSP in a browser.

Landing copy has two sources. Most page strings live in `content/landing/copy.yml` with `de`,
`en`, `status` and `source`, and appear with `data-copy-id`. Missing translations, unknown fields
and unused ids fail the build. The example's fixed bilingual strings and `kitchenCopy` live in
`kitchen.mjs`, with `data-kitchen-copy` on static text. The landing tests check both contracts.
`COPY_NEEDED.md` is generated from `copy.yml` and the other sources named in its generator. It
does not inventory the kitchen dictionary. After editing the YAML run, from the repository root,
`node site/scripts/copy-needed.mjs`. Use `--check` to verify it without writing.

The launch page offers four Market app recordings under disclosure controls. The two cuts of
each film share a timeline, so rotating a phone keeps the current action in view. Reduced motion
starts on a still and a manual pause holds the current frame. The recordings are separate from
the interactive example. With JavaScript unavailable,
recordings retain native controls and the example shows its static result. `public/media/README.md`
describes the poster and video files. Missing or malformed required posters, incomplete video sets
and missing captions fail the build. The `waitlist` and `beta` pages keep their existing media
layout. The app screenshot in the launch download block is optional to open and is shown inside a
collapsed disclosure. Refresh the bilingual stills from the Flutter fixture using
`marketing/videos/MARKET.md` and check all delivery files with
`node marketing/videos/check-market.mjs`. The video section of the copy review is
generated from the actual German and English caption tracks.

The shared site styles are `public/styles.css` and `public/market-site.css`. Landing layout lives
in `public/landing.css`, `public/market-home.css`, `public/prelaunch.css` and `public/kitchen.css`.
The last two serve different stage or feature scopes. `public/tokens.css` is generated from
`design/tokens/snacklist.tokens.json` and should not be edited by hand. Fonts and their licences
are in `public/fonts/`.

The selected Market marks and automatic light and dark palette come from
`design/brand/market/`. From the repository root run `node site/scripts/market-assets.mjs` to
refresh the local marks, `public/market.css`, `public/market-controls.css` and the separate
MCP browser page’s local palette, Sprig marks and product drawings.
`public/market-controls.css` wraps the shared controls in a CSS layer for the launch page.
The script also composes
`public/market/dinner.svg` from `site/art/dinner.svg` and the selected Pickle face. The launch
hero uses `site/art/last-drop.svg`. These two site-local doodles are the editable scene inputs.
`node site/scripts/market-assets.mjs --check` verifies the
copied and composed files and the pinned preview images without writing. Review the rendered pages
at compact and wide sizes after changing the artwork. This script owns the site's root favicons
and touch icon as well as the MCP favicon. The app icon generator still supplies the older
email fallback. See [the rollout checklist](../design/studio/web/ROLLOUT.md) before publishing.

`social-preview.mjs` supplies separate German and English launch social images and alt text. The
reviewed 1200 by 630 images are in `public/market/` with their digests recorded in
`scripts/market-assets.mjs`. When replacing them, review the exports and update the filenames,
digests and matching metadata together, then run the asset check. The check verifies the exported images.

The shared header uses `public/navigation.js` for its compact menu on all pages. At small widths
it exposes the menu when the script is ready, supports Escape and retains focus on resize. When
JavaScript is unavailable the navigation and language links remain visible. Publication gates still
apply to the redesign. `config.json` controls the App Store badge and Alexa card, and
`docs/store/BRAND_LIVE.md` controls the assistant listing card. Do not infer publication from the
new visual design.

## Data for the app

`public/data/item-icons.v1.json` is the item icon table the app fetches (job 147). It is
generated: edit `tool/item_icons/*.tsv` and run `node tool/item_icons/build.mjs`, which also writes
the app's bundled copy. Raise `tool/item_icons/REVISION` by hand whenever the entries change: apps
only take a file whose revision is above their own, and the lint gate's `--check` fails when the
entries differ from main's without a higher revision, or the JSON differs from the TSVs. Never
edit the JSON by hand.

The remote file can add and change icons, not remove them: apps lay it over their bundled table,
so a form deleted from the TSVs keeps its icon in older apps. To take an icon away, keep the form
and make it a stop (`-`).

The app (`app/lib/list/item_icons_remote.dart`) asks for it at most once a day with a plain GET
(no names, no cookies; on iOS and Android `If-None-Match` with the cached ETag) and uses it only
when `schema` is 1 and `revision` is above the bundled table's. A file it cannot read changes
nothing. `vercel.json` serves `/data/` to any origin (`Access-Control-Allow-Origin: *`, for the
web app on app.snacklist.app) with a day's cache; Vercel sets the ETag. A new schema gets a new file
name (`item-icons.v2.json`), so apps in the stores keep reading v1.

### Guides as JSON

The app shows the guides in its own view (job 462), so the build writes each guide it renders as
`dist/data/guides/<locale>/<slug>.json` and each locale's list as `dist/data/guides/<locale>/index.json`,
served at `https://snacklist.app/data/guides/...` with the `/data/` headers above. `guide-data.mjs`
walks the same markdown-it tokens the page is rendered from, after the `since`, `once` and `until`
gating and the `alexa-skill:` links, so the JSON holds what that build's page shows: production
leaves out what its pages leave out, and no draft or gate banner gets in. A shown version note
("Ab App-Version 1.4.0") is an `em` paragraph.

```
Guide  = { "schema": 1, "locale": "de"|"en", "slug", "title", "description", "updated": "YYYY-MM-DD",
           "url": "https://snacklist.app/de/anleitungen/<slug>", "blocks": [Block] }   // no h1: that is "title"
Block  = { "type": "heading", "level": 2..4, "id": string|null, "text": [Span] }
       | { "type": "paragraph", "text": [Span] }
       | { "type": "list", "ordered": bool, "items": [[Block]] }
       | { "type": "quote", "blocks": [Block] }
       | { "type": "code", "text": string }
       | { "type": "table", "header": [[Span]], "rows": [[[Span]]] }
Span   = { "text": string, "strong"?: true, "em"?: true, "code"?: true, "href"?: string }
Index  = { "schema": 1, "locale", "title", "guides": [{ "slug", "title", "description", "url" }] }
```

`href` is absolute (a site-relative link gets `https://snacklist.app`), an in-page anchor stays
`#id`. A line break inside a paragraph is `\n` in the text. The app skips block types it does not
know, so a new type needs no new schema; a change to an existing shape does. `test/guide-data.test.mjs`
pins the contract.

### App links

The app claims the guide indexes and guides on snacklist.app (job 462): `public/.well-known/apple-app-site-association`
lists `/de/anleitungen`, `/en/guides` and the paths below them for `VCZSHMZY25.com.snacklist.app`,
`public/.well-known/assetlinks.json` is the `com.snacklist.app` statement of the app host's file
(`app/web/.well-known/assetlinks.json`; `test/app-links.test.mjs` fails when they differ).
`vercel.json` serves the AASA as JSON, also at `/apple-app-site-association`. Keep both paths
out of redirects. The link table is `app/lib/core/deep_links.dart`; a path claimed here must be
in it. From the `launch` stage on, when the link opens the browser anyway, `public/open-in-app.js` shows "In der App öffnen" /
"Open in the app" under a guide's or an index's title on iOS and Android: the app's
`com.snacklist.app://open<path>` on iOS, an `intent://` URL with this page as its fallback on
Android.

## Adding a guide

Add `content/guides/<locale>/<slug>.md` (`de` or `en`). No code change: the build adds the page
and lists it on that locale's index. Frontmatter, all required:

```yaml
title: "Snacklist per Siri: Kurzbefehl einrichten"   # h1-level title, og:title, index entry
description: "…"                                    # meta and og:description, index entry
slug: siri-kurzbefehl                               # must equal the file name; the app links to it, so keep it stable
locale: de                                          # must equal the folder
translation_key: siri-shortcut                      # same key in de and en links the two versions
updated: 2026-10-27                                 # shown under the guide
```

German guides live at `/de/anleitungen/<slug>`, English ones at `/en/guides/<slug>`. The body
starts with exactly one `# ` heading and an intro paragraph before the first `##`, and must not
skip heading levels; images need alt text. A
missing field, a second h1, a skipped level, an image without alt, a script, an external resource
or a link to a page that doesn't exist fails the build with the file and the reason.

### Versioned content

Content for an app version the stores don't have yet carries `since` with a version
`MAJOR.MINOR.PATCH`. Three places:

~~~markdown
since: 1.4.0                        # frontmatter: the whole guide

## Einkaufen per Uhr {#uhr since=1.4.0}

The heading and everything up to the next heading of the same or a higher level.
`{since=1.4.0}`, `{#uhr since=1.4.0}` and `{since=1.4.0 #uhr}` all work.

::: since 1.4.0
Any blocks, also inside a list item (indent the markers like the item's text).
:::
~~~

Content whose version is above the live version (below) is not in the stores yet. Vercel
production builds leave it out: a guide like a draft (404, not on the index, no language switch
or hreflang to it), a section or block without a trace. Preview and local builds show it with a
banner ("Ab Version 1.4.0, noch nicht im Store" / "From version 1.4.0, not in the stores yet");
a whole guide also gets `noindex`. Once released, content newer than the first public release
shows the note "Ab App-Version 1.4.0" / "From app version 1.4.0" under its heading, unless its
guide already shows that version or a newer one; before the first public release nothing gets the
note. Unreleased content shows the banner instead of the note. A link to a guide production leaves out fails the
production build.

A version that isn't `MAJOR.MINOR.PATCH` (`since: 1.4` too), an unclosed `::: since` block or a
paragraph starting with `:::` (`::: sinse`) fails the build. Legal texts and indexes are not
versioned: `since` there fails too. Markers inside code fences stay text. A block whose code fence
holds a `:::` line fails too, because that line would end the block: mark such a block with four
colons, `:::: since 1.4.0` up to `::::`.

### Content gated on a hold

Content that waits for a release decision rather than an app version names a hold in
`../releases/flags.json` (`holds.<key>.released`):

~~~markdown
::: until native-siri
Today's answer, shown until the hold is released.
:::

::: once native-siri
The answer for after the release.
:::

## Ohne Kurzbefehl: Siri kennt Snacklist {#ohne-einrichtung once=native-siri}
~~~

Works in guides and legal pages, also next to `since=` on a heading (then both must allow it).
Production renders only the side that is current, without a trace; preview and local builds show
the other side too, under the banner "Erst wenn native-siri freigegeben ist, noch nicht live" or
"Nur bis native-siri freigegeben ist". A hold flags.json doesn't have fails the build. Releasing
the hold in flags.json is the only change the site needs; `test/gates.test.mjs` fails if any
native-Siri wording renders while `native-siri` is held.

`launch-stage` gates on the site's stage instead (`config/stage.ts`, `SITE_STAGE` in previews):
`::: once launch-stage` shows only in the `launch` stage, `::: until launch-stage` in the others.
Every build, production or not, renders only its stage's side, without a banner. The DE Bring!
comparison uses it for availability; `test/waitlist.test.mjs` fails a launch page outside the legal
texts that still names a beta or an upcoming start.

## Live version

The build reads the live version from outside `site/`: the newest public release in
`../releases/releases.json`, or, before the first one, the version in `../app/pubspec.yaml` on the
built commit (what TestFlight and Play internal testers get), so today everything the testers
have shows. `../releases/README.md` explains the record. It logs the version before the page count:

~~~text
live version: 1.0.0 (from app/pubspec.yaml, no public release yet)
live version: 1.4.0 (from public release record)
~~~

A missing or invalid file fails the build and names it. On Vercel the project setting "Include
files outside the root directory in the Build Step" must stay on, or the build can't read them.

## Changelog

`/de/changelog` („Neuigkeiten“) and `/en/changelog` ("What's new") are generated, not Markdown.
The build reads two sources from outside `site/` (`../releases/README.md` explains both formats):

- `../releases/releases.json`: every public release, newest first, with version, date and its
  `changelog` (title, then the items under Neu / Verbessert / Behoben, New / Improved / Fixed).
  Under the date the page names the stores that have it (Android, im Browser / in the browser,
  iPhone) and marks a store the change is built for but that is not live yet:
  „Android: demnächst.“, „Im Browser: demnächst.“, „iPhone: demnächst.“ /
  "Android: coming soon.", "In the browser: coming soon.", "iPhone: coming soon.".
  The App Store counts as live only while `config.json` `appStorePublished` is true. It is
  true, so a release with `stores.app_store` lists iPhone as live. While the flag is false,
  iPhone reads coming soon even when the record says the App Store has the build. A store
  the changelog's optional `platforms` leaves out (the default is every store; an item can
  narrow it) is not named. Items built for different stores carry the line
  on the item. A release without a changelog, or with no items, shows "Fehlerbehebungen und
  Verbesserungen." / "Bug fixes and improvements.". PR numbers and commit shas are never shown.
- `../releases/changelog/<version>.json`: drafts of the next release. Preview and local builds
  show each draft whose version the record doesn't have yet on top, with the banner "Entwurf,
  noch nicht im Store" / "Draft, not in the stores yet" and no date. Production never shows them.
  A draft's `held` items (behind a feature flag or a hold, job 40) are never shown, nor is
  `pending.json` or an `<version>.override.md`; the page shows the draft's title and items.

Every build checks every draft, production included: an invalid draft, or a file whose name isn't
its `version` plus `.json`, fails the build and names the file. `pending.json` and other files in that folder are
ignored, and the folder may be missing. Each release has the anchor `#v1-4-0` for version 1.4.0.
With nothing to show, the page says "Hier steht, was jede neue Version bringt." / "This page lists what each new version brings." Every page's footer links
the changelog of its language.

## History

`/history` („Chronik“) and `/en/history` ("History") are the release timeline (job 105),
generated by `history.mjs` from `../releases/releases.json` alone: the site never asks git, since
Vercel clones shallow. One entry per public release, newest first, each with:

- the release date and **day N**: days since `project.day_zero` in the record, 2026-10-22, the
  date of the repository's first commit (day 0);
- the commits since the previous public release (the first release counts from the root commit);
- **contributors**: the people among the release's contributors, bots left out (below);
- **lines of code** at the release commit, in total and by language (`releases/README.md`,
  "Lines of code"); an entry recorded before job 105 has none and leaves the rows out;
- the top three people by commits (ties: more additions, then the name), shown as display name
  and GitHub login (`Peter Trost (@peter-trost)`), never an e-mail address;
- the commits bots and AI assistants took part in, under the one label „Bots und
  KI-Assistenten“ / "Bots and AI assistants", and a link to the release on the changelog.

The bot rule: a contributor with `bot: true` in the record (the `identities` marked as bots:
petertrost-bot and AI co-authors such as Claude, plus any `[bot]` login like dependabot) is never
named, never counted as a contributor and never in the top list; `stats.automated_commits` is
their one line. Before the first public release both pages show an empty state. All strings are
`HISTORY_COPY` in `history.mjs`; `COPY_NEEDED.md` lists them under "Release timeline" until the
copy review approves them. The footer of every page links the history of its language.

To look at the page with releases, build against the fixture record
`test/fixtures/history-record.json` (three releases, the first in the format from before job 105):

```bash
node scripts/history-fixture.mjs        # dist-history/ (git-ignored)
cd checks && node crawl.mjs ../dist-history --pages /history,/en/history
```

## Other pages

- `content/indexes/<locale>.md`: the index intro (`title`, `description`, `locale`); the guide list
  is generated.
- `content/legal/*.md`: pages at a fixed `path` (`title`, `description`, `locale`, `path`,
  `translation_key`, `updated`, optional `draft`), such as `/impressum` and `/en/imprint`,
  `/datenschutz` and `/en/privacy` (`/privacy` redirects there, `vercel.json`), and the help
  pages `/support` and `/en/support` (job 24). A heading ending in `{#id}` gets that anchor:
  `/datenschutz#rechte` is the stores' privacy-choices URL.
- A policy's date line is `Stand: {{updated}}` (German) or `Last updated: {{updated}}` (English)
  in the Markdown. The build writes the front matter's `updated:` there, as `26. November 2026`
  or `26 November 2026` (day without a leading zero), so a date bump (Legal N-279) edits only
  `updated:` (job 477). A legal page whose hand-written `Stand:` or `Last updated:` line differs
  from `updated:` fails the build; so does `{{updated}}` on a page without a valid `updated:`.
- `config.json`: `privacyPublished` shows the Datenschutz/Privacy footer links,
  `supportPublished` the Hilfe/Support one. Set a flag to `true` only together with its pages;
  a footer link to a missing page fails the build. Impressum and the report page are always linked.

## Alexa

The Snacklist skill for Alexa follows Legal N-366 (job 402):

- `config/stores.mjs` `ALEXA_SKILL_URLS` holds the skill's page per language, the one place for
  them. Markdown links them as `[Alexa Skill Store](alexa-skill:de)` (or `:en`); another locale
  fails the build.
- `config.json` `alexaPublished` (currently off) shows the landing page's Alexa card next to Siri's and turns
  those links into links; off, the card is gone and the link text stays as plain text.
- Every page whose text names Alexa gets Amazon's trademark line in its language in the footer and
  its Markdown twin (`MARKS` in `build.mjs`); no page needs to carry it in its own text.
- Name the skill „der Snacklist-Skill für Alexa“ / "the Snacklist skill for Alexa" and say what the
  skill does, not what Alexa does. Every „Alexa, …“ on a page must be a sentence the skill
  understands: an invocation docs/ALEXA.md names followed by a request matching a sample of the
  de-DE or en-US model, or one of the two own-list sentences the guides warn about. Never
  "Hey Alexa"; no Alexa logo, badge or Echo picture. `test/alexa.test.mjs` checks all of it.

## Report content

`/inhalte-melden` and `/en/report` are the DSA notice route (job 275, Legal Addendum B): legal
pages (`content/legal/inhalte-melden.md`, `report.md`) whose front matter `form:` holds every word
of the report form. `report.mjs` checks that mapping (every key, no other, non-empty strings, the
six reasons `hate`, `personal_rights`, `ip`, `csam`, `danger`, `other`, `{ref}` in `done`) and
renders the form between the page's intro and its first `##` section; a missing or misspelled key
fails the build with the file and the key. Strings are inline Markdown (links).

- The browser's own validation explains a missing reason, field or box and a reason under 20
  characters (`required`, `minlength`, `maxlength`, `type="email"`); `public/report.js` adds the
  edge function's rules on top (trimmed text, code points, the address pattern) with
  `form.ui.invalid` as the message, counts the reason's characters, folds name and e-mail away
  behind `form.ui.show_contact` for child sexual abuse material (unless something is typed in
  them), posts JSON to `/api/report` and shows `form.done` with the number from the answer, or
  the `form.ui` message for 400, 429, any other status, or no connection. Without the script the
  fields all show and the form posts to `/api/report`.
- Only these two pages load `report.js` (a module) and `report.css` (on top of `waitlist.css`,
  whose fields and tiles the form reuses). Their Markdown twins leave the form out.
- `api/report.mjs` (code in `api/_report.mjs`) forwards the body to the `report` edge function:
  `WAITLIST_UPSTREAM_URL` with its last segment `waitlist` replaced by `report`, with
  `WAITLIST_PROXY_SECRET` and `x-region: eu-central-1`, no client address, and passes the answer
  through. It answers `404` while either variable is unset or the URL doesn't end in `/waitlist`,
  `405` to anything but `POST`, `403` unless the body is JSON from the site's own page
  (`Sec-Fetch-Site: same-origin`, or a same-host Origin without fetch metadata), `400` to a body over 64 KiB or not a JSON object, `429` after 5
  requests per client network (an IPv6 /64) in a rolling hour, held in the function instance's
  memory only, and `503` when the edge function can't be reached or answers no JSON. It logs one
  line, `report <status>`. `npm run preview` serves it like the waitlist functions (below).

## Drafts

`unlisted: true` in a guide's frontmatter (job 415) keeps a published guide out of the guide index, the
sitemap and llms.txt and marks it noindex; it still builds and answers at its URL, for a page only a
link points to (the AI assistants' plan page).

`draft: true` in a page's or guide's frontmatter keeps it unpublished: preview and local builds
show it with a banner ("ENTWURF: Freigabe durch Peter" / "DRAFT: pending Peter's approval"), an
HTML comment and `noindex`; Vercel production builds (`VERCEL_ENV=production`) leave it out, so
its path stays a 404. Both help pages (`/support` and `/en/support`) are published.
A footer link to a draft fails the production build.

## Stages and the waitlist

`config/stage.ts` holds the site's stage in one line. The current value is `launch`. Preview and
local builds can select another stage with `SITE_STAGE`, for example `SITE_STAGE=waitlist npm run
build` from `site/`. Production ignores that override. A stage change remains a separate release
decision and the launch guard checks the applicable indexing rules.

| Stage | Header action | Landing and closing block |
| --- | --- | --- |
| `waitlist` | Join the waitlist | Prelaunch story and sign-up form |
| `beta` | Join the beta | Prelaunch story and sign-up form |
| `launch` | Get the app | Market story and `#example`, followed by download links and the `#app` block |

At launch the download block includes the store badges and browser app link. The App Store badge
is conditional on `appStorePublished`. A wide layout also shows one locally generated QR code for
`snacklist.app/app`, and a phone hides it. The optional existing app screenshot is behind a
collapsed disclosure. Refresh the bilingual stills from the Flutter fixture using
`marketing/videos/MARKET.md` and check all delivery files with
`node marketing/videos/check-market.mjs`. The video section of the copy review is
generated from the actual German and English caption tracks. `checks/get-app.mjs` checks the download links and QR code. Old confirmation links now show the download button. Unsubscribe still works.

On other pages the header action points to the appropriate anchor on the landing page. The copy
ids are `waitlist.cta`, `beta.cta` and `launch.*` in `content/landing/copy.yml`.

- The prelaunch form (`waitlist.mjs`) asks for the email (with the Apple ID / Google hint) and iPhone or
  Android. Under the button stands the newest `content/legal/consent/waitlist-<locale>-v<n>.md`,
  Legal's form text, which links the privacy policy; its file name is the version the form sends
  and must equal `CONSENT_VERSIONS` in `../supabase/functions/waitlist/consent.ts` (a test compares
  them). Change the wording only with a new file.
- In prelaunch previews, `/de/warteliste/bestaetigen` and `/en/waitlist/confirm` collect consent (Legal
  N-73, N-74): the newest `waitlist-confirm-<locale>-v<n>.md`, the launch-news box unticked and
  the button „E-Mail bestätigen“. The button sends the token, that version (`CONFIRM_VERSIONS`) and
  the box. At launch the same URLs ignore the fragment and link to `/de#app` or `/en#app`.
- `/de/warteliste/abmelden` and `/en/waitlist/unsubscribe` use `public/mail-links.js` in every
  stage. The values in the fragment (`#id=…&s=…`) are sent only on pressing the button.
  All four mail-link pages remain noindex.
- The launch build omits `waitlist.js` and `prelaunch.css`. The mail links and earlier
  preview forms share `public/mail-form.js` for messages and same-origin requests.
  In a prelaunch preview, `public/waitlist.js` checks the address with the edge function's rule (a test compares them),
  shows labelled errors, posts to `/api/waitlist*` with `fetch` and shows the answer. Without the
  script the form posts its body to `/api/waitlist` (`form-action 'self'` in the CSP), never a
  query string. It sets no cookie and stores nothing.
- While the stage is `waitlist`, `llms.txt` also carries Legal's text for assistants
  (`content/llms-waitlist.md`, L-1): a sign-up is pending until the person confirms.

### Launch: badges, one QR code and /app

`config/stores.mjs` holds the App Store and Google Play URLs and `APP_LINK` (`https://snacklist.app/app`).
The badges link the listings. On a wide screen the download block shows one QR code of `APP_LINK`
beside them; below 720 px it hides. The code is drawn at build time (`qrSvg` in `landing.mjs`, package
`qrcode`, error correction M) as inline SVG. The badges in `public/media/badges/` are the official artwork.

`/app` is three temporary redirects in `vercel.json` (`permanent: false`, so 307). Each `has` value
must match the whole `User-Agent`: iPhone, iPad or iPod to the App Store, then Android to Google Play,
then every other browser to the web app (`WEB_APP_URL`). No function, cookie or script on that path.

`/get` stays the older function (`api/get.mjs`, rewritten in `vercel.json`): an iPhone or iPad goes to
the App Store, Android to Google Play, everything else to `/de` or `/en` by `Accept-Language`.

### The functions under /api

`api/waitlist/index.mjs`, `confirm.mjs` and `unsubscribe.mjs` are Vercel functions (Node, region
`fra1` from `vercel.json`). At launch `api/_registration.mjs` returns `410` for sign-up and
confirmation before reading a body or calling the upstream. Unsubscribe remains available.
The routes that forward to the `waitlist` edge function via `api/_waitlist.mjs` answer `404`
until both variables are set in the Vercel project.

| Variable | |
| --- | --- |
| `WAITLIST_UPSTREAM_URL` | `https://<ref>.supabase.co/functions/v1/waitlist` |
| `WAITLIST_PROXY_SECRET` | the edge function's `WAITLIST_PROXY_SECRET` |

They never log an address, a token, a body or an IP; each request logs one line like
`waitlist signup 202`. `npm run preview` serves them too, with the variables of its own process, so
the whole flow runs against a local edge function:

```bash
WAITLIST_UPSTREAM_URL=http://127.0.0.1:54321/functions/v1/waitlist WAITLIST_PROXY_SECRET=… npm run preview
```

### Noindex

The launch guard requires the site-wide noindex header to be absent. Waitlist mail-link pages and
other explicitly unlisted or draft content keep their own noindex metadata where applicable.

## Placeholders

A `⟦…⟧` marker (job 82's placeholders for copy not written yet) fails every build, preview and
local too, naming the file. Write open facts as `[PETER: what is missing]` instead; preview builds
warn, a production build (`VERCEL_ENV=production`) fails while any published page still contains
one.

## For AI agents

`agent.mjs` (job 93) writes what agents read next to the HTML: a Markdown twin of every page at
its URL plus `.md` (`/de.md`, `/en/guides/claude.md`, linked from the page's head), `llms.txt`
(head from `content/llms.md`, the link sections generated), `llms-full.txt` (every listed twin),
`sitemap.xml`, `robots.txt`, JSON-LD in the head (`WebSite` on landing pages, `TechArticle` on
guides, `FAQPage` from the help pages' „Häufige Fragen“ / "Common questions" section (`FAQ_HEADINGS`)) and, only while
`releases/flags.json` has `public-api` on, `openapi.yaml`. Then its checks read the finished
`dist/` the way an agent does and fail the build with every problem: twins, llms.txt structure and
links, robots.txt, hreflang pairs, the sitemap, JSON-LD, guide and FAQ structure, links with
fragments, the API description, and at `launch` in `config/stage.ts` any noindex left.
`node agent.mjs [dist]` runs the checks alone.

Text that waits for Peter's approval in his own words starts with a marker: `⟦LAUNCH COPY⟧` and
`⟦LAUNCH COPY FAQ⟧` (Snacklist PM's copy), `⟦LEGAL W1⟧` (a retention period), `⟦LEGAL W2⟧` (consent
and privacy policy) and `⟦LEGAL privacy.website⟧`. Preview builds show each as a lemon tag in the
text. A build fails while a page or shipped form asset still contains `⟦`.
Delete the marker when Peter has approved that text.

## Vercel

Vercel builds snacklist.app from `main` when `site/` or any of its
[external inputs](../docs/DEPLOY.md#guides-site-on-snacklistapp) changes.
Other branches skip the build. For backend changes since the last successful
site deployment, `scripts/supabase-gate.mjs` waits for the newest **Supabase deploy**
run covering those changes. Its success supersedes earlier failures.
A failure or timeout leaves the live site up
(`docs/DEPLOY.md`, "The site waits for Supabase deploy"). When a public release is recorded, the
**Public release record** workflow pushes the record to `main`, and that build shows the content
of the new version (`docs/DEPLOY.md`, "Guides site").

Project settings: Root Directory `site`, "Include files outside the root directory in the Build
Step" on; everything else comes from `vercel.json` (install
`npm ci`, build `npm run build`, output `dist`). `/` redirects by `Accept-Language`: `de…` to
`/de`, any other language to `/en`, no header to `/de` (the landing pages).
`dist/index.html` provides a meta refresh for hosts without these redirects. Indexing for draft,
unlisted and waitlist mail-link pages follows the rules above.
