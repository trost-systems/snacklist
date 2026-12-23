# Snacklist · design system field notes

Working draft, 21 December 2026. The original audit used repository revision `9c6d29b9`. All material in this folder is exploratory. Production assets keep their existing sources. Start with the [combined review](review/README.md). See REVIEW.md for the initial directions and user scenarios.

The list-only launch scope covers the live independent-list app, joining, invitations, waiting, list management, conventional Premium and Access with OAuth. Household removal is assumed complete by launch. Old household screens, history, trip, prices, other off features and the guided first trip and offer remain outside this scope. The integrated candidate is `5d21b541`. [Readiness](READINESS.md) records the flag snapshot and remaining checks.

**Button depth, selected 19 December 2026.** [Market controls A](controls/REVIEW.md) gives the primary action the raised edge. Keep fields, suggestions, quantity controls and Cancel flat. A flow that commits on a suggestion tap can have no raised button at all.

**Quick Add, selected 19 December 2026.** [Item labels A](entry/REVIEW.md) are the working standard. Design for tapping first. Keep the illustration, parsed quantity, name and supporting information in the same positions across all options, including the typed one. The entire row is a target. Preserve Enter and arrow keys without dedicating a row to a keyboard command. Test [multiple variants](entry/MOBILE.md) before promoting the pattern to app defaults or filming product guidance.

**Quick Add height, selected 19 December 2026 and staged in Flutter behind `market-quick-add`.** [Full-height suggestions](entry/FOCUS.md) keep the illustrated header, close chevron and input fixed while typing and scrolling. Show exact matches first inside the sheet under **Already on your list**. Keep the saved row editable and offer **Add separately** below it. Adding an item reveals the list and compact controls.

**After adding, selected 20 December 2026.** Keep the [saved row](entry/FIELD.md) visible and unchecked. One tap in the field starts the next entry. A tap on an existing item’s name or details opens the editor. Its checkbox still checks off.

**Editor approved for the draft, 20 December 2026.** [The Flutter form](entry/EDITOR.md) uses the current item as its editable heading. Follow it with Quantity, Details and Brand so a quick note sits next to the amount. Give quantity a direct stepper, label every text field and keep store choices folded. The item changes on Done. Preserve Cancel and send only changed fields. Reuse the primary button, the labelled field and the action row across sheets. Let header and footer scroll when a large keyboard or text size needs the room.

**Shopping recovery approved for the draft, 20 December 2026.** [The Flutter walkthrough](entry/RECOVERY.md) pairs an immediate Undo with a persistent way back through Recently used. A pending change has a place to wait. A refused change gives the row back and names the item. On a small phone the connection message takes its own space, then collapses. Bring the list colour into navigation and the mobile web prompt. In the independent-list pilot give two same-named lists a separate line for the detail that distinguishes them.

**List switching and invitations approved for the draft, 20 December 2026.** [The two-shopper walkthrough](entry/SHARING.md) opens Lists from the list name. The row switches lists. Its three dots manage the list without opening it. Keep Invite beside Members. Show the audience before sending, confirm a named invitation and mark it pending until the person accepts. Use the existing title for a temporary incoming cue. Opening a list leaves the voice default and each person’s theme alone.

**First list for review, 20 December 2026.** In [the first minute](entry/FIRST.md) the problem and its first useful action belong together. Carry the oil from the illustration into a private draft. Put settings one tap away, offer an empty start and make it clear when sign-in saves the list. Reuse the four real actions for a fresh signed-in list. A finished shop gets Recently used and Undo.

**First trip approved for the draft, 20 December 2026.** On [a newly saved list](entry/TRIP.md), show the shopper’s item before asking anything else. Keep the optional prompt below it. A useful answer changes the next action. For dinner, show which ingredients are already on the list, which are at home and what will be added. Confirm additions explicitly. Keep the result free, explain what a compatible assistant could do next time and offer plans only when eligible. Keep **Continue free** on the result. The back arrow on the plan screen returns to the saved list. Show each price once on its card and include it in the accessible purchase label. Use `HlFadeSwitch` when replacing a step. Wait for the next action to appear before accepting another tap at the same spot.

**After checkout, A selected for the draft, 20 December 2026.** [Open setup](entry/assistant/README.md) after a matching confirmed purchase on the guided offer. Back goes to the saved groceries. Leave someone who already went back on their list. Show exactly which lists the assistant may use. Choosing every current row still leaves future lists out. Show **Create private lists** as a separate switch, off by default for named access. Explain that only lists this connection creates are added to that grant. Repeat the grant, the assistant and the data it receives before Allow. The compatible server determines availability.

**Returning to the app, for review on 21 December 2026.** [More and personal settings](entry/assistant/README.md#back-in-snacklist) answer two different questions. “Who can see my lists?” belongs in Integrations & Access. Put active connections and their reach before the option to connect. “What do I see?” belongs in Settings. Change appearance, list colour and language locally. Keep a single 48-point action per row unless a distinct second action such as Disconnect needs its own name, target and confirmation. A change of appearance swaps foreground and paper together, even mid-transition.

**Store order, chosen on 21 December 2026.** [Toothpaste before bread](entry/STORES.md) names the destination **Stores** when that is all it controls. Tap a number to pick a position, drag it for a direct move, tap the name for details. Keep deletion inside details and explain where the groceries go. Offer a skippable [retailer app shortcut](entry/STORES.md#when-a-shop-comes-from-somewhere-else) when creating a store with a supported match, including during setup. Skipping adds the store without a shortcut. Keep suggestions and later changes in [Stores](entry/STORES.md#when-a-shop-comes-from-somewhere-else). An optional match arriving late should never move an action under a finger. [MarketMenuSheet](../../app/lib/design/market_menu.dart) gives settings and store positions a common title and close action. [MarketFormSheet](../../app/lib/design/market_form.dart) now serves store names and first-list forms.

**Website direction, 21 December 2026.** [Last drop](web/landing/README.md) opens at home at the moment the oil runs out. Let visitors add it directly. Omit the demo disclaimer. Keep the sign and choices personal to each shopper. Keep the item, detail and purchase state consistent across both views. The [web starter](web/landing/WEB.md) uses the shared colour and type definitions with an accessible field, native pickers, actions and a separate checkbox. The existing public site and signup stay in place.

**Photos and drawings, chosen on 21 December 2026.** [The pink one](web/photo/README.md) puts a reference under Details. Tap a thumbnail to inspect it, the item name to edit and the box to check off. A reference takes the illustration slot. Preserve the text name. Open the image alone with a safe close control. Allow pinch, pan and a downward swipe at fit. Keep check-off on the list. The local sample does not store or upload photos.

**Product art, 21 December 2026.** [The product library](products/README.md) supplies the app, web studies, stills and video. Use the same ID for the same product. Keep the 32-point drawing beside a written name. Use the pencil for unfinished input and the bag for an unfamiliar item on the list. A product photo replaces the drawing in its slot. Never block a shopper because a name is missing.

**Later visits, 21 December 2026.** [Three decisions](everyday/README.md) pair the actual Flutter controls with short questions. Keep the saved list visible while previewing the price of an item. Explain what will change before the shopper commits. Saving a weight never checks the product off. A weekday picker names the shopping day and previews the next notification including its date. A display-name field tells the shopper who can see it before they save, including people with an invitation. The notification-name preference changes alerts only.

**Reusable controls.** Use the [same form header and field labels](../../app/lib/design/market_form.dart) across list and account sheets. Keep at least one way out visible when a keyboard or large text shortens the page. Put consequences next to [the decision](../../app/lib/design/market_confirm.dart). Keep cancellation available while the shopper reads. Use [preference rows and weekday choices](../../app/lib/design/preferences.dart) with a spoken state and a visible shape or mark. A selected tile keeps its own mark while the keyboard ring moves. A [copy confirmation](../../app/lib/core/copy_feedback.dart) follows the platform result, and a failure never repeats the copied text. Check the [interactive stories](../../app/widgetbook/README.md) and [route inventory](READINESS.md) before introducing a local variation.

**Using the assets.** Start a social post with [one household moment](social/README.md), a store listing with [one visible action per image](listing/README.md) and a launcher with [the two-leaf apple](platform/README.md). Keep [draft exports](handoff/README.md) separate from the published identity. Inspect the smallest crop, translate the action in context and check the exported result in each theme that will be shown.

**Before release.** [Measure coverage](products/MEASUREMENT.md) on independent names across store types. Matching a curated dictionary alone does not establish coverage. Check the pictures at row size in light and dark themes and count a wrong match as a miss. [Every item in a video](products/README.md#every-product-in-a-video-needs-its-own-illustration) needs a dedicated illustration, including suggestions, props and spoken items. Stop filming on a single missing picture.

**Working symbol and motion, 19 December 2026.** Carry [B, the two-leaf apple](identity/README.md), across themes. The shop sign, runner and supporting colours can change. Retire the smiling bag because the face felt too close to another shopping app. Use [2 · Orchard](identity/README.md#apple-motion) for the three strokes. Green, gold and ink land at the first point of the final check. Draw it once in place and let the fruit grow behind it. Use Sprig lettering. Sound for this close is deferred. Published work still uses the [existing brand masters](../brand/README.md).

## Selected direction · 20 December 2026

[Market 01](../brand/market/README.md) contains the reusable identity, controls and [tokens](../brand/market/foundations/market.tokens.json). The [studio review](review/README.md) opens on the four choices below. The options remain available for comparison. Local changes in that file reset on reload. These are design decisions for the redesign. Rollout, campaign publication and sound remain separate.

| Area | Selected | What must survive a change |
| --- | --- | --- |
| [Identity](lettering/README.md) | B · Sprig in the header, end frame and post. Use the compact Sprig cut in small headers. | Keep the two-leaf apple, fixed check and Orchard rhythm. Select the appropriate compact or reversed drawing. |
| [Personal theme](colour/README.md) | B · Whole list. Use the personal theme on the paper, sign, rows and field. | Keep the theme personal. Retain the shared content, brand, status vocabulary and separate focus roles on paper and the sign. |
| [Selection](selection/README.md) | B · Colour. Put the accent on checked controls. Show the check, dot or thumb position too. | Preserve selection and focus as different states. A choice row can use a single full-row target. An editable item has two different actions. |
| [Campaign](campaign/README.md) | A · Last drop. The empty bottle is the reminder to add the next one. Save B for a recurring cook. | The same unchecked item appears in the campaign and list. A person adds it. Check it only when bought. |

[Eleven type roles](type/README.md) and 20 colour roles now feed the portable CSS, Flutter catalogue and [opt-in shopping list](entry/FIELD.md). Every theme has light and dark readings. Flutter and the website kit both resolve Whole list from `colour/palette.mjs`. The app’s existing token pipeline remains the source for release defaults. The colour and type handoff under `out/foundations` can be regenerated independently of production builds.

**Product boundary.** Pickle is the fallback. Switching themes is local to the device and applies to all of its shopping lists. A person sharing a list can choose their own theme. Keep store and item data independent of the display preference. Give quantities, product pictures, suggestions, a just-added row and Undo the same meaning in each theme. An unchecked box beside the new item is essential. The first empty list uses compact Sprig. Filled lists give that space to the groceries. The character yields to partner updates or a sync problem.

**Next product checks.** Start with a person adding an item to an existing list. Then ask another shopper to find it, change a detail, check it off and recover an accidental check. Repeat at larger text and with keyboard and assistive technology. A real user should be able to tell an unsent change from a failed save. Check the real flows again before replacing any shipped widget. Validate a theme change on two clients and confirm one person's visual preference leaves the other person's list appearance alone.

## Interaction rules for the next design rounds

Apply these to app screens, responsive web controls and product demonstrations. The Market study in [lists/REVIEW.md](lists/REVIEW.md) is the first working example. Start every redesign with the active feature flags, the feature map, the most recent decision and the tests for that path. Record what earlier versions tried, which failure each decision addressed and the evidence that would justify changing it. Keep the existing behavior as the control. Change one interaction at a time. Preserve production capabilities that a visual study leaves out.

[Adding and editing items](lists/BEHAVIOR.md) records the starting point. The ordinary list on the draft branch now separates tapping a name to edit from checking its box. That change also applies with `market-quick-add` off. The flag and its prerequisites gate the [full-height picker](entry/FOCUS.md). Review the two changes separately. The [Flutter photo viewer](web/photo/README.md) uses local example images. Upload and sharing remain proposals. [Independent lists](../../docs/INDEPENDENT_LISTS.md) have a separate pilot. The [sharing preview](entry/SHARING.md) respects the active sharing model for each destination.

| Principle | Design decision | Check in review |
| --- | --- | --- |
| Progressive disclosure | Give the frequent action a permanent place. Put occasional work beside the object it changes. Keep the consequences visible before committing. | Can I add milk with no setup? Can I find sharing from the list name and see which list I am sharing? Can I tell what another member can see before sending an invite? |
| Hick’s law | Remove competing ways to complete the same action. Show the closest relevant choices first, in stable order. Always leave a path for something unfamiliar. | A tap on a suggestion is the commit. The exact text I typed stays available. A late suggestion must never move another target under my finger. |
| Fitts’s law | Keep repeated actions within easy reach. Let the whole visible row do the work when it represents a single action. Give distinct actions separate generous hit areas. | At 320 and 358 px, check hit rectangles as well as artwork. A checkbox, an item detail and a camera have different outcomes. Test that tapping between them or dismissing an overlay does no harm. |
| Jakob’s law | Follow platform and app conventions. A title with a chevron opens the picker. A camera opens photo selection. A filled text field offers Clear. A product image opens a larger reference. | Test without a tutorial, using a thumb, keyboard and screen reader. Enter takes the active choice. Escape closes suggestions. Back returns to the previous level. |

**Text size, agreed 21 December 2026.** Support the full flow through **200%** text. Check the actual content at 100%, 150% and 200% in both languages. Narrow the form and raise the keyboard. An action can move below its label or into a scrollable region. Never lose a typed word, the selected option, the price or a way to leave. Larger system sizes remain available. Treat results beyond 200% as extra evidence and keep useful tests.

**Before introducing a new control**, identify its distinct outcome, frequency, familiar location, keyboard equivalent and recovery path. If another visible action already commits the same change, try removing the extra one. Keep explicit confirmation when a person still needs to inspect the result, such as a selected photo or the audience for an invitation.

**Voice remains an open product decision.** The current Flutter app has a dictation path. This exploration leaves the microphone out. Revisit it after device testing with kitchen noise, German and English item names, quantities and corrections. Check permission denial, cancellation, capture mistakes and fast fallback to typing. Measure time to a correct saved item and the corrections required.

In [One more squeeze](campaign/squeeze/README.md) the tooth carries the joke and a real purchase suggestion carries the action. Hold the unchecked result still while the illustration moves around it. Compare the unedited gesture with the finished shot before making claims about the interaction.

For future campaigns, show the first useful action and its visible result before introducing additional controls. Keep the website demo consistent with the production flow. Label concept-only screens when used for research.

The Market draft now covers more everyday paths, including support and report privacy, tips, history, guides, updates and completed stores. Review loading, errors, keyboard focus and retry in the real app. The [support and privacy review](everyday/README.md#support-and-privacy) records the decisions to check. Text must work through 200% inclusive. Device and two-shopper proofs remain before widening the pilot.

## What already scales

- The DTCG source in `design/tokens/snacklist.tokens.json` contains 38 color roles per mode, eight type roles and 34 specified contrast pairs. `design/tokens/build.mjs` generates Flutter, site and web join CSS, plus native home widget colors. The app icon also has a generator. Keep one path for accepted roles and regenerate consumers together.
- `app/lib/core/theme.dart` defines Material button themes. `app/lib/design/tactile.dart` draws the face and handles depth, press and release. `app/lib/design/` also includes the field border, segmented control, switch, radio, checkbox, group, section label, focus and motion foundations. `app/widgetbook/lib/src/controls.dart` already defines rest, hover, focused, pressed, disabled and loading states. Extend that catalog.
- `app/lib/list/list_view/item_row.dart` already draws a strike for the 180 ms short transition, then fades and closes the row over the 260 ms medium transition. Preserve the difference between “written down” and “bought”. The studio keeps checked rows visible so you can test both directions. An animated example cannot verify real device timing.
- The current nested-square mark and stacked wordmark are a useful control. The motion and sound work lives in `design/brand/`. The cue sheet, app guidance and movie guidance are in the repo’s `snacklist-brand-assets` skill and its references. The studio auditions 01-G1, 02-C and 03-E1 with the default off. No app playback decision has been made.

## Where I would investigate

Run `python3 design/studio/audit.py` from the repository root to refresh `design/studio/out/review-points.csv`. The 21 December inventory after the preferences and pricing pass covers 322 Dart sources in `app/lib`, excluding l10n, generated .g files and .freezed files. It scans patterns on individual lines. These are leads for manual review. Numeric values can be appropriate, and computed styles and multi-line expressions can escape the scan.

| Signal | Occurrences | Files | Design question |
| --- | ---: | ---: | --- |
| Inline hexadecimal Color | 7 | 2 | Five are in provider buttons and two in the theme. Check third-party identity and scrim requirements before changing any. |
| Button styleFrom | 44 | 31 | Which actions truly need a different hierarchy, size or emphasis? |
| Standard density override | 27 | 19 | Can a shared minimum target protect touch controls on desktop too? |
| Literal type size | 92 | 33 | Review the report page and price controls. Which amounts, labels and actions can share type roles? |
| Numeric inset | 129 | 49 | Compare list, sheet and settings geometry across text scales before extracting spacing rules. |
| Numeric circular corner | 4 | 3 | Check the Premium demonstration, drawing tool and picker scrollbar separately from control shapes. |
| Millisecond duration | 25 | 17 | Separate visual timing from retries, scheduling and sync logic. |

The two site files `styles.css` and `landing.css` refer to 66 and 65 distinct generated `--hl-` names respectively. All referenced names resolve in the generated token CSS. This check covers existence only.

**The first risk is drift between places that already share a foundation.** The app chooses `Look.hex` or `Look.soft` at startup via a forced or cached flag in `app/lib/core/theme.dart`. The capture flags request the soft look. The public site’s `.hex .face` already uses a soft radius. Older craft guidance emphasizes hex geometry. Record the active look for each comparison. Source alone cannot tell us which flag a customer saw.

**First concrete comparison.** The shared tactile style uses the target size token. The Done button in `app/lib/list/edit_item_sheet.dart` adds standard density, a 132 × 52 minimum, 28 horizontal padding and a 17 px bold label locally. Place Add, Done, Invite and a destructive action together in Widgetbook. Compare the default action with an explicit prominent sheet variant using the longest German labels. Keep each intentional difference only where it improves comprehension, reach or safety.

## Proposed contracts for a first slice

Use names based on the job a component performs. Each row is a proposal to validate with the current app before implementing it.

| Part | Contract to prove | Cases that must hold |
| --- | --- | --- |
| Primary, secondary and destructive actions | Let Material own activation, disabled semantics and focus. Share size, text, contour and press behavior through the theme. Let labels wrap before clipping. | Rest, hover, focus visible, press, disabled, busy and failure. Keep the label width stable during progress. Minimum touch target of 48 logical pixels for this trial. |
| Item entry | The field is immediately reachable. A suggestion or Enter commits the item. Voice needs separate verification. Distinguish a temporary interruption from explicit dismissal. The current sheet clears on close. | Empty, whitespace, composing text, Enter, long words, dismiss keyboard, permission refused, cancelled dictation and duplicate. Explicit labels in both languages. |
| Item row and feedback | Tap name or details to edit, checkbox to check off, photo to inspect. No long press. Give the checkbox at least 48 × 48 logical pixels. Announce the item and offer Undo for about four seconds, including on a highlighted match. Keep Recently used available afterward. | Quantity and variety still readable, multiline strike, changed category, pending, offline retry, failed write and second-client update. Keep focus predictable when a row leaves. |
| Selection | Use checkbox for completion, switch for persistent on/off, radio or segments for exclusive choices. Keep labels clickable. | Selected and unselected, focused, disabled, rollback after failure. Always include a cue beyond color. |
| First use | [MarketLastDrop and MarketStarters](../../app/lib/design/market_first.dart) share the campaign illustration and four measured actions. [MarketSetupPage](../../app/lib/design/market_setup.dart) frames account and join steps. | Leave room for setup, an empty start and a separate invitation path. |
| Lists and invitations | Use [MarketMenuRow](../../app/lib/design/market_menu.dart) with a sibling management action. Show selection, audience and voice default separately. Explain access before asking for a decision. Show pending and accepted as distinct states. | Duplicate names, personal and household scopes, blocked or revoked access, two shoppers, failed reads with a retry, independent palettes. |
| Sheet, notice and navigation | Follow existing root navigation and notices APIs. Put the important action within reach and keep it visible above the keyboard. | Small and large screens, long translations, large type, focus return, back, escape, error and undo. |
| Motion and sound | One visible result per action. Optional local add, strike and reverse cues. Preserve silent confirmation. | No replay on sync or rebuild, no sound required, instant reduced-motion result. Keep the new identity review silent until sound is revisited. |

Promote a behavior into a reusable widget once multiple uses need the same interaction, layout or semantics. A visual difference alone is often covered by the theme.

## From experiments to tokens

`directions.json` records the first visual directions. For Market, the editable inputs are [themes](pop/themes.json), [shape and size](controls/roles.json), [semantic colours](colour/palette.mjs) and [type](type/scale.mjs). The [type builder](type/build.mjs) checks the generated Dart styles and emits the CSS and portable tokens. Promote each accepted role through [the product source](../tokens/snacklist.tokens.json) and its generator. Leave the review files out of the production import graph.

**Suggestion type.** Both supporting lines in [Market suggestions](../../app/lib/list/add_sheet/market_suggestion.dart) use the `hint` role. The same scaled value decides when to hide the origin. Test both sides of the 19 px cutoff, long German labels and an already-listed match. In the [item row](../../app/lib/list/list_view/item_row.dart) the edit action has its own width rule.

**Check focus against the pixels it covers.** In Berry dark the paper focus colour on the bright sign gives 1.07∶1. The dedicated `focus-on-cover` gives 9.96∶1. Use that role on controls painted directly on the sign. Use the paper focus role on list rows. The name input sits on the sign and draws its ring inside a filled field. Keep three full pixels of focus inside the resting edge so the change is visible even if the two stroke colours are similar. Tab through the fields and check that the text and buttons stay still. See the [contrast comparisons](colour/README.md#pair-checks).

Use the table below to map the initial trials to consumer tests. Avoid global replacements based on the appearance of one example.

| Trial role | Existing starting point | Check before promotion |
| --- | --- | --- |
| paper, card, ink, quiet | surface, surfaceRaised, text, textMuted | Body copy, item detail, selection, both themes |
| action and onAction | honey and onHoney in the existing primary treatment | Keep default actions independent of decorative and campaign color. Verify disabled and focused states on actual parents. |
| accent, line, tint | link or action affordance, divider and feedback surface | Define separate focus, error, success, warning, pending and selection roles where their use differs. Check adjacent backgrounds. |
| radius, depth and motion | shape.soft, tactile style, target and duration tokens | Separate hit area from visible shape, optical depth from press displacement and reduced motion from standard timing. |
| Display and interface type | existing type scale, platform fallback and text scaling | Choose headline, section, label, price and row roles using real words and numbers. Include long German items. |
| Campaign palette | separate art direction per candidate | Make decorative colors explicit and keep temporary campaign styling local. Prove a matching app frame before rollout. |

For a selected direction, build an isolated Widgetbook slice before changing default tokens. Start with a phone at 358 px and a wide keyboard layout. Check normal and large text, light and dark, screen reader and reduced motion. Record results beyond 200% separately, including the 3.1× stress case in `app/test/design/rd1_golden_test.dart`. Verify actual screens independently of that component grid.

## Initial review package and reproduction

Open the generated `review.html` in the package or `out/review.html` in the working tree. The 12 PNGs in `campaign/` are 1080 × 1350 drafts. A and B use custom vector illustrations and generated photography respectively. C uses a generated vector waveform. Logos are exploratory sketches. The fonts are Bricolage Grotesque, Inter and [Fraunces](https://github.com/google/fonts/tree/main/ofl/fraunces), with their OFL notices included. The sample labels, imagery and captions need a publishing review.

In the repository, run these from `design/studio/`. The checks and export use the repo’s e2e Playwright install and Chromium. The HTML embeds its assets, including type and audio, and needs no server.

```sh
python3 audit.py
python3 build.py
node check.cjs
node export.cjs
python3 package.py
```

- The build checks 56 proposed foreground and background pairs against a 4.5 ratio. See `contrast.csv`. This is a sample of flat colors. Review focus indicators, icons, disabled states, overlays, physical devices and assistive technology separately.
- The browser checks exercise 72 combinations across five widths from 320 to 920, two languages, two stories and four surfaces. They also cover direct typing, duplicate handling, checking, undo, voice simulation, a stable German voice control, the shortlist and normal-motion strike. They sample the matrix. The board’s Large type setting is a 1.32× treatment on selected elements, separate from OS-level testing.
- Existing token and icon generator checks passed. Seven Flutter test suites passed, totaling 359 tests covering contrast, theme, hex controls, checkbox, border and focus. The fields and RD1 shadows suites passed with Flutter 3.50.0 via FVM. This fixed the earlier compilation error for `MediaQuery.reduceMotionOf` on Flutter 3.47.9.
- On 19 December, a separate local run of 14 suites covering add, edit, quantities, fields and shadows passed 347 tests. The only 12 failures were pixel comparisons for the iPhone SE on-list hint, across light and dark, English and German, and three text sizes. The layout assertions passed. The inspected Mac difference image showed text and icon edges. The [Ubuntu Flutter job](https://github.com/trost-systems/snacklist/actions/runs/50454334366/job/155679493507) passed for the same commit with Flutter 3.50.0. Keep the reference images intact.
- No production code, analytics, authentication, releases, platform assets or public pages are changed by the studio.
