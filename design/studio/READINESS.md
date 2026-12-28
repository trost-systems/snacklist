# Market release readiness

**Public rollout · 28 December 2026.** #957 retired the inactive shopping screens. #959 made independent lists permanent. From #958, Market, Quick Add and the invitation page ship together without the pilot flags. The guided first trip remains separate. Use the [website checklist](web/ROLLOUT.md) before approving #933. The earlier audits and TestFlight instructions below describe the pilot builds.

## Pilot record

Flutter app review, updated 26 December 2026. [SYSTEM.md](SYSTEM.md) records the design decisions. This inventory follows the [router](../../app/lib/shell/router.dart), the widgets it builds and their callers. The integrated list-only review started at `5d21b541`. The large-text switcher and motion corrections followed that build. The 26 December follow-up tested the `app/` tree `561694f23cda` on top of `82fbe761` (#885).

**Release scope.** Launch after the move to independent lists. Cover the live list, sharing and joining, Stores, account, Premium, connected apps and support. Exclude household-only routes, disabled features and the separate guided first trip and offer. Keep the pilot limited until the checks below pass. Some interaction changes also affect shoppers with Market off.

The store price experiments, `grocery-log` and `trip-mode` remain out of scope. Verify targeting and dependencies before rollout.

**Required text range.** Support through 200% inclusive. Try compact and wider layouts, a keyboard, long words and both languages. A control may reflow or scroll. Check that the selected value, typed line, primary action and way out still work. Results above 200%, including 3.1× examples below, are additional stress checks. Keep system settings available.

## PostHog flag audit · 26 December 2026

[Project 319492](https://eu.posthog.com/project/319492/feature-flags) listed 33 flags after the merge of #885. Of the 29 active flags, 15 had targeting conditions. An active flag does not imply access for every shopper. This review followed the enabled paths in Flutter and used local fixtures for the Market preview. No rollout settings changed.

| Area | Active flags | Review |
| --- | --- | --- |
| Lists and voice | `independent-lists`, `list-declutter`, `default-list-voice-target` | Open **Lists**, use the menu beside a list and choose **Set as default list**. That list becomes the destination for unnamed voice requests and shopping reminders. The open list stays put. The older voice flag adds no extra picker for independent lists. |
| Sharing and joining | `join-household-jh2`, `joiner-direct-list` | The direct join and approval routes already use Market. Migrated the accepted invite, group-link decisions, join history and withdrawal confirmation. Revoking a link leaves existing members on the list. |
| Identity | `display-name` | Name entry, account editing and member names already use Market. |
| Quick Add | `add-feedback-list`, `add-sheet-compact`, `add-ae2-list-peeks`, `add-match-rows` | The picker, list peeks, matching rows and compact details already use Market. All four flags are required for the preview. |
| Search | `on-device-catalog`, `input-stable-rows` | The Market picker uses the catalog and stable ranking. Neither flag adds another screen. |
| Shopping and Stores | `open-store-app`, `hide-categories`, `learned-order`, `recently-used-open` | The store shortcut, category controls, learned order setting and recently used rows already have Market layouts. |
| Support | `feedback-fb2`, `feedback-fb4`, `report-content-entry` | The feedback entry points, attachment review, inbox and report picker already use Market. |
| Add alerts | `push-household-add` | Migrated the error and retry controls for loading name privacy. Retry is unavailable during the request. |
| Reminders | `push-shopping-day`, `push-shopping-reminders` | Day chips already use Market when scheduled reminders are unavailable. Migrated the time dial, AM/PM controls and typed entry. A change is saved only after Save. |
| Integrations and access | `public-api`, `api-snacklist-app`, `unified-keys` | Migrated selectable addresses, copy controls, key details and empty states, plus Siri help and phrases. An existing key can still be revoked if the API offer is off. Kept the server check for unified limits. |
| Ratings | `rating-triggers-v2` | The flag controls when the native review prompt is requested. The platform draws the prompt. |
| Appearance | `redesign-rd1` | This selects the existing fallback appearance. The Market preview takes precedence when eligible. |

The four inactive flags were `prices-and-trip-total`, `total-priced-only`, `trip-mode` and `grocery-log`. The remaining two flags, `market-quick-add` and `market-first-trip`, have separate audiences as described below.

## TestFlight review

Use the signed build from [Release](../../.github/workflows/release.yml) after green CI on the protected main branch. Match the TestFlight version and build number to the workflow run containing the Market changes. The launcher and splash change for every install of this build. Use the list colour setting to confirm that the in-app preview is active.

Check the [PostHog sync](../../.github/workflows/posthog-flag-sync.yml) for the same change. The four Quick Add dependencies were active at 100% on 26 December. The sync after #885 created [market-quick-add](https://eu.posthog.com/project/319492/feature-flags/435824) for `is_internal = true`. [The guided first trip](https://eu.posthog.com/project/319492/feature-flags/435825) requires the separate `market-first-trip` tester group. Keep pilot testers outside that group. Confirm the actual definitions after sync, especially if the job skipped or a flag already existed.

TestFlight counts as internal with current analytics consent. **More → Usage data** shows the choice. Without consent the shared experience is expected. Keep that path available and do not widen the rollout to troubleshoot a missing preview. See [flag targeting](../../docs/ANALYTICS.md#flags-from-main-and-minimum-versions).

- [ ] **Launch and Lists.** Open a converted account. Check the apple icon, splash, Lists and the current list. Check there is no household picker. Choose a colour, relaunch and confirm it persists on this device.
- [ ] **Shop and sync.** Add a new item, edit a match and tick and undo it. Try a real keyboard and dictation. Go offline, make a change, reconnect and check that another shopper sees it once.
- [ ] **Default list and sharing.** Use two test lists. Set the default from the menu beside a list, switch the visible list and check the voice destination. Join a test invitation and confirm which list is shared.
- [ ] **More.** Set a reminder, inspect name privacy, open Siri setup and review connected apps and keys. If expanded consent is available, check that creation is off and review precedes Allow. The single-list flow remains valid when the backend switch is off.
- [ ] **Home Screen.** Place both widget sizes and switch list colour. Confirm count, Add on medium, a change on the list, sign-out and older-widget fallback.
- [ ] **Accessibility and billing.** Repeat at 200% text in dark mode with VoiceOver. Use a sandbox account for Premium purchase and restore. Record the build, iOS version, language and steps for any failure.

## What changes for whom

- **Default paths.** On an [active row](../../app/lib/list/list_view/item_row.dart) the name and details edit the item, F2 edits from the keyboard, the checkbox checks it off. Recently used returns an item to the list. This interaction reaches both visual styles. Also review [who can see the shopper’s name](../../app/lib/session/your_name_screen.dart), [clipboard feedback](../../app/lib/core/copy_feedback.dart) and shared [price layout](https://github.com/trost-systems/snacklist/blob/82fbe761eb9bcc8b3fc268ff827faf6a78fcbc70/app/lib/list/list_view/price_views.dart) with Market off. In both themes, the titles scroll with the choices when picking a voice destination or withdrawing a join request.
- **Market pilot.** [marketEnabled](https://github.com/trost-systems/snacklist/blob/82fbe761eb9bcc8b3fc268ff827faf6a78fcbc70/app/lib/analytics/flags.dart) requires all five flags together. They are `market-quick-add`, `add-feedback-list`, `add-sheet-compact`, `add-ae2-list-peeks` and `add-match-rows`. Partial combinations can still change Add. [Palette choice](../../app/lib/core/market_preference.dart) is local to the device and defaults to Pickle. [The ordinary theme](../../app/lib/core/theme.dart) has its own `redesign-rd1` rollout.
- **List model.** The 26 December check found the PostHog flag `independent-lists` at 100% and the Supabase switch `independent_lists` on. The [signed-in session](../../app/lib/session/session_cubit.dart) uses `my_shopping_lists()` when the flag is active. The server requires the switch and a list ID for every membership. Use independent list fixtures for Market review. A fixture with missing list IDs exercises [compatibility or rollback](../../docs/INDEPENDENT_LISTS.md), even with `list-declutter` enabled.
- **Scope.** [MarketScope](../../app/lib/design/market.dart) travels with captured themes into root dialogs and sheets. [MarketSetupPage](../../app/lib/design/market_setup.dart) supplies a header, inputs and text and outline button themes. Explicitly styled controls can still look different. The [tab shell and wide rail](../../app/lib/shell/shell.dart) and separately pushed pages need their own review.

**Pilot** means the path uses Market when the required flags and membership are present. **Study** identifies a design example without an app data source. `/list`, `/add` and `/stores/:id` carry intents into the list. `/settings`, `/more/join` and `/more/legal` redirect.

## Shopping and sharing

| Entry | Candidate behavior | What to check next |
| --- | --- | --- |
| [List](../../app/lib/list/list_screen.dart) `/` and [first items](../../app/lib/list/list_view/explainer.dart) | **Pilot**. A fresh list starts with Sprig and four suggestions. | Compare first use, one item, all bought and an empty returning list. Keep the primary action reachable with a thumb. |
| [Quick Add](../../app/lib/list/add_sheet/market_picker.dart) and [post-add editing](../../app/lib/list/add_sheet/compact_details.dart) | **Pilot**. The [picker state](../../app/lib/list/add_sheet/add_sheet_cubit.dart) also depends on `input-stable-rows` and `on-device-catalog`. | Delay a match, type another letter, choose with Enter, then undo. Check an existing item, a previously bought item and a new one. |
| [Item editor](../../app/lib/list/edit_item_sheet.dart), [recovery](../../app/lib/list/list_view/shopping_list_view.dart) and [sync](../../app/lib/list/sync_indicator.dart) | **Pilot**. Claims, quantity, store, Undo and Recently used share the shop. | Buy on one phone while the other edits offline. Verify pending, refusal, retry, the restored row and a single announcement. |
| [Product art](../../app/lib/design/market_product.dart) and [photo viewer](../../app/lib/design/product_photo.dart) | **Pilot** for illustrations. **Study** for photos. App routes never supply the `ItemPhotos` map. | Keep unknown names readable. Use [independent samples](products/MEASUREMENT.md) to measure coverage. Exclude upload and storage from product promises. |
| [Stores](../../app/lib/list/stores_screen.dart) `/edit` and [store details](../../app/lib/list/store_details_screen.dart) `/edit/:store` | **Pilot**. These Market pages also need `hide-categories`. `open-store-app` controls the retailer handoff. | Try a deleted store, `/edit/none`, a changed shared name and a missing retailer app. Review the [store completion card](../../app/lib/list/list_view/store_done_card.dart) and retry a failed app shortcut in place. |
| [List switcher](../../app/lib/household/switcher_sheet.dart) | **Pilot**. Switch between lists, manage one list or change the default for voice capture. | [List-only tests](../../app/test/household/market_sharing_test.dart) cover one default even with the legacy voice flag on. Check the default moves between rows while the open list stays the same. |
| [Sharing](../../app/lib/household/switcher_household.dart), [contacts](../../app/lib/household/list_contacts.dart) and [invites](../../app/lib/household/invite_share.dart) | **Pilot**. [Member actions](../../app/lib/household/member_tiles.dart), [rename and leave](../../app/lib/household/household_actions.dart) use the selected palette. A failed membership request can be retried in place. | Exercise an expired invitation, denied copy, revoked membership and a failed permission save with [sharing tests](../../app/test/household/market_sharing_test.dart) and a second shopper. |

## First run, access and checkout

| Entry | Candidate behavior | What to check next |
| --- | --- | --- |
| [Start](../../app/lib/onboarding/start_screen.dart) `/start` and [guided steps](../../app/lib/onboarding/steps.dart) | **Pilot**. The [step names](../../app/lib/onboarding/draft.dart) form the URLs below `/start`. | Interrupt setup before sign-in. Return by invite and confirm which list receives the draft. |
| [Sign in](../../app/lib/session/login_screen.dart) `/login` and [name](../../app/lib/session/your_name_screen.dart) `/your-name` | **Pilot**. Provider buttons keep their identities. `display-name` and account state control the name prompt. | Check provider cancellation, expired email link, keyboard, validation and a failed name save for each audience. |
| [Analytics question](../../app/lib/analytics/consent_screen.dart) `/analytics-consent`, `/start/usage` and `/more/usage-data` | **Pilot**. The first question and the returning sheet use the same choice with equal action styling. | Decline or dismiss the returning sheet. Both must leave data collection off. Then allow it and switch it off again. |
| [Welcome and joining](../../app/lib/household/onboarding_page.dart) `/welcome`, `/welcome/waiting`, `/join` and `/join/:code` | **Pilot**. Joining by code, [waiting](../../app/lib/household/join_request_waiting.dart) and invitations use Market. | Check an expired code, a pending request, approval on another device and a link opened before login. Verify the destination after Back. |
| [Premium](../../app/lib/purchases/premium_screen.dart) `/more/lifetime` | **Pilot**. The conventional page and its billing and refund dialogs use Market styling when eligible. The guided first trip and offer remain outside this launch scope. | Check store unavailability, pending purchase, restore, cancel, expiry and return to the right account on both platforms. |
| [OAuth](../../app/lib/oauth/consent_screen.dart) `/oauth/consent` | **Pilot**. The older-client, loading, failure and completion screens receive Market styling. [List access review](../../app/lib/oauth/list_permission_page.dart) retains its client and server eligibility checks. Private list creation starts unchecked and requires both `mcp_lists` and client eligibility. | Compare selected lists with all present and future lists. Opt into creation, change the selection, review, double tap, deny and retry. |

## More, help and settings

| Entry | Candidate behavior | What to check next |
| --- | --- | --- |
| [More](../../app/lib/more/more_screen.dart) `/more` | **Pilot**. The menu and themed destinations include conventional Premium. Wide screens start on Access. | Tab through the rail, menu, detail and back. Verify the focus ring and scroll position when the window narrows. |
| [Settings](../../app/lib/settings/settings_screen.dart) `/more/settings` and `/more/settings/language` | **Pilot**. Appearance, [palette](../../app/lib/settings/market_picker.dart) and language choices share selection controls. | Change the palette twice during a delayed write. Reject one, reopen and compare the saved value, visible tile and spoken state. |
| [Access](../../app/lib/settings/access_screen.dart) `/more/access` | **Pilot** for independent lists. Connected apps, key creation and confirmation dialogs use Market styling. | Exercise `public-api` off with existing keys and `unified-keys` with the server switch on and off. Check create, scope, copy denial, dismissal and revoke. |
| [Account](../../app/lib/settings/account_screen.dart) `/more/account` and [deletion](../../app/lib/settings/delete_account_dialog.dart) | **Pilot**. Name, email, export and [MarketDecision](../../app/lib/design/market_confirm.dart) are reachable. Deletion requires the confirmation word and, when applicable, separate Premium acknowledgement. | Check the account owner, locked state, retry after failure, subscription management and cancellation. The error and confirmation must remain reachable above the keyboard. |
| [Notifications](../../app/lib/more/notifications_page.dart) `/more/notifications` | **Pilot** when the services exist. [Name privacy](../../app/lib/push/household_add_settings.dart) is independent of `push-household-add`. [Reminders](../../app/lib/settings/shopping_reminders.dart) with `push-shopping-reminders` supersede `push-shopping-day` when available. | Fail the first read. Use the Market retry before the timer fires, then reject a change. The original reminder section retries silently. Check [switches and weekday names](../../app/lib/design/preferences.dart) with a screen reader and OS permission denied. |
| [Tips](../../app/lib/tips/hint_views.dart) `/more/tips`, [feedback](../../app/lib/feedback/feedback_hub.dart) `/more/feedback` and `/more/feedback/:id` | **Pilot**. Tips, the feedback composer, inbox and detail adapt to Market. `feedback-fb4` enables the inbox and detail. | Check annotation, attachments, privacy choices and send failure in the composer and the separate [report](../../app/lib/report/report_page.dart) entry under `report-content-entry`. See [support and privacy](everyday/README.md#support-and-privacy). |
| [Guides](../../app/lib/guides/guide_page.dart), [launch](../../app/lib/shell/app.dart) and [required update](../../app/lib/shell/update_gate.dart) | **Pilot**. Guides and the required update screen adapt to Market. `/de/anleitungen`, `/en/guides` and their articles remain separate destinations. | Test a cold link, unavailable content, required update and recovery to the intended list. |

Test the menu, feedback inbox and detail, guides and required update screen while loading and after an error. Retry from a keyboard and confirm that focus and entered content survive.

## Evidence and remaining release checks

### 26 December · TestFlight preparation

- On the isolated local stack, the browser suite passed 305 tests plus four separate integration-lock cases. The six optional screenshot jobs were skipped. The two-client add and check-off smoke test passed, including cleanup on interruption.
- [Quick Add in mobile WebKit](../../e2e/tests/iphone.spec.ts) holds back screen updates while timers run. Before the fix a quantity step could leave the next item in the browser's input, missing from Suggestions. The focus change now reaches the browser before the editor reconnects. Repeat with a real iPhone keyboard, including a fast second tap and closing the sheet.
- The [invitation checks](../../e2e/tests/join-page.spec.ts) cover both browser designs. The Market cases exercise the production content policy, keyboard navigation, link fallback, 200% text and reduced motion.
- [The production web gate](../../scripts/gates/web-prod.sh) runs the same local archive checks as Release. During TestFlight the invitation build must keep `marketPreview = false`. Older archives have only the public URL and publishable key.
- Widget payloads, theme changes and screen layout were checked in Flutter, SwiftUI renders and an Android emulator with a launcher host. The iOS simulator and Android emulator passed the update, retry and sign-in paths. The Home Screen checks above still need a signed candidate on real devices.
- Flutter and Widgetbook passed analysis. On Linux, 6,251 Flutter tests passed, including the reference image checks. The runner skipped 137 tests. All 716 Widgetbook tests passed.

### Earlier verification

The 21 December library tree passed 6,206 Linux tests with 137 skipped. Flutter and Widgetbook passed analysis. All 716 Widgetbook tests and four iPhone WebKit tests passed. Repeat the checks if the release candidate changes.

**Native review.** Scratch builds paired [the 39 launcher and startup files](platform/STAGE.md) with the app library tree `ed6d41549d1f`. The iOS simulator passed 63 native tests. Android passed six JVM tests. Both passed the required-update, retry, welcome and sign-in checks. We repeated the journey with the Market flag and the locally enabled features from the 21 December snapshot. iOS used dark mode and Android used light mode. The simulator tests stop at the sign-in form. They do not prove a real purchase, a signed store build or a shop between physical phones.

The [two-shopper test](../../e2e/tests/independent-lists.spec.ts) used two 358 px touch contexts against an isolated local stack. The owner retried a failed member request and shared one list. The guest could edit, check off and undo. Both shoppers added different items while the guest was offline. Each saw both items after reconnection, before a reload. The guest could neither see the private item in the app nor retrieve it from the database. We repeated the flow with 27 locally enabled flags from the 21 December snapshot plus Market, including the display name prompt and the invitation sign-in sheet. On the final build we also repeated the trip with Market off, with only `add-match-rows` missing, and with all five Market flags off. Those runs used the regular sharing controls. The failed member request and inline retry apply to the full Market run. Repeat on two physical phones with real connectivity loss.

The [list switcher](../../app/test/list/market_shell_header_test.dart) gives the default voice list a full-width label at large text sizes. At 320 px with 200% text the German label fits, and the separate management action retains a 48 px target. The last switcher pass covered 302 focused tests and a repeat of the two-shopper flow.

The list-only [member retry](../../app/test/household/market_members_retry_test.dart), [list decisions](../../app/test/household/market_list_actions_test.dart), [store header](../../app/test/list/market_shell_header_test.dart) and [billing](../../app/test/purchases/market_premium_test.dart) tests cover compact layouts and 200% text. Billing uses fixtures.

1. **Keep the default paths covered.** [Row tests](../../app/test/list/item_row_test.dart), [Market feedback](../../app/test/list/market_feedback_test.dart) and [editor tests](../../app/test/list/market_editor_test.dart) cover different layers. Repeat the shop with all five flags, one missing flag and no flags. Use an independent membership and verify the removal of household-only paths before launch.
2. **Open real dialogs from their callers.** Captured themes exposed two regressions. The standalone picker lost invite and voice actions. Labels also broke intrinsic measurement in list-name and access-key dialogs. [Switcher tests](https://github.com/trost-systems/snacklist/blob/82fbe761eb9bcc8b3fc268ff827faf6a78fcbc70/app/test/household/switcher_test.dart) cover both themes at 320 × 568 with 3.1× text, including scrolling the titles of voice and withdrawal dialogs. [Label tests](../../app/test/design/market_dialog_test.dart) use 390 px because a 358 px dialog fills its minimum width and can hide the measurement failure.
3. **Prove failure and recovery.** [Personal settings tests](../../app/test/more/market_personal_test.dart), [return visits](../../app/test/more/market_return_test.dart) and [account tests](../../app/test/settings/account_test.dart) cover real controls. Verify optimistic choices revert on refusal. Confirm clipboard success only after writing, suppress stale notices and test denial in a browser. Account, installation ID, invite, assistant and key copies share the notice helper. The report reference gives inline feedback.
4. **Check focus and motion separately.** [Focus tests](../../app/test/design/market_focus_test.dart) compare selected tiles across palettes and modes. Inspect disabled, busy, pressed, hovered and keyboard states on compact forms too. [Page titles](../../app/lib/design/market.dart) use the platform text scaler through 200% and can switch type roles when space is tight. [Header tests](../../app/test/design/market_header_test.dart) cover a long store name and the space above a keyboard. [Shared timing](../../app/lib/design/motion.dart) respects either reduced motion or disabled animations. [Motion tests](../../app/test/design/motion_preferences_test.dart) cover both separately, together and off. [Retry tests](../../app/test/list/sync_indicator_test.dart) change the preference mid-request. A card can fade between states while the arrows stay still. Verify each preference on the actual devices too.
5. **Keep design sources in sync.** [Release tokens](../tokens/snacklist.tokens.json) and product art have [lint checks](../../scripts/gates/lint.sh). The same gate runs `node design/studio/type/build.mjs --check`. The [Market type builder](type/build.mjs) checks the Flutter roles and the [kit foundations](../brand/market/README.md) against the shared [palette](colour/palette.mjs) and [type scale](type/scale.mjs) without writing anything. The [kit check](../brand/market/check.py) pins the assets and verifies contrast. [The inventory](audit.py) identifies places to inspect. A literal alone says little about a control's behavior.

[Widgetbook](../../app/widgetbook/README.md) provides three examples in German and English, six stories in total. Try the locked, enabled and failed decision, privacy switches, retry, weekday selection, claims, price changes, Undo and reset. The [interaction tests](../../app/widgetbook/test/market_controls_test.dart) exercise real widgets with in-memory examples. Device permission, persistence, synchronization and billing still require the app.

**Before widening the pilot**, repeat the critical paths in German and English, light and dark, on small and wide layouts. Include real keyboards, dictation, VoiceOver and TalkBack. Record what a second shopper actually sees after reconnecting. Use the Linux reference run for [switcher screenshots](https://github.com/trost-systems/snacklist/blob/82fbe761eb9bcc8b3fc268ff827faf6a78fcbc70/app/test/household/switcher_sheet_test.dart). On macOS, ten screenshot tests differed from the stored goldens. All 28 affected renders were byte-identical between a clean checkout and the reviewed changes.

## Gaps closed on #885 (23 December 2026)

Code gaps filled while keeping Market behind its existing flags (no design-flag removal, Market not turned on for everyone):

- **Launcher and splash.** `design/app-icon/build.mjs` writes the Market Sprig apple into the real iOS, Android and web launcher and splash slots from `design/app-icon/market/`. Site, MCP, Alexa, store listing icons and the in-app brand mark stay on Soft tile. The launcher is not behind a UI flag.
- **Store screenshots.** `scripts/store-screenshots.sh --market` produces German and English phone covers for Play and the App Store (on-hold while `market-quick-add` is off). Tablets, the feature graphic and the Play icon are unchanged.
- **Emails.** Auth and product mails use Market Pickle colours and `snacklist-apple-96.png`. Hosted auth templates change only after `auth_mail.ts` runs with the new logo live. The follow-up uses a real Market list capture for the catalogue example.
- **Product art.** Catalog DE/EN and the checked-in samples still match. The 99.9% across-stores target is not demonstrated on an independent release basket.

## Checks for the store candidate

- **Assistants.** Check [Integrations & Access](../../app/lib/settings/market_access.dart) with active Premium and the separate first trip off. The copyable setup prompt carries only public instructions and the MCP address. Opening the directory listing leaves installation and authorization with the shopper. Check the exact lists and rights on the review screen before allowing. Creation on selected lists is opt-in. Confirm revocation from the same settings screen.
- **Home Screen.** The [widget payload](../../docs/HOME_WIDGETS.md) carries the current Market palette in both appearances. Confirm saved widget data from an earlier build still opens the right list. Test a compact widget at 200% in both languages.
- **Invitations.** Check accepted, declined, revoked and pending requests, including a removed list. Run the signed-out web page in both languages at 200% with the real store links. The [join configuration](../../scripts/join-config.sh) supplies the Supabase URL and publishable key. The page uses Market by default.
- **Shopping.** Search chains quickly, then clear the field or choose a result while an earlier request is outstanding. Check that only the latest query controls results and suggestions. Test reduced motion on first use.

## Before public availability

1. Confirm TestFlight results on a signed candidate first. Keep the app release and the website on their own approval paths. Check the public build with a regular account, including shoppers who decline analytics.
2. Verify the [signed-out join page](../../app/web/join/index.html) in both languages on the deployed web app. Release the Market website and MCP browser help together under #933 once shoppers can open Market. Its films and stills must match the released app. The [capture fixture](../../app/test/list/market_site_screenshot_test.dart) produces both sizes, locales and appearances for the list still.
3. Review the store listing icons, tablet art and Alexa package separately.
4. Measure the 99.9% illustration goal against an independent, frozen basket per market and store type. Keep mandatory per-film artwork checks regardless of catalogue coverage.

### Physical-device and store checks

1. Two physical phones with real connectivity loss and a shared shop.
2. A real purchase and restore on signed iOS and Android store builds (RevenueCat).
3. VoiceOver and TalkBack on the Market path through 200% text.
4. Cold launch icon and splash on light/dark wallpapers, iOS tinted/clear, Android round/squircle/themed icons.
5. Dictation and real keyboards on device.
