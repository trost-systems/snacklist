# Analytics, error tracking and feature flags (jobs 19 and 44)

Snacklist measures its DACH kill gates and lifetime value in PostHog, reports app and
edge-function errors there, and takes its runtime toggles from PostHog feature flags. PostHog is
the only vendor for all three (Peter, 2026-10-31). Spec #1 "Kill-gate and LTV analytics";
decisions in [DECISIONS.md](DECISIONS.md), "Job 19" and "Job 44"; open steps in
[NEEDS_PETER.md](NEEDS_PETER.md), "Job 19", and [NEEDS_LEAD.md](NEEDS_LEAD.md), "Job 44".

| Metric | Question | Query |
| --- | --- | --- |
| Day-35 unlock share | Which share of an install-week cohort bought the lifetime unlock within 35 days of `first_open`? | [`analytics/queries/unlock_d35.sql`](../analytics/queries/unlock_d35.sql) |
| WAH | How many households added or ticked at least once in a week (Mon-Sun, Europe/Berlin)? | [`wah.sql`](../analytics/queries/wah.sql) |
| Paying share of WAH (kill gate, jobs 43 and 49) | Which share of a week's active households has Snacklist Premium (Yearly, Monthly or Lifetime) that week? | [`paying_share_wah.sql`](../analytics/queries/paying_share_wah.sql) |
| Paying households by day 35 (jobs 43 and 49) | Which share of a household-start-week cohort bought Snacklist Premium (Yearly, Monthly or Lifetime) within 35 days of its first event? | [`paying_households_d35.sql`](../analytics/queries/paying_households_d35.sql) |
| Net unlock revenue | Revenue per month after VAT and store fee, refunds subtracted, restores zero | [`revenue_monthly.sql`](../analytics/queries/revenue_monthly.sql) |
| Household retention | Share of an install-week cohort still adding or ticking in week 1-12 and month 1-11 | [`retention_weekly.sql`](../analytics/queries/retention_weekly.sql), [`retention_monthly.sql`](../analytics/queries/retention_monthly.sql) |
| Manual reorders | Category (route order, store layout) and store reorders per household | [`reorders.sql`](../analytics/queries/reorders.sql) |
| Locked integrations (job 50) | How many households did MCP or the API (job 73) refuse per week (Alexa until job 72, Siri until job 184) (each integration too), and how many of them bought Snacklist Premium within 14 days? | [`integration_blocked_weekly.sql`](../analytics/queries/integration_blocked_weekly.sql) |
| Internal filter | Installs and households excluded from every query above | [`internal.sql`](../analytics/queries/internal.sql) |
| Privacy scan (AC4) | No item names, list text, e-mails, IPs or GeoIP in the project | [`privacy_scan.sql`](../analytics/queries/privacy_scan.sql) |

## Where the data goes

- **PostHog EU Cloud**, organization and project "Einkauf", project id **319492**, ingestion host
  `https://eu.i.posthog.com`. The app and the edge functions accept that host and nothing else
  (the e2e build's stand-in `https://posthog.invalid` aside, which cannot leave the machine). No
  fallback key or host is in the code: without `POSTHOG_PROJECT_API_KEY` and `POSTHOG_HOST`
  analytics and error tracking are off.
- The **project key** (`phc_…`) is public by design but never committed. Builds get it from their
  environment: Vercel (`scripts/vercel.sh`), the release workflow (`release.yml` → fastlane,
  `--dart-define`), and Supabase function secrets for the edge functions. CI builds never have it:
  `no_posthog_in_ci` in `scripts/lib.sh` fails the e2e, web-prod and flutter gates otherwise.
- **Free tier only.** No group analytics, cohorts, dashboards or add-ons were created. A person
  exists only after identify, and only holds `is_internal` and `play_test`. Ordinary events set
  `$process_person_profile: false`.
- Project-side settings Peter set (IP anonymization, no autocapture, replay, surveys, heatmaps,
  web vitals; exception autocapture; Europe/Berlin; EUR; test-account filter, which must exclude
  `is_internal` is true or `play_test` is true) are a second line.
  The app enforces its own rules regardless: it switches every SDK feature it does not use off
  in its own config, and on the web the browser never loads the project's remote config (the
  CSP allows `https://eu.i.posthog.com` only, not `eu-assets.i.posthog.com`). The native SDKs
  do read it; only native exception autocapture depends on it (on in the project).

## Campaign counts on snacklist.app

Count requests by slot, including repeat visits and bots. There is no visitor ID,
browser analytics SDK or device storage. Only complete, single organic UTM tags
matching a planned slot in `site/public/store-links.js` qualify.

| Event | When | Fields |
| --- | --- | --- |
| `site_visit` | Routing Middleware before the static landing page | `slot`, `page` (de/en) |
| `store_click` | Mobile `/get` or a tagged badge via `/go/{store}` with one allowed slot | `slot`, `store` (apple/google) |

The server requires the project key and EU host above at runtime. It sends
`distinct_id=snacklist-site`, `$process_person_profile=false`, `$ip=null` and
`$geoip_disable=true`. During event sanitization, PostHog replaces a falsy
`$ip` (including `null`) with the capture IP, which is Vercel's egress IP.
The project's `anonymize_ips` setting discards that IP from stored events.
The server uses a fixed User-Agent and forwards no visitor IP, incoming
headers or raw queries. Counts time out after 500 ms and are never retried.

## How it is built

Since job 44 the app runs PostHog's official SDK, **posthog_flutter 6.7.0** (pinned), with
posthog-ios 4.8.0 and posthog-android 4.7.0 under it, and on the web **posthog-js 1.444.0**, served from the
app's own origin (`app/web/posthog/array.js`, `scripts/posthog-js.sh <version>` updates it).
Our guarantees sit on top of it (DECISIONS Job 44):

- **No yes, no SDK.** `Posthog().setup()` runs only once this install said yes; a no calls
  `close()`. The SDKs' own opt-out does not stop their remote-config and flag requests, so it
  is not used as the gate. Before the yes nothing at all is requested or stored by PostHog's
  code; on the web `posthog/array.js` is not even fetched. The one request without a yes is the
  app's own flag request under the shared id (see "Feature flags"), plain HTTP from Dart. `AUTO_INIT` is false in the Android
  manifest and the iOS Info.plist.
- **Two allow-list checks.** `track` checks every event against `eventCatalog`; the SDK's
  `beforeSend` (`Analytics._admit`) checks it and the context again, drops it if analytics is
  no longer live, and removes `$screen_name`. Error reports are rebuilt there from the
  scrubbed type and message. On the web posthog-js' own `before_send` then drops every
  property outside `webEventKeys` (`events.dart`), its URL, referrer, user agent, session and
  device ids among them.
- **Dart SDK access.** `app/lib/analytics/posthog_client.dart`; the ast-grep rule
  `posthog-flutter-only-in-posthog-client` fails any other import.
  For Android install attribution, Dart checks the tags and context. `InstallReferrer.kt`
  checks the engine’s grant and calls the same PostHog SDK in one main-looper turn.
  Its native `beforeSend` hook keeps only the checked properties.

| Part | Where |
| --- | --- |
| Consent gate, install id, context, the SDK's `beforeSend` | `app/lib/analytics/analytics.dart` (`Analytics`, a cubit) |
| The SDK: setup, capture, flags, super properties; the flag request without consent | `app/lib/analytics/posthog_client.dart` (`PostHogClient`, `sharedFlags`, `sharedFlagsId`) |
| posthog-js on the web: loading, `init`, `before_send` | `app/lib/analytics/posthog_platform_web.dart` (`loadPostHogJs`), the pinned build in `app/web/posthog/` |
| Deleting the native SDK's files at an off | `app/lib/analytics/posthog_platform_io.dart` (`forgetPostHogState`), Android: `MainActivity.forgetPostHog` (`familygroceries/posthog`) |
| Event catalog and allow-list | `app/lib/analytics/events.dart` (`eventCatalog`, `checkEvent`, `contextKeys`, `webEventKeys`) |
| `is_internal` rules, the `tester_groups` property | `app/lib/analytics/internal.dart` (`isInternal`, `testerGroupsProperty`) |
| Tester groups: read at sign-in and on return from the background, kept per user | `app/lib/analytics/tester_groups.dart` (`TesterGroupsSync`), `public.my_tester_groups()`, `DeviceCache` `analytics.tester_groups` |
| Error type names and the scrubber | `app/lib/analytics/exceptions.dart` (`errorType`, `scrubMessage`, `scrubException`) |
| Uncaught-error hooks, start-up from the build defines | `app/lib/analytics/setup.dart` (`reportUncaughtErrors`, `startAnalytics`, `allowedHost`); defines in `app/lib/core/environment.dart` |
| Feature flags | `app/lib/analytics/flags.dart` (`Flags`, read as `Analytics.flags`) |
| Consent screen | `app/lib/analytics/consent_screen.dart`, route `/analytics-consent` |
| More switch; install id and test error for internal users | `app/lib/more/more_screen.dart` (`more-analytics`, `more-install-id`, `more-test-error`) |
| Edge-function error tracking | `supabase/functions/_shared/telemetry.ts` (`withTelemetry`, `Telemetry`); its own sender, not posthog-node (DECISIONS Job 44, item 16) |
| Purchase events | `supabase/functions/purchases/` (job 25), `supabase/functions/_shared/purchases.ts` |
| HogQL and its reference | `analytics/queries/*.sql`, `analytics/metrics.ts`, tests in `analytics/metrics_test.ts` |

## Consent

- **Opted out by default.** No event and no error is captured, queued or sent until the user
  says yes on this install. A "no" is stored too and never asked again. Without a yes the app
  only asks PostHog for flags under one id every such install shares, which carries nothing
  about the install (see "Feature flags", Legal §18 FL1').
- **When it is asked:** right after the first sign-in on an install, before onboarding (create or
  join a household) and before the list (Peter, 2026-10-27). The router's only gate,
  `authRedirect`, sends a signed-in user to `/analytics-consent` while the install has not
  decided; an invite (`?invite=` or `/join/<code>`) rides along, so the link still ends on joining.
  A browser tab authorizing an MCP client (`next=/oauth/consent…`) is not interrupted; the app
  asks the next time it is opened. The login screen sends nothing. The only event allowed before
  sign-in is an explicit HA2 answer or Skip after current consent on an internal install.
  A shared flag response alone never enables the question.
- **Per install**: a later sign-in on the same install (another account included) is not asked
  again. More → Nutzungsdaten switches it; on asks the consent question first in a sheet and only „Erlauben“ says yes (Legal N-298, job 317). Off stops the SDK at once and deletes the install id,
  ours and the SDK's: after `close()` the app deletes the native SDK's files (ids, queue, flags;
  DECISIONS Job 44, item 3), and a start with a stored no deletes them again. Nothing captured
  before a yes is ever sent later. The pinned native SDKs flush already queued events on
  `close()`, including Android install attribution handed over before withdrawal. They offer
  no supported way to drop the queue first. Nothing captured after the off is taken. At
  sign-out the SDK keeps running: what it holds is sent, nothing new is taken.
  On web, `close()` removes the flag listener but leaves posthog-js running. The browser sends permitted
  events individually (`request_batching: false`) so a pending batch
  cannot fire on a timer after consent is withdrawn. This costs more
  requests for consenting web users. An in-flight request can still finish.
- **The install id exists only after a yes** (job 33b, legal review H-08, TDDDG §25): a yes
  makes and stores it, a no or off deletes it together with the `first_open` mark, and a later
  yes makes a new one. Without a yes the device holds only the decision (`analytics.consent`),
  never an id. An id an older build (job 19) stored without a yes is deleted at the next start;
  an id stored with a yes keeps working.
- **A build without a key** (CI, fg, local debug) never shows the screen: nothing could be sent.
- Peter approved the wording (DE and EN, the legal review's version) on 2026-10-30; job 33b
  removed the "ENTWURF" mark from the screen and from More. Version 2026-11-01 is Legal's
  12:55 text with the buttons „Erlauben“ / „Nicht erlauben“ ("Allow" / "Don't allow"), equal
  weight, none pre-selected (approved by Peter 2026-11-01). Version 2026-11-10 is the
  same text with Snacklist for Hummlist (job 174). Version 2026-11-11 adds
  examples of the usage data (items, households, setup, which tips are shown), since the app sends
  household and setup events and tip ids: the policy promises a new ask when the notice covers new
  data (job 178, Legal N-125). Version 2026-11-14 also names Siri among the
  examples, since the voice function sends `siri_add` and `siri_read` (Legal N-146).
  Version 2026-11-18 also names connected apps, MCP and API keys, since the API sends
  `api_key_used` (Legal N-251, N-147b).
- **Consent text version** (Legal Review 2026-11-01, addendum 12:35; EDPB Guidelines 05/2020
  Rn. 108, 110): every decision is stored with the version of the text it was given under,
  `consentTextVersion` in `app/lib/analytics/consent_version.dart` (now `2027-01-01`). On the
  device it is `analytics.consent_text_version` next to `analytics.consent`; on the server
  `analytics_consents.consent_text_version` (`record_analytics_consent(p_install, p_consent,
  p_internal, p_answered, p_text_version)`). Each version's exact DE and EN text is kept in
  [`docs/consent/`](consent/README.md), the older ones (2026-10-30 and PR #165's, both stored
  without a version) included; `app/test/analytics/consent_version_test.dart` checks the app's
  strings against the current file and the functions' `CONSENT_TEXT_VERSION` against the app's.
  **A yes with no version or an older one counts as no decision**: at the start the app deletes
  it, the install id, the `first_open` mark and the SDK's data on the device, as on a no, sends
  no events and no errors (flags only under the shared id) and shows the consent screen again; only a new yes
  starts the SDK, with a new install id. A no stays a no whatever its version. The server does
  the same for its events (`analyticsSubject` in `supabase/functions/alexa/store.ts`): only a
  newest answer that is a yes to a current version counts (`CURRENT_CONSENT_TEXT_VERSIONS` in
  `supabase/functions/_shared/consent_version.ts`: only 2027-01-01). The layered notice links to
  §9 and covers the optional survey and Google Play Install Referrer. Neither source
  is authorized by 2026-12-12. See the [change rules](consent/README.md).
- **`first_open`** is sent at the moment of consent on the first sign-in of an install, once per
  install id, not at process start. Install-week cohorts therefore start at the first consented
  open. Someone who said no and later switches it on under More sends `first_open` then, and so
  does someone who switched it off and on again: that is a new install id.

## OB-R2 answer consent (internal only)

| Event | Permitted answers | Authority |
| --- | --- | --- |
| `onboarding_answers` | `household` = `turns`, `together`, `just_me` and `list_entry` = `pasted`, `typed`. Missing answers are omitted. | Accept on the separate post-paywall notice `ob-r2-1` |

The ordinary SDK and web allow-list reject this event. Only an internal
install with `onboarding-ob-r2` on and separate consent may send it. The
app and the EU `onboarding-answers` function both restrict the codes. The
draft has no answers. No replay queue, device context, list contents, invite
codes, store names or free text. The function sets the internal marker,
disables geolocation and requests a person profile so deletion works.

The device saves a fresh random withdrawal proof before capture. The
service-only table stores its hash and generates a different random PostHog
ID. Only a guest who accepts and initiates sign-in in this same onboarding
can link once. A second proof lives only in memory on the device. Sign-out,
withdrawal and exit end link authority. The app checks the receipt and
current account before linking. The server verifies the app session and
commits the account reference before forwarding `$identify`. The linked ID
is `ob-r2:` plus a hash of the account UUID and receipt digest. This scopes
deletion to one consent even if two devices link to the same account.
Signing in before acceptance produces no link.

Withdrawal on the guest list, signed-out Start or More → Usage data stops
linking immediately. One local write replaces consent with a pending
request. Only the proof is retried, every minute while running and at
startup, independent of flags, SDK or sign-in. Offline devices must reconnect
to deliver it. Only a successful server acknowledgement clears the slot.
An early withdrawal blocks an overtaken capture for a day. No client chooses
a deletion target. Deleting the Auth user clears every linked foreign key
in the deletion transaction, making all those rows due even after sign-out
or deletion elsewhere. Unlinked answers have no account association.

### Required before any internal rollout

Keep the flag off. No production setup is part of this change.

1. Use a dedicated EU PostHog project for answers only. Set **Project →
   Product analytics → Events retention** to **12 months** (Free defaults to
   one year). Check the effective setting against privacy § 9. PostHog
   [retention](https://posthog.com/docs/data/events-retention) runs monthly
   and leaves profiles. The worker independently requests erasure at 12
   calendar months from capture registration, even without another app open.
2. Apply `20270102120000_onboarding_erasure.sql` and deploy the Edge function
   in EU Supabase. Set server-only `OB_POSTHOG_PROJECT_ID` (numeric),
   `OB_POSTHOG_TOKEN` (capture token for that same project),
   `OB_POSTHOG_PERSON_KEY` (personal API key restricted to that project,
   `person:write`) and `OB_ERASURE_SECRET`. Mirror the latter in Supabase
   Vault as `ob_erasure_secret`. Never log request bodies, headers, IDs or
   answers. Rate-limit the public guest endpoint at the gateway.
3. As database owner call `public.schedule_onboarding_erasure` with the EU
   project reference. Verify pg_cron job `onboarding-erasure` checks every
   five minutes and pg_net reaches the protected `/sweep` route. Keep it
   running with all credentials even if the pilot stops. Monitor failed HTTP
   responses and overdue row counts without exporting identifiers.
4. Verify guest withdrawal, linked withdrawal, remote account deletion,
   expiry and retry with synthetic staging grants. Confirm both IDs disappear
   in the correct project and ordinary analytics remain intact. Retire
   earlier direct-capture builds first. Their old IDs are public identifiers
   and cannot authenticate withdrawal. Verify no prior pilot events exist
   or have an operator erase those pilot events and profiles before rollout.

The worker uses PostHog's [right to be forgotten API](https://posthog.com/docs/privacy/data-storage#right-to-be-forgotten),
`POST /api/projects/{project_id}/persons/bulk_delete/` with both distinct IDs
where linked and `delete_events: true`. This removes the entire answer person
including identify events. Failures retry after 15 minutes. A 202 queues
work. The worker repeats after a day to catch late ingestion and only
removes bookkeeping after a subsequent empty match. PostHog processes
event deletion asynchronously in batches. Its backup expiry is separate.

## Event catalog

Every ordinary event carries `install_id` (a random UUID made at the yes; new on a reinstall or after
switching off and on), `household_id` (absent before joining), `platform` (`ios`, `android`,
`web`), `app_version` (`0.1.0+1023`), `is_internal`, `play_test`, `$geoip_disable: true`,
`$process_person_profile: false`. After sign-in the app calls `identify` with the account id
(`auth.users.id`, the same id RevenueCat already uses, not an e-mail). That id is the PostHog
distinct id from then on, so a purchase RevenueCat sends attaches to the same person. The person
profile holds only `is_internal` and `play_test`. Ordinary events still set
`$process_person_profile` false. On the web, posthog-js turns that flag true
after identify (`person_profiles: identified_only`); the allow-list's
`before_send` sets it false again, so an ordinary event does not write the
person. `$identify` keeps it, and its `$set` is only the two flags. No e-mail or name is a property. PostHog's `uuid` comes from the SDK, which sends it again on a
retry, so a retried batch is not counted twice. No `$ip`. With `ANALYTICS_HOUSEHOLD_GROUPS=true`
(off; group analytics is paid) it also sends `$groups: {household: <id>}`. The SDK adds its own
properties (next section). Until job 44 events also carried `event_id`, `distinct_id` as a
property and `$lib: hummlist-app`; no query reads them.

| Event | When | Properties |
| --- | --- | --- |
| `install_attribution` | Android only, after identify and a current yes. The layered-consent change ships the notice, version bump and policy §9 first. Cancel on withdrawal or session change and recheck before capture. An empty file in Android’s `noBackupFilesDir` reserves the Binder call once per install. Honor the pre-#363 preference on upgrade. | `utm_medium` must be `organic`, `utm_content` a post in `site/public/store-links.js` (regenerate with `node site/scripts/generate-post-slots.mjs`), `utm_campaign` and `utm_source` its second and third parts. Each must occur once. |
| `first_open` | the first yes on an install, after identify, and after tester groups when the install is not already internal | none |
| `app_opened` | each time the app is shown, including that session; a second one within 5 seconds is not sent | none |
| `household_created` | the server created the household; once, also when a retry finds the household a lost answer made (job 22) | `store_count` (0 to 50: how many stores were picked or typed in onboarding, job 58; never their names); `default_stores` from builds before job 58 (true: dm, Lidl and Edeka; false: Skip); `context` (job 169b: `onboarding`, or `switcher` for the switcher's "Neuer Haushalt"; missing from builds before it). A retry with the same request id answers the same household, which is counted once |
| `household_switched` | job 169b: the user picked another of their households in the switcher sheet; not for the switch that follows a create or a join (those send `household_created` and `invite_accepted`) | none; the household switched to rides along as `household_id` |
| `invite_accepted` | the server confirmed a new membership from an invite (`accept_invite` answered `joined`; not when the user was a member already, except as the answer to a try whose answer was lost) | `method`: `link` (the code came from `/join/<code>`, `?invite=` or the pending invite kept on the device, and was not edited), `code` (typed) or `paste` (job 169b W2: the start screens' "Einladung einfügen") |
| `household_joined` | the same confirmation, counted once beside `invite_accepted` | none |
| `invite_sent` | The share sheet opened or the clipboard confirmed a link or code write. A denied copy sends neither invitation event. Count once per successful action. | `channel` (`share_sheet`, `copy_link`, `copy_code`), `context` (`onboarding`: Step 3 after creating; `settings`: More, Einladungen; `switcher`: the invite sheet from a household's row in the switcher; `household`: the invite sheet from the household page; the last two job 169b W2), `kind` (`person`: one person, 7 days; `group`: the group link, up to 50 people, 30 days; job 169b W2). Never the code, the link or the household's name |
| `list_shared` | the same hand-out, counted once beside `invite_sent` | none |
| `member_removed` | job 169b W2: the owner or an admin removed a member from the household on the household page and the server confirmed it | none; never who was removed or their name |
| `list_created` | job 169b K: the user added a list to the household (the tabs' "+" or the household page's "Neue Liste") and the server confirmed it | none; never the list's name |
| `list_switched` | job 169b K: the user picked another list in the list tabs; not for the switch to a list they just created (that is `list_created`) | none; never the list's name or id |
| `item_claimed` | job 169b L: the user said "Ich bringe das" on an item they had not claimed; once per claim, never for a changed amount, a retry or an undo | `actor_role`, `household_size`; never the item, the amount or who else brings it |
| `join_requested` | job 169b W3 M: the user accepted an invite to a household that confirms joins (`accept_invite` answered `requested`); the request waits for an owner or admin | none; the user's own household rides along as `household_id`, never the one asked to join or its name |
| `join_request_decided` | job 169b W3 M: an owner or admin let someone in or turned them away on the household page and the server confirmed it | `approved`: `true` or `false`; never who asked or their name |
| `item_added` | the user added an item | `source`: `typed` (taken as typed), `spoken` (in-app dictation), `suggestion` (any other row of the add sheet, a due usual, a re-add from "Zuletzt verwendet" more than 10 minutes after the tick), `scan` (job 195, F3: added from a barcode scan; allowed, not sent until the scanner ships behind its flag), `alexa` (server only, job 31: added through the Alexa skill, sent by the `alexa` function); `input_method` when known (`typed`, `voice` for in-app dictation, `assistant` for Alexa; `widget` and a bare MCP add are allowed and not sent: the widget opens the list, MCP sends `mcp_tool_call`, Siri stays `siri_add`); `actor_role` (`owner`, `admin` since job 169b, `member`; the `alexa` function reports an admin as `member`); `household_size` |
| `item_ticked` | the user ticked an item off | `actor_role`, `household_size` |
| `category_reordered` | a new category order reached the server | `scope`: `default` (route order) or `store` (a store's layout) |
| `store_reordered` | a new store order reached the server | none |
| `store_app_opened` | job 313 (flag `open-store-app`): a tap on a linked store's app key in the list, „App öffnen“ on the list's „… ist erledigt“ card (job 399) or „Öffnen“ on its screen opened something; not counted when nothing opened | `chain` (the registry's chain id, e.g. `lidl`, from `retailerChains` in `analytics/events.dart`, which a test keeps equal to `supabase/retailers/retailers.json`), `country` (its ISO code, e.g. `DE`), `outcome` (`app`: the chain's app; `store_page`: its Play or App Store page, the app not installed; `web`: the chain's site, on the web and desktop), `source` (job 399: `header`, the key in the store's header; `card`, the done card; `store`, the store's screen). Never the store's name. Like every event it carries the context's `platform` (`ios`, `android`, `web`, ...), which the "Store app opens" insight breaks down by (job 335, `analytics/queries/store_app_opens.sql`) |
| `feedback_submitted` | the server stored a feedback note (job 21, docs/FEEDBACK.md); once per note, also after a Retry whose first answer was lost | `category` (`bug`, `idea`, `other`, `none`), `entry_point` (`settings`: More's row; `shake`: a shake on iOS or Android, job 267, flag `feedback-fb2`), `screen` (only from a shake with „Bildschirmname“ left on, never from More since job 259: a name from `screenNames` in `core/screen_names.dart`, e.g. `list`; `stores` for the List tab's Anpassen pages, never a store's id, job 78), `contact_ok` (true, false), `screenshot` (true when a marked-up screenshot went along, job 267; never the image or its storage name). Never the note's text |
| `item_categorized` | the server confirmed an add from the app (job 32a); once per added item, also after a retry whose first answer was lost; not for a restored deletion | `via`: how the server chose the category (`items.categorized_via`): `household` (a correction of this household, also for the item's spelling variants and synonyms), `exact` (the dictionary, also after folding spelling: Karrotten), `synonym` (Paradeiser), `fuzzy` (a typo: Schokolde), `fallback` (Sonstiges), `picked` (the add brought another category than the guess), `device` (a word the classifier does not know kept the app's guess, job 470). Never the name or the canonical key |
| `dedupe_hint_shown`, `dedupe_hint_merged`, `dedupe_hint_ignored` | job 32b's duplicate hint ("Möhren steht schon auf der Liste"): `shown` when the snackbar shows, then once either `merged` (Zusammenführen) or `ignored` (any other close); the merge's undo sends nothing. Listed by 32a, sent by `ListCubit` since 32b | `actor_role`, `household_size`. Never the item names |
| `add_match_shown` | job 324 (AM2, flag `add-match-rows` on top of `add-sheet-compact`): the add sheet went from no match rows to some while typing, that is, items already on the shown list are the same thing as the typed text (open ones, or ticked ones from Zuletzt verwendet); once per such change, not per key | none; never the text or the items |
| `add_match_outcome` | job 324 (AM2): a tap on a match row or the + row next to them, or Enter (the + row; with only ticked matches, the first ticked one) did something | `outcome`: `merge` (the typed Menge folded into the open item), `tick` (the open item ticked off), `readd` (a ticked one back on the list), `separate` (the typed item added as a separate item next to the open one); never the text or the items |
| `purchase_completed`, `purchase_refunded` | server only, after store verification (see Purchases) | `product_id` (`com.snacklist.app.yearly`, `com.snacklist.app.monthly`, `com.snacklist.app.lifetime`; from Hummlist builds `com.hummlist.app.yearly`, `com.hummlist.app.lifetime`), `premium_source` (`yearly`, `monthly`, `lifetime`; job 49, absent on earlier events, which are all Lifetime), `price`, `currency`, `app_store` (`apple`, `google`), `country`, `net_amount` when known, `transaction_ref` |
| `purchase_restored` | server only | `product_id`, `app_store` |
| `trial_started`, `initial_purchase`, `purchase_renewed`, `purchase_cancelled`, `purchase_expired` | server only, the RevenueCat webhook, for an account whose current analytics consent (text version 2027-01-01) is yes. `distinct_id` is `auth.users.id`, the same id the app identifies with. `purchase_completed` and `purchase_refunded` stay on the install id | `product` (`yearly`, `monthly`, `lifetime`), `store` (`apple`, `google`), `price` when RevenueCat sent one |
| `siri_add` | server only (job 51): a Siri add reached the `voice` function, signed in with the app's Siri credential or a Shortcut's PAT; once per request, after authentication, for a user whose newest consent answer is yes (the Alexa lookup) | `result` (`success`, `fail`), `reason` (`added`, `nothing_added`, `no_text`, `too_long`, `nothing_understood`, `server`; `no_household` is allowed but not sent yet; `premium_required` (job 50) is refused since job 184, Siri is free), `language` (`en`, `de`), `source` (`native`: the Siri credential, `shortcut`: a PAT), `count` (items understood, 0 to 30). Never a name or the text |
| `siri_read` | server only (job 51): "What's on my Snacklist?" (`mode: read`) through the `voice` function, same rules as `siri_add` | `result`, `reason` (`read`, `server`; `no_household` allowed, not sent yet; `premium_required` refused since job 184), `language`, `source`, `count` (open items). Never a name |
| `integration_blocked` | server only (job 50): a household without Snacklist Premium used MCP or the API (job 73) while the server's `integration_lock` switch is on and was refused; at most once an hour per household and integration (`integration_blocks`), for a caller whose newest consent answer is yes (the Alexa lookup). Off while the switch is off | `integration` (`mcp`, `api`; Alexa stays free since job 72 and Siri since job 184, so `alexa` and `siri` are refused) and the household id. Never what was said, a tool name or its arguments |
| `mcp_tool_call` | server only (job 195, F5): one per MCP `tools/call` the `mcp` function answered, for a caller whose newest consent answer is yes (the Alexa lookup); also a locked or failed call. Not for `initialize`, `tools/list` or a request refused before a tool ran | `tool`: the tool's name from the fixed list `mcpTools` in `telemetry.ts` (`list_households`, `list_lists`, `list_items`, `add_items`, `tick_items`, `move_item`, `update_item`, `update_items`, `remove_items`, `untick_items`, `get_item`, `merge_items`, `place_item`, `set_store_order`, `list_categories`, `list_stores`, `list_recent`, `suggest_items`, `create_list`, `rename_list`, `add_store`, `rename_store`); `result` (`success`, `fail`); `reason` (`done`, `tool_error`: a tool-level error such as an unknown item or store, `premium_required`, `server`); the household the call acted in. Never the arguments, an item, store, list or household name, or the client. Like every server event, nothing for a user without a default household |
| `api_key_used` | server only (job 195, F5): one per REST API request whose key, scope and household access let it through, before the operation runs (also when it then fails), for a key owner whose newest consent answer is yes. Not for a missing, unknown or rate-limited key, a missing scope, a locked household or an unknown path. At most 1000 a day per household (the API's day limit) | `scope` (`read`, `write`: the route's scope); the key's household. Never the token, its hint or id, the route or the body |
| `scan_started` | job 195 (F3): a barcode scan began. Allowed, not sent: no scanner exists yet; it sends this only from its flagged code path | none; never the EAN |
| `off_miss` | job 195 (F3): the Open Food Facts lookup for a scanned code found no product. Allowed, not sent yet (as `scan_started`) | none; never the EAN or a product name |
| `paywall_viewed` | job 50: the Premium page showed a plan with its store price to a household that can buy it; once per visit. Never with the switch `premium_offer` or `REVENUECAT_PURCHASES` off (the page offers nothing then). The guided start sends it only when that page is actually on screen (P8a), not when the offer is skipped | `entry_point` and `source`, the same value (`more`: More's row, `integrations`: the integration settings' Buy, `history`: the history's locked row of older trips, job 199, `trip`: a trip summary's Premium card, job 234, `onboarding`: once at the end of the guided start, P8a). `platform` is the context property on every event |
| `paywall_dismissed` | the Premium page closed after it had sent `paywall_viewed`, and not after a purchase or restore that reached the store, nor while a purchase is still in progress | none |
| `purchase_started` | Buy was tapped, before the store's sheet | `product`: `yearly`, `monthly` or `lifetime` |
| `purchase_failed` | the store sheet ended without a purchase | `reason`: `cancelled` (the person closed it) or `error` (anything else). No error code |
| `assistant_connected` | an MCP token, an API key or an OAuth approve succeeded | none |
| `review_prompt_requested` | job 155: the app asked the store for its rating prompt (`ReviewPrompt.requestIfDue`) after a completed trip in a public store build, every gate passed (`app/lib/review/review_gates.dart`) and the store had a prompt; at most twice per version, three times a year. The store decides whether it shows and never says, so this counts requests, not prompts shown. iPhone release builds count as store builds, so TestFlight installs send it too, although Apple shows nothing there (their counters also start the 120-day cooldown, which carries over when a tester installs the App Store build); filter internal installs before reading it. More's "Snacklist bewerten" opens the store listing and sends nothing | none |
| `hint_shown` | job 168b: a List tab hint showed, once per session that shows it (at most one per session; a hint shows at most three sessions) | `hint_id`: the catalogue id (`HintId` in `app/lib/tips/hints.dart`: `edit-long-press`, `quick-add-amounts`, `dictation`, `siri`, `store-order`, `add-store`, `invite-partner`, `ai-assistant`, `home-widget`). Never its text |
| `hint_dismissed` | job 168b: the X on a hint (it never shows again) | `hint_id` |
| `hint_acted` | job 168b: a hint's button (Einladen, Zugänge verwalten, Haushalt erstellen) on the List tab; not on More → Tipps | `hint_id` |
| `checklist_step_done` | job 168b: an item of the „Erste Schritte“ card is done while the card is not hidden; once per user and step on the device | `step`: `invite` (a second member joined), `first_shop` (the user ticked an item off or saved an edit; until job 204, the user's tick emptied the list) |
| `checklist_dismissed` | job 168b: the X on the „Erste Schritte“ card | `open_steps`: items still open, 0 to 3 |
| `heard_about_answered` | HA2, once on tapping a choice or Skip after drafting the first private list. Requires current consent and `onboarding-heard-about` targeted to `is_internal = true`. Excludes invite flows. Back, exit and restart send nothing. | `source` only, one of `x`, `linkedin`, `instagram`, `youtube`, `tiktok`, `friend_family`, `store_search`, `google_search`, `ai`, `forum`, `other`, `skipped`. No text or person properties. |
| `onboarding_completed` | job 168b: the guided start's invite step was left (the household made with the answers before the account); once per guided start. „Nur ich“ alone, which has no invite step, sends it when the setup ends. Not for someone whose draft went into a household they already had | `kind`: the first „Mit wem“ pick (`partner`, `family`, `flat`, `club`, `solo`, `other`) or `skipped`; `kind_count` 0-6; `item_count` 0-500 (things added on „Was fehlt gerade?“); `store_count` 0-50; `invited` (an invite was made on the step). Never the name, the „Andere“ words, stores or items |

Rules that keep it one event per user action (AC3, AC9):

- Events fire where the user acts (`ListCubit.tick`, `addParsed`, `readd`, the reorder methods,
  `SessionCubit.createHousehold` and `join`), never where ops are sent. An op retried after a
  reconnect, a realtime echo, or a resync sends nothing.
- Undo sends nothing: the tick snackbar's "Rückgängig" (`ListCubit.untick`, job 471) and a tap on
  the item under "Zuletzt verwendet" within 10 minutes of the tick (`ListCubit.undoWindow`, the window in which
  `suggest_items` drops the purchase too) are its undo, no `item_added`; the add sheet's undo deletes, a
  restored deletion re-inserts; none is an event. Ticking again after an undo is a new action and
  sends a new `item_ticked`.
- A tick of an item that is not on the list, an add of something already on it, a reorder that
  leaves the order as it was, one refused offline, or one the server rejected: nothing.
- Hiding a category in a store's layout is not a reorder.
- MCP and Siri adds and ticks are not counted (PM, 2026-10-25): the app only. Alexa adds are
  (Spec #7, job 31): see "Alexa" below.
- `item_categorized` is the one list event sent on the server's answer, not on the tap: only the
  server knows how it categorized. An op is acknowledged once, so it is still one event per add.

Adding an event (jobs 21 and 22): add it to `eventCatalog` with a rule per property, a case to
`app/test/analytics/events_test.dart`, and a row here. Free text can't be added by accident: a
property needs an explicit rule (`OneOf`, `IntIn`, `IsBool`), and `checkContext` refuses any other
key. Server events: `serverEventCatalog` in `telemetry.ts`.

## What the SDKs add (job 44)

For events captured in Dart, the native SDKs now add their system properties
before `beforeSend`. The app strips SDK metadata such as device and session
fields, validates the remaining properties and keeps the event's person
processing option. The SDK's exception steps are disabled. The web SDK
adds its properties later. Events built entirely by native code, including
native crash reports, bypass the Dart callback and can carry the native
properties below.

- **Web (posthog-js)**: only what `webEventKeys` admits: `$os`, `$os_version`, `$browser`,
  `$browser_version`, `$browser_language`, `$device_type`, `$screen_height`, `$screen_width`,
  `$viewport_height`, `$viewport_width`, `$timezone`, `$lib` (`posthog-flutter`),
  `$lib_version`, `token`, `distinct_id`. Never the URL, path, referrer, user agent, session
  or device id. posthog-js keeps everything in memory: no cookie, no localStorage.
- **iOS (posthog-ios)**: `$app_name`, `$app_version`, `$app_build`, `$app_namespace`,
  `$is_testflight`, `$is_sideloaded`, `$device_manufacturer`, `$device_model`, `$device_name`
  (the model, such as "iPhone", not the name the user gave the phone), `$device_type`,
  `$is_emulator`, `$os_name`, `$os_version`, `$screen_width`, `$screen_height`, `$locale`,
  `$timezone`, `$network_wifi`, `$network_cellular`, `$lib`, `$lib_version`, `$session_id`
  (random, in memory, new after 30 minutes idle), `$is_identified`, debug counters.
- **Android (posthog-android)**: the same app, device, OS and screen properties plus
  `$screen_density`, `$network_bluetooth`, `$network_carrier` (the mobile network's name) and
  `$user_agent`/`$raw_user_agent` (the system HTTP agent: Android version and device model).
- **Linux desktop** (fg only): app name and version, OS, screen, time zone, session id.

The flag request (`/flags`) carries the install
id, the SDK's device id (the same id), the time zone and the SDK's name and version.
`privacy_scan.sql` lists all of them, so anything else that shows up is a finding. The context
is also registered as super properties, so what the native SDKs build themselves (crash
reports) carries `install_id`, `household_id`, `is_internal` and `$geoip_disable: true` too.

## Alexa (job 31)

An item added through the Alexa skill is `item_added` with `source: alexa`, `actor_role` and
`household_size`, sent by the `alexa` edge function (`serverEventCatalog` in `telemetry.ts`, which
allows nothing else), once per item that was not on the list yet.

Consent is per install and lives on the device, so the app tells the server each install's answer
(`record_analytics_consent(p_install, p_consent, p_internal, p_answered, p_text_version)`, table
`analytics_consents`, no client may read it): when the user answers, switches it under More, marks the install internal,
or signs in (an account new on an install that already answered). A no is recorded under the
install id it had before job 33b's no deletes it, or, for an install that never had one, under the
nil UUID. An answer the user gives is always their newest; a start or sign-in only records a new or
changed answer, so it never outranks a newer answer on another device. The function
counts an Alexa add only while the user's newest answer is a yes to the current consent text
version (above), with that install as
`distinct_id` and its internal mark as `is_internal`; otherwise nothing is sent. A build without a
key never records an answer, so its users' Alexa adds are never counted. Item names, the
utterance, Alexa's user id and tokens are never sent.

## Never sent

Item names, quantities, brands, details, category or store names, household names, display
names, e-mail addresses, invite codes, tokens, request bodies, IP addresses, GeoIP. The allow-list
makes them impossible as event properties; `privacy_scan.sql` checks the project after real data
arrives (AC4, the lead runs it).

## `is_internal`

In a build that can send, a debug or profile build and a user in the tester group `internal`
see "Installations-ID kopieren" (after a yes) and "Testfehler senden" below the version line under
More (`Analytics.showsInternalTools`). The other rules below only mark analytics: a test account
or the RevenueCat tester household (App and Play Review's accounts) gets no tools.

True when any of these holds (`isInternal`, `app/lib/analytics/internal.dart`):

- a debug or profile build, or a Vercel preview deployment (`ANALYTICS_INTERNAL_BUILD`, set by
  `scripts/vercel.sh` for every deployment but production);
- an emulator or simulator (`device_info_plus`, already a dependency), a TestFlight install
  (the App Store receipt's last path component is `sandboxReceipt`), or a Firebase Test Lab /
  Play pre-launch device (`Settings.System` `firebase.test.lab` is the string `true`). Play's
  internal track is not distinguishable from production. These three are read only after a yes
  to the current consent text, and before `first_open`; a no or no decision leaves them false
  and does not read the device;
- the signed-in user is in the tester group `internal` (`public.tester_groups`, "Tester groups"
  below). There is no switch on the device: the long press on the version line that marked an
  install internal is gone since job 337, and the app deletes the mark older builds kept
  (`analytics.internal`) at start;
- the household is in `ANALYTICS_INTERNAL_HOUSEHOLDS` (Peter's family; a build define, not in
  code);
- the user's e-mail domain is a reserved test domain (`.test`, `.invalid`, `.example`,
  `.localhost`, `example.com/.net/.org`: the fixtures' `fg.test` and `fg-test.invalid`, e2e's
  `example.test`) or in `ANALYTICS_INTERNAL_EMAIL_DOMAINS`. The e-mail is read on the device only.
- the user is a test account (below).

### Reserved-domain accounts send nothing

Our fixtures are not people, so a release build sends them no analytics at all (job 466). A test
account (`isTestAccount`) is an e-mail on a reserved test domain (the list above, without
`ANALYTICS_INTERNAL_EMAIL_DOMAINS`, whose addresses are people and keep sending, marked internal).

While one is signed in to a release build, `Analytics` stops the SDK as a no would (no event, no
error report, no native crash report, no flag request with the install id) and serves the shared
flags (`sharedFlags`), but keeps the stored answer and the install id: the consent switch still
shows the user's answer. Signing out starts nothing: the SDK waits for a signed-in user who is not
a test account, who starts it again with the same id. A yes given while a test account is signed
in stores the yes and starts nothing, and a stored yes without an install id (which only such a
yes leaves) starts nothing at a signed-out start either. At a new start with a stored yes, `main.dart` hands the user the auth client restored to
`Analytics.load` (`startAnalytics(user:)`), so a test account's install starts no SDK there either.
The e-mail is read on the device only; no event or property says "test account".

### Play review accounts and Test Lab (`play_test`)

A Play review address, trimmed and lower-cased, matches `^[a-z]+\.[0-9]{5}@gmail\.com$`
(one or more letters, a dot, five digits, `@gmail.com`). It is not `is_internal`. The app still
sends, and sets the person property and the event property `play_test` true from the first event
after sign-in. `identify` runs first, so earlier events on the install id alias onto that person.
The address is never sent. A real person can match, so the flag is sticky and nothing is deleted.

Only after a yes to the current consent text, `note_play_test()` sets `households.play_test`
for that address. A later yes runs it once for the household then shown. Neither
`note_play_test` nor `household_play_test` is called while consent is no or not yet given.
The household mark is never cleared until the household is deleted. Other members who agreed
read it with `household_play_test` and their later events carry `play_test` too.
Their earlier events are excluded once the PostHog filter is on the person property.

A Firebase Test Lab device sets both `is_internal` and `play_test` before `first_open`, and
only after that same yes.

The PostHog test-account filter must exclude `is_internal` is `true` OR `play_test` is `true`
(on the person, so events from before the property was set are excluded too). Peter configures
that filter. RevenueCat's native PostHog integration is not used: it would send
purchases without the in-app consent. The purchases webhook sends the lifecycle events
under `auth.users.id` (the distinct id after identify), and only when the current
consent is yes.

On the server: a test account's answer is not recorded (`record_analytics_consent` is not called
while one is signed in), so no server event (Alexa, MCP, voice, API) follows a yes given on a test
install; the server keeps that user's earlier answer, if any (least data). Before an account is known, consent starts the SDK for flags with a fresh id.
An eligible internal install can also send the optional HA2 answer then. Signing in to a
reserved-domain account stops the SDK.

Not stopped, only marked `is_internal`: debug and profile builds (also with a test account, so a
local proof still sees its events), the tester group `internal`, `ANALYTICS_INTERNAL_HOUSEHOLDS`
and the RevenueCat tester household. The e2e build lists `e2e.snacklist.app` in
`ANALYTICS_INTERNAL_EMAIL_DOMAINS` (`app/config/e2e.json`) and `newEmail` uses it, so the specs'
accounts keep sending; `testAccountEmail` makes an `example.test` one that sends nothing.

Server events are internal when the `ANALYTICS_INTERNAL` function secret is `true` (local proofs)
or when the install they are sent for was recorded internal with its consent answer
(`analytics_consents.internal`, the app's `isInternal` at the time; the Alexa lookup).
Every gate query drops every event of an install or household that **ever** sent
`is_internal = true` (`internal.sql`, AC10), so a phone marked internal late, or a tester in a
household, leaves no trace. PostHog cohorts need person profiles, which the app does not create,
The app now creates a person at identify, with only `is_internal` and `play_test`. The gate
queries still filter on the event property. The dashboard test-account filter is the person
properties, configured by Peter: exclude `is_internal` is true or `play_test` is true.

### Tester groups

Testers are segmented on the server only (job 337, Peter TG1). `public.tester_groups` holds one
row per user and group: `user_id` (cascades with the account), `group_name` (`^[a-z0-9-]{2,32}$`)
and `added_at`. A user reads only their own rows, through `public.my_tester_groups()` (a sorted
`text[]`); no client can insert, change or delete one. The lead writes them with SQL as the
service role (the Supabase SQL editor, or `psql` on the project's connection string):

```sql
-- Find the user (never commit the id).
select id, email from auth.users where email = '<email>';
-- Add them to a group: `internal` makes them internal; any other name is an opt-in group.
insert into public.tester_groups (user_id, group_name)
values ('<user-uuid>', '<group>') on conflict do nothing;
-- Remove them from it.
delete from public.tester_groups where user_id = '<user-uuid>' and group_name = '<group>';
-- Who is in which group.
select u.email, t.group_name, t.added_at
from public.tester_groups t join auth.users u on u.id = t.user_id order by 2, 1;
```

The app reads the groups at every sign-in and whenever it comes back from the background
(`TesterGroupsSync`), keeps the last user's in `analytics.tester_groups` for an offline start and
deletes them at sign-out. A change reaches a running app at its next return from the background.

`internal` makes the user internal (above). Every group goes to PostHog as the flag property
`tester_groups` (below); nothing else depends on a group name. Name groups by what they test:
`beta-de`, `alexa`, `trip-mode`.

### PostHog's "Filter out internal and test users"

The project's test-account filter (on by default in new insights) excludes cohort 293017. A
cohort is a set of persons, and the app and the functions send every event with
`$process_person_profile: false`, so no event has a person to match against: going by PostHog's
documented behaviour, the cohort filter removes none of these events, internal or not (job 195
could not read the cohort with this repository's key, which has the error-tracking scope only).
Use the gate queries (`internal.sql`) or an event-property filter `is_internal` is not `true` in
ad-hoc insights. Adding that property filter to the project's test-account filters is Peter's
call (`docs/NEEDS_PETER.md`, job 195); unlike `internal.sql` it drops only the events that carry
`is_internal = true`, not the earlier events of an install marked internal later.

## Error tracking

The protected publication job reads the last 24 hours of unhandled iOS,
Android and web exceptions in EU PostHog. It sends Release Guard only the
issue UUID, version and build, platform, aggregate counts, last occurrence,
a restricted Dart filename and line number and an allowlisted error type.
It sends no installation IDs, error messages or raw stacks. The service
matches known builds. Tester reports can hold a release, including a test
error sent from More. Only distinct non-internal users count toward repair
eligibility. See [the operating procedure](RELEASE_AUTOMATION.md#error-signals-and-the-mac-worker).

- **App, Dart:** `reportUncaughtErrors` hooks `FlutterError.onError` (still presented as before)
  and `PlatformDispatcher.instance.onError`, and `main` runs in a zone; all three hand uncaught
  errors to `Analytics.captureException`, under the same rules as events (consent, signed in,
  `is_internal`). It hands the error to posthog_flutter's `captureException`, which builds
  `$exception_list` (type, value, mechanism, raw frames; on the web each frame's `chunk_id`);
  `beforeSend` then puts our readable type and scrubbed message into the first item, gives every
  cause `<redacted>`, keeps code locations only in frames, and drops the rest (the SDK's
  `flutter_error_details` included). The SDK's own Dart error hooks stay off: they would hand
  `beforeSend` strings, and the scrubber needs the error. An `AsyncError` is unwrapped.
- **App, native:** `captureNativeExceptions` and `captureNativeCrashes` are on. iOS: uncaught
  NSExceptions, Mach exceptions and signals through PLCrashReporter (experimental at PostHog),
  sent at the next launch. Android: uncaught JVM exceptions, and from Android 12 native (NDK)
  crashes read from the system's exit records at the next launch. Both need the project's
  exception autocapture setting (on since job 19).
- **Scrubbing** (`scrubMessage`): errors the Dart runtime and Flutter raise themselves (type,
  range, null-check, state, layout errors) keep the shape of their message's first line, at most
  120 characters: anything quoted, e-mail addresses, URLs, UUIDs and numbers are replaced, and
  every word outside the runtime's and Flutter's own error templates becomes `<w>`, so
  `StateError('cannot parse Hafermilch 2 Liter')` reads `Bad state: cannot <w> <n> <w>`. The
  word list is the edge functions' (`telemetry.ts`) plus Dart's and Flutter's. Every other error (a Postgres
  error echoing a value, a format error quoting its input, the app's own exceptions) keeps only a
  code that looks like one (`23505`, `invalid_invite`) or `<redacted>`. Frames carry code
  locations only; a device path keeps its file name.
- **Readable traces.** iOS and Android release builds are not obfuscated (no `--obfuscate`, no
  `--split-debug-info`), so Dart frames name their functions and files. On the web, Safari and
  other non-Chromium browsers run `main.dart.js`. The release build generates
  maps and runs `scripts/release/sourcemaps.sh inject` before the browser tests.
  The pinned CLI tags the files offline. The archive, including source maps,
  is visible to repository readers. The workflow scans the files for secrets
  before upload. With `POSTHOG_PERSONAL_API_KEY` and
  `POSTHOG_PROJECT_ID` in the Vercel project, the installer uploads those maps,
  strips them from the deployment and verifies that the served files still
  match the tested assets. The SDK sends frame `chunk_id` values for mapping
  back to Dart. Chromium runs the wasm build (job 28): its frames name Dart functions but carry
  no lines, and PostHog has no wasm symbolication.
- **Gaps** (job 44), what the SDKs do not cover or what we cannot shape:
  - **Native crash reports are not scrubbed.** They are built natively and never pass the Dart
    `beforeSend`: an NSException reason or a Java exception message goes as the platform wrote
    it. The app's own native code is two small speech checks; plugin crashes carry technical
    messages. Upstream draft in NEEDS_LEAD "Job 44".
  - **iOS keeps its crash handler after an off.** PLCrashReporter's signal handler cannot be
    removed once installed, so a crash after switching off is written to disk and sent if the
    user says yes again later (read in posthog-ios, not observed). Android does not install its
    handlers while the SDK is off; a native crash from that time is read from the system's exit
    records after a later yes (inferred).
  - **Native symbols.** iOS dSYMs and Android mapping or `.so` symbols are not uploaded (no
    obfuscation, so Dart frames read; native frames of a native crash stay addresses). The
    upload needs PostHog's Xcode build phase and Gradle plugin with the personal key on CI, a
    release-pipeline change left for a later job.
  - **No isolate hook.** The app spawns no isolate; errors in the main isolate reach the zone or
    `PlatformDispatcher`.
  - **Web:** `PlatformDispatcher.onError` does not exist there, so uncaught async errors arrive
    through the zone only; release builds minify type names, so types outside `errorType`'s list
    read as `minified:…` (upstream draft in NEEDS_LEAD).
  - **Linux and Windows:** no native crash capture (fg's Linux app only).
- **Edge functions:** every function is wrapped in `withTelemetry(<name>, handler)`: an uncaught
  exception is reported (tagged `function_name`) and answered with 500, and the voice and account
  functions also report the failures they catch and answer with 500. The event is sent before the
  response returns (3 s cap) and never carries the request, headers, tokens or item text. Its
  `distinct_id` is `edge-function-<name>`: no user, so no consent is involved (DECISIONS Job 19).
  It stays on its own sender (DECISIONS Job 44, item 16).

## Feature flags (job 44)

The app ignores legacy keys for history, prices, price summaries and trip mode. Older releases can still send historical events. Keep those flags inactive for older builds.
`market-first-trip` is a disabled design preview for a new private list.
It requires the full Market preview and `independent-lists`. An optional
recipe example follows the saved list. It keeps `onboarding_completed` at
setup, uses the existing `item_added` event with `source: suggestion` for
confirmed additions, and keeps `paywall_viewed` on the eligible priced
page. A recipe preview, a free exit or a check of the sale switch is not a
paywall view. No new events or properties. Keep ingredient names, meal
choices, kitchen answers and sample prompts out of telemetry. See the
[review](../design/studio/entry/TRIP.md) before proposing a rollout.

`independent-lists` controls the flat picker and the list creation path.
The empty `independent-lists` tester group keeps even internal installs on
the old picker until the pilot. Signed-in sessions also require the server switch and
eligible memberships. A missing RPC or ineligible group keeps the previous
picker. Refer to [the rollout guide](INDEPENDENT_LISTS.md) before enabling.
Existing event property rules still apply. Never send titles, invite codes,
chosen names, addresses, contact selections or the contents of a list.

Runtime toggles are PostHog feature flags, read in one place: `Analytics.flags.isOn('<key>')`
(`Flags`, a cubit, so a widget can `select` it). Nothing else in the app reads PostHog flags.

- **Off unless PostHog said on.** `isOn` is false for an unknown key, in a build without a
  project key (CI, fg, local debug), and offline until a first answer.
- **Two modes, chosen by the consent** (job 257, Legal §18 FL1', Art. 6(1)(f) GDPR):
  - *With a yes to the current consent text*: the SDK evaluates flags for this install, its
    distinct id the install id, as before. After the first answer it serves what it received
    last, also offline and at the next start (native SDKs keep it on disk; posthog-js asks again
    at every page load). Until the SDK has an answer the shared values stay.
    The client subscribes before setup and reads the full snapshot on each
    notification, since the callback only lists enabled flags. It unsubscribes
    on opt-out and disposal.
  - *Without one* (not asked yet, a no, a yes under an older text): one plain HTTP POST from
    Dart, the same on iOS, Android and web, to `<host>/flags/?v=2` (`PostHogClient.sharedFlags`)
    with exactly `{"token": <project key>, "distinct_id": "no-consent", "person_properties":
    {"platform", "app_version"}, "geoip_disable": true}`: one fixed id for every install
    without consent (`sharedFlagsId`), no install or device id, no cookies, no events (no
    `$feature_flag_called`), no person profile (flag requests make none), no session recording
    or experiments, no GeoIP lookup. PostHog still sees the IP address and, on the web, the
    browser's User-Agent header (a page cannot change it; iOS and Android send `Dart/x (dart:io)`),
    and keeps them with the id in technical logs, with no published period (Legal §19 N-196,
    N-197; policy §9 says so). Not the SDK, since it keeps anonymous and device ids on
    the device and sends them (`$anon_distinct_id`, `$device_id`) with its flag requests. It
    asks at every start without a yes and right after a no. The answer's on/off values, and
    nothing else, are cached in `analytics.shared_flags` (a JSON object of booleans), shown at
    once at the next start or no, so features work offline. An answer that is not 200, has
    `errorsWhileComputingFlags` or a `quotaLimited` list naming `feature_flags` (PostHog then
    serves everything off) keeps the cache; an answer that comes after a yes or a newer request
    is dropped.
  - A no switches to the shared values at once (the cache, then a fresh answer) and deletes the
    install id as before; a yes keeps them until the SDK's arrive.
- **What reaches users without consent.** Every one of them is the same id to PostHog, so a
  flag reaches them only at 0 % or 100 %: a percentage rollout hashes the one shared id and puts
  all of them on the same side, and conditions on person properties (`is_internal`,
  `distinct_id`) never match them.
- **Rule for whoever edits flags in PostHog (Legal §18 L2).** Without consent there is no person
  or property targeting. `platform` and `app_version` go as `person_properties`, so a release
  condition on them would target installs without consent by property; a negative condition
  (`is_internal` is not `true`) would match `no-consent` too. A flag meant for everyone gets one
  unconditional condition at 0 % or 100 %; internal-only flags use `is_internal = true`, and
  group flags `tester_groups` contains `<group>`, which never match `no-consent` (Legal N-313
  keeps both out of it, "Tester groups without consent"). The version conditions the flag sync
  writes (job 332, below) keep this rule: each one needs `app_build`, which only installs with a
  yes send.
- **Forcing a flag locally.** `--dart-define=FLAGS_ON=public-api` (comma-separated keys,
  `Environment.flagsOn`) turns flags on whatever PostHog serves, only in a build whose
  `POSTHOG_HOST` is not PostHog EU (local, fg, e2e and verify-snacklist builds); store and
  Vercel builds ignore it (`startAnalytics`, `Flags.forced`).
- **One account after sign-in.** The distinct id starts as the install id and, once a
  signed-in user has said yes, `identify` sets it to `auth.users.id` (the RevenueCat app user
  id). A release condition "person property `distinct_id` equals <id>" then targets that account
  on every install, not one phone (job 190 targeted the install id; that no longer matches).
  An internal install still shows the install id under More ("Installations-ID kopieren",
  `Analytics.flagInstallId`); the id leaves the device only when the user copies it. Flags are
  read with the account id.
- **Reading a flag sends nothing** (`sendFeatureFlagEvent` off, no `$feature_flag_called`).
  After a yes flags are read with `getAllFeatureFlags()` after the SDK starts and whenever it
  reports new ones.
- **Keys and rollouts live in PostHog** (project 319492). A new key in `flags.dart` reaches
  PostHog by itself once it is on main ("Flags from main and minimum versions" below); the Lead
  sets rollouts beyond internal installs by hand. The app reads
  `public-api` (the API keys under Zugänge, job 73), `default-list-voice-target`
  (the list Siri, Alexa and AI add to without a named list, on the household page and sheet,
  job 207) and `list-declutter` (one switcher for household and list in a see-through header,
  the switcher sheet, job 229) and `feedback-fb2` (feedback with a
  screenshot: the shake question on iOS and Android, the annotator, the form's Bildschirmname and
  Bildschirmfoto switches, More's „Bildschirmfoto hinzufügen“ and the shake switch under
  Einstellungen, job 267). A flag gates code paths only; it never gates consent, data or legal texts.
- **Targeting internal users and tester groups.** A flag may be released by the person
  properties `is_internal` (internal users only: members of the group `internal`, debug and
  profile builds, and the other `isInternal` rules) and `tester_groups` (the user's groups,
  sorted and comma-joined, `''` for none: `alexa,beta-de,internal`). After a yes the app sends
  `{'is_internal', 'tester_groups', 'platform', 'app_version', 'app_build'}` with
  `setPersonPropertiesForFlags` when the SDK starts and whenever a value changes, then reads the
  flags again (`PostHogClient.flagProperties`). It clears them on a no. No person profile is
  created: the properties go only with the flag request. `app_build` (the build number, a whole
  number) goes only here, never with the shared no-consent request, which sends `platform` and
  `app_version`. So a condition that needs `app_build` never matches an install without consent
  (Legal §18 L2).
  - Internal only: release condition "person property `is_internal` equals `true`", rollout
    100 %. Flags set up this way before job 337 keep working unchanged.
  - One opt-in group: "person property `tester_groups` contains `beta-de`" (PostHog's
    `icontains`), rollout 100 %. Pick group names that are not part of another one (`beta-de`
    also matches `beta-de-2`), or use the regex operator `(^|,)beta-de(,|$)`.
  - Internal or a group: two conditions in one flag (they are OR-ed).
  - Never a negative condition on either (`is_internal` is not `true`, `tester_groups` does not
    contain …): it matches `no-consent` (rule above).
- **Tester groups without consent: rejected by Legal (N-313).** Without a current yes, personal
  flags are not fetched (Legal §18 FL1'), so a tester who declined analytics gets only the shared
  flags and none released to `is_internal` or a group. Job 337 proposed adding `is_internal` and
  `tester_groups` (no id) to the shared `no-consent` request for testers. Legal rejected it
  (N-313, Nov 21 2026): the no-consent flag request never carries `is_internal` or
  `tester_groups`. The switch `sharedFlagsCarryTesterGroups` (`app/lib/analytics/posthog_client.dart`)
  stays `false` and must not be turned on; with it off, every install's shared request is the
  same (`app/test/analytics/flags_test.dart`, group "shared flags with tester groups").
- **`releases/flags.json` is not this.** It only says which changelog items wait for a rollout
  or a hold (job 40, docs/CHANGELOG.md, "Gated items"). A feature behind a PostHog flag gets its
  key there too (`"rollout": "off"`, `partial`, `full`), set by hand when the PostHog rollout
  changes, so its changelog item goes public once everyone has it.

### Flags from main and minimum versions (job 332)

The workflow `posthog-flag-sync.yml` runs `scripts/posthog/sync-flags.ts` once daily and
after every push to main that changes `app/lib/analytics/flags.dart`, `releases/flags.json` or
`scripts/posthog/`. It only creates flags and adds conditions. It never deletes a flag, never switches one off and
never changes a rollout. One exception narrows (job 498): a flag that gets a `"tester_group"` in
`releases/flags.json` while it is still on the internal default it was created with (one condition,
`is_internal = true` alone, 100 %) is switched to that tester group instead (`tester_groups`
matches `(^|,)<group>(,|$)`). A flag whose conditions a human changed is left alone; narrow it in
PostHog by hand. Put the testers in the group (SQL under "Tester groups") before the change
reaches main, or they lose the flag until they are.

**A new flag.** Add a constant to `app/lib/analytics/flags.dart`, with a `///` comment that says
what the flag shows:

```dart
/// The flag that shows the pantry tab (job 400).
const pantryFlag = 'pantry';
```

Once the PR is on main, PostHog has the flag `pantry`: active, named after the comment, with one
condition `is_internal = true` at 100 %. Only internal installs get it. To release it further,
add a condition in PostHog by hand. The sync does nothing else to a flag that already exists,
active or not. A flag deleted in PostHog comes back at the next run while its key is in
`flags.dart`.

**A minimum version.** A flag in `releases/flags.json` can carry `min_version`, the app version in
which the feature became complete; older versions never get the flag. Set it once when the feature
ships and leave it: a later release does not move it (Peter, t1100u). A feature complete in 1.1.0
keeps `>= 1.1.0` when another one ships in 1.3.0 with `>= 1.3.0`:

```json
"pantry": { "rollout": "partial", "note": "...", "min_version": "1.4.0" }
"pantry": { "rollout": "partial", "note": "...", "min_version": "1.4.0+1420" }
"pantry": { "rollout": "partial", "note": "...",
            "min_version": { "default": "1.4.0", "ios": "1.4.1+1420", "android": "1.4.0" } }
```

A version is `MAJOR.MINOR.PATCH`, optionally `+BUILD`. The object form needs `default`; its
other keys are platforms (`ios`, `android`, `web`, `macos`, `linux`, `windows`). The site's
`parseGates` and `plan_test.ts` reject anything else, so a bad value fails CI on the PR.

The sync adds the version to every condition of the flag in PostHog except the internal ones
(`is_internal = true`), which it leaves as they are:

- `"1.4.0"`: `app_version` semver ≥ `1.4.0` and `app_build` is set.
- `"1.4.0+1420"`: `app_version` semver ≥ `1.4.0` and `app_build` ≥ 1420.
- An object: a condition without a `platform` condition is split once into one per named
  platform (`platform` = `ios` and its version) and one more for every other platform
  (`platform` is not `ios`, `android`) with the `default` version. Each keeps its rollout
  percentage and variant. A condition that already names its platform (`platform` = `web`, by
  hand or from an earlier split) gets that platform's version and is never split again.

The sync owns one pair per condition: `app_version` semver ≥ directly followed by `app_build` ≥
(or is set). Later runs replace only that pair. Everything else in a condition stays as it is: a
rollout raised on the iOS half of a split, a `platform` condition set by hand, or a version
condition set by hand, such as `app_version` is not `1.5.0` for a broken release or `app_build` ≥
1600 for a newer build; it stays ANDed with the pair, so it can only narrow the flag. A platform that gets its own version after a split is added as a new condition next to the
`platform is not` one, which then also excludes it.

Each flag carries its own conditions, not a shared cohort, so a flag shows its version on its own
page. PostHog evaluates them on what the flag request sends. Every version condition needs
`app_build`, which only installs with an analytics yes send, so none matches the no-consent request
(Legal §18 L2). So a version-gated flag, even at 100 %, never reaches users who said no or never
answered. For a feature meant for everyone, skip `min_version` and add a condition without
properties at 100 % once the store release carrying it is out. A flag with only internal conditions gets no version condition until someone adds
another condition in PostHog; the next run then adds the version to it. So release a version-gated
flag in this order: add the new condition at 0 %, run the workflow by hand (or wait for its
daily run) and check the flag shows the version conditions, then raise the percentage.
Between the two steps no old version gets the flag. Removing `min_version` from `flags.json` leaves
the conditions in PostHog: remove them there by hand. A group-based flag
(`aggregation_group_type_index`) with a `min_version` fails the run and stays as it is.

**Which version to write.** `deno run --allow-read=. scripts/posthog/latest-store.ts` prints the
newest public App Store and Google Play release from `releases/releases.json` as a `min_version`
value, or the version in `app/pubspec.yaml` while there is none. Every store build has been
`0.1.0` so far, so a build number (`+1420`, the TestFlight or Play build that carries the feature)
is what tells builds apart today.

**Running it.** The workflow also runs once daily, so a condition added in PostHog gets its
version without a push. Actions › PostHog flag sync › Run workflow runs it by hand; tick
`dry_run` to see the plan without a change. Locally, with a personal API key (scopes
`feature_flag:read` and `feature_flag:write` on project 319492) in `POSTHOG_PERSONAL_API_KEY`:

```sh
deno run --allow-read=. --allow-env --allow-net=eu.posthog.com \
  scripts/posthog/sync-flags.ts --dry-run
```

`POSTHOG_API_HOST` and `POSTHOG_PROJECT_ID` override `https://eu.posthog.com` and `319492`.
The workflow reads the key from the secret `POSTHOG_PERSONAL_API_KEY` of the `ops` environment.
Without it the run says so in a notice and passes. A plan error (a bad flag) fails a push or a
run by hand red after the other flags are synced; a scheduled run only warns, so a bad condition
in PostHog does not fail the daily run. An HTTP error stops the run at once, and a rerun picks
up where it stopped. Right before it changes a flag the sync reads that flag again and plans it
anew, so an edit made in PostHog since the run started is not overwritten.

## Configuration

| Name | Where | What |
| --- | --- | --- |
| `POSTHOG_PROJECT_API_KEY` | app define (Vercel env, GitHub `internal` secret), function secret | the `phc_` key; empty = off |
| `POSTHOG_HOST` | app define (Vercel env, release variable), function secret | `https://eu.i.posthog.com` |
| `ANALYTICS_INTERNAL_HOUSEHOLDS` | app define (Vercel env, release variable) | Peter's household id(s), comma-separated |
| `ANALYTICS_INTERNAL_EMAIL_DOMAINS` | app define (optional) | more internal e-mail domains |
| `ANALYTICS_INTERNAL_BUILD` | app define (set by `scripts/vercel.sh` outside production) | every event internal |
| `ANALYTICS_HOUSEHOLD_GROUPS` | app define | `true` sends `$groups`; off until Peter buys group analytics |
| `ANALYTICS_INTERNAL` | function secret | `true` marks server events internal |
| `POSTHOG_PERSONAL_API_KEY`, `POSTHOG_PROJECT_ID` | Vercel env (production) | source-map upload; error-tracking write scope, Einkauf only |
| `POSTHOG_QUERY_API_KEY` | GitHub environment `ops` | release health checks, only `query:read` on EU project 319492 |

## The insights (AC4-AC10)

The HogQL lives in `analytics/queries/`; the Engineering Lead creates the insights from it in
project 319492 through the PostHog connector and runs `privacy_scan.sql` after the first real
events. The two job 43 paying queries are not created yet; the Lead adds them there too.
`analytics/metrics.ts` computes the same metrics in TypeScript, step by step like the
SQL, and `analytics/metrics_test.ts` checks them on `analytics/fixtures.ts`: Berlin week edges
(Sunday 23:30 UTC is Monday in Berlin), a purchase after day 35, a refund in the next month, a
restore, an install marked internal late, a test account and Peter's household; for job 43
(`payingEvents`) a household with two purchases, a refunded one, a tester household, a purchase
on day 40, one at 23:30 UTC on a Sunday and a buyer without consent; for job 49
(`premiumEvents`) Yearly only, Lifetime only, both in one household, a refunded Lifetime next to a
kept Yearly, a refunded only purchase, a Sandbox Yearly, a purchase without `premium_source` and
the yearly `product_id` without it, a year on inside and past the 379 days. It also checks
that every gate query carries the internal filter. The functions gate runs it.

Definitions:

- **Weeks** are Monday to Sunday in Europe/Berlin (`toStartOfWeek(…, 1)` on Berlin time);
  months are Berlin calendar months.
- **Install week** is the Berlin week of an install's `first_open` (its first consented sign-in).
- **Day 35** is 35 × 24 h after `first_open`. A purchase refunded since (same `transaction_ref`)
  does not count.
- **Household retention:** a household starts with its first event (`household_created`,
  `invite_accepted`, an add or a tick); its cohort is that Berlin week. It is active in period k
  when it added or ticked between start + k·7 days (weeks) or start + k·30 days (months) and the
  next period. Fixed-length months give every cohort the same windows. Weeks 0-12, months 0-11:
  the free plan keeps a year of data (Peter's override, 2026-10-25); month 12 and beyond need the
  paid retention Peter plans to buy before year end.
- **Paying household** (jobs 43 and 49): a household with a `purchase_completed` of any
  Premium product (`com.snacklist.app.yearly`, `com.snacklist.app.monthly`, `com.snacklist.app.lifetime`, and Hummlist's `com.hummlist.app.yearly`, `com.hummlist.app.lifetime`; one entitlement) the
  store has not refunded since (same `transaction_ref`; a refund at any time takes it back, also
  for the weeks before it). A refund takes back only its own purchase: the household's other
  purchases still count. Several purchases attributed to the same household count once. `paying_households_d35.sql` counts a household when its first
  such purchase came within 35 × 24 h of the household's start (as in household retention).
  `paying_share_wah.sql` counts a household as paying in a week when one such purchase covers
  it:
  - **Lifetime** (`premium_source` `lifetime`, or an old purchase without a subscription
    `product_id` or `premium_source`) covers every week from the Berlin week of the
    purchase.
  - **Yearly** (`premium_source` `yearly`, or the yearly `product_id`) covers the Berlin weeks
    from the purchase's week through the week that contains the purchase + 379 days (365 days
    and 14 days' grace for a late renewal).
  - **Monthly** (`premium_source` `monthly` or `product_id` `com.snacklist.app.monthly`)
    covers the purchase week through the week containing the purchase plus one calendar
    month. The monthly id takes precedence over the database's `yearly` compatibility value.
- **Subscription windows are estimates.** The weekly query uses `purchase_completed`.
  Lifecycle events such as `purchase_renewed` and `purchase_expired` have no
  `transaction_ref` to match to a purchase and its refunds. The estimate can miss renewed
  periods and overcount early endings. Use aggregate RevenueCat counts for plan comparisons.
- **Kill gate** (Peter, 2026-10-31, model A): in the Berlin week that contains day 35 after
  launch, `paying_share_wah`'s `share_percent` is at least 2. `paying_households_d35` is the
  cohort view of the same question.
- **Net revenue:** completed minus refunded `net_amount`, in the month each happened; restores
  add nothing. Gross (`price`) the same way.

## Purchases (AC8)

Snacklist Lifetime is sold since job 25 (sandbox until Peter's store setup, docs/PURCHASES.md);
since job 43 RevenueCat verifies it and calls our `purchases` function. Since job 49 Snacklist
Premium Yearly shares its entitlement. The webhook also handles Monthly. On purchase
events `premium_source` names the actual plan, including `monthly` even though Supabase
stores `yearly` for both subscription periods. Revenue reaches PostHog only from
that function, after RevenueCat confirmed the purchase:

- **Who.** The app sends no install id or price. The function sends an event only for a buyer
  whose newest analytics answer in the app is yes (`analytics_consents`, job 31), under that
  install id, with the household the purchase unlocks. No answer or a no: no event.
  The server counts only a yes under the current text version (2027-01-01).
- **Lifecycle.** `trial_started`, `initial_purchase`, `purchase_renewed`,
  `purchase_cancelled` and `purchase_expired` go out from the same webhook, for that
  same current yes. `distinct_id` is `auth.users.id`. Each carries `product`
  (`yearly`, `monthly` or `lifetime`), `store` (`apple` or `google`) and `price` when known.
  RevenueCat's own PostHog integration is not used: it would send purchases without
  this consent.
- **Which.** `purchase_completed` once per store transaction, when both RevenueCat's webhook
  record and the buyer's claim from the app are in (whichever arrives second; without a claim the
  buyer is unknown and nothing is sent); `purchase_refunded` once, when RevenueCat reports the
  refund (`CANCELLATION`) of a purchase with a known buyer. `purchase_restored` is no longer sent
  (a RevenueCat restore produces no event for us); it stays in the catalog. Properties as
  in the table above (`sendPurchaseEvent` in `_shared/purchases.ts`, allow-listed in
  `telemetry.ts`); `transaction_ref` is a hash, never the store's id.
- **Sandbox is never revenue.** A Sandbox transaction (TestFlight, Apple sandbox testers, App
  Review, Play license testers) is sent with `is_internal: true`. The internal filter then drops
  that whole household from every gate insight (`analytics/fixtures.ts` H8).
- **Amounts.** RevenueCat's event carries the price in the purchase currency, the currency and the
  country code; no tax, so `net_amount` uses the country's VAT rate.
- **Net amount** (`netAmount`): the store-reported tax (Google's Orders API) or else the country's
  VAT rate (DE 19 %, AT 20 %, CH/LI 8.1 %), then the store fee (15 %, both stores' small-business
  rate; 30 % above $1M). Unknown country and no tax: no `net_amount`. It is an estimate; the real
  proceeds are in App Store Connect's and Play Console's monthly financial reports, to reconcile
  monthly.
- **Paying households undercount** (job 43). A buyer who declined analytics, or whose claim never
  reached us (app killed right after the purchase), sends no `purchase_completed`, so their
  household never counts as paying, even when another member said yes. Both paying queries are a
  lower bound (`analytics/fixtures.ts` H15).
- **Tester households** (job 43; since 20261101150000 a RevenueCat promotional grant for the
  household, docs/PURCHASES.md "Testers"). A purchase in a household with a promotional grant
  (testers, App and Play Review) is sent with `is_internal: true` too (`household_internal`). The
  app sends every event of a household whose rows include a promotional grant with
  `is_internal: true`, so the internal filter drops the household from both the numerator
  and the denominator of the paying queries (`analytics/fixtures.ts` H12).
- `recordPurchase` and `FakePurchaseVerifier` remain job 19's harness for the same mapping.

## Verifying

- `flutter test app/test/analytics` (events, consent gate, the SDK set up only after the yes and
  closed at a no, the setup arguments, payload, internal rules, scrubber and error reports
  through the SDK, the uncaught-error hooks, flags, list and session events, consent flow, More
  switch). The tests run the real `Posthog()` facade and its `beforeSend` against a recorded
  method channel (`NativePostHog` in `fakes.dart`): what they see is what iOS and Android would
  receive. `deno test` in `supabase/functions` (`telemetry_test.ts`, `purchases_test.ts`, voice
  reporting) and in `analytics/`.
- `e2e/tests/analytics.spec.ts` drives the web build against the local stack with a fake
  collector on the PostHog host that speaks posthog-js' wire format (`/e/`, `/flags/`; remote
  config refused as the CSP refuses it): sign-in → consent → onboarding or list (with
  screenshots), before consent, after declining and after switching off only the no-consent
  flag request (`expectOnlyNoConsentFlags` in `e2e/tests/helpers.ts`) and posthog-js not even
  fetched, one event per action, only allow-listed keys, no
  PostHog cookie or storage, no list text or invite code in any request. Every other spec
  answers the consent through `signUp` or `answerConsent` (declined).
- Native: fg's Linux app with `FG_POSTHOG_HOST` against `cli/posthog_collector.ts`
  (`.cursor/skills/verify-family-groceries/features/analytics.md`); job 44's run is in
  `docs/screenshots/44/native-linux-collector.txt`.
- Manual proofs against project 319492 (never from CI): `e2e/analytics-proof.mjs` (AC11, a local
  release web build raising the internal test error) and `analytics/proofs/edge_exception.ts`
  (AC12). Steps in `.cursor/skills/verify-family-groceries/features/analytics.md`; evidence in
  `docs/screenshots/19/`.
