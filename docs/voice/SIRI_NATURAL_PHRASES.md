# Siri natural phrases: "Add milk to Snacklist", "What's on my Snacklist?"

Research for job 502 (Peter's yes, 1 Dec 2026). Docs only, no app code. Job 503 builds the fix from
the recommendation below. Every Apple claim carries a labelled link and the date it was read
(2026-12-01 for all of them). **UNVERIFIED** marks what no source confirmed; **INFERRED** marks a
conclusion drawn from sources plus our code; **HYPOTHESIS** marks a cause the device test must
settle. No iPhone reaches the runner, so nothing here was heard on a device.

## Recommendation

1. Keep App Shortcuts as the main path. Every natural phrase in en and de is already in the catalog (list in Details, point 3), so the failure is routing, not wording.
2. Free text ("milk") cannot sit in a phrase: "Add milk to Snacklist" works only for suggested items. Other items must reach SiriKit Lists (`INAddTasksIntent`).
3. The SiriKit fallback may never be reached (hypothesis): no Intents extension, `INIntentsSupported` only in the app plist, `UIApplicationSupportsMultipleScenes` is false.
4. Job 503, in this order: set multiple scenes on, run the app smoke and the device checklist; only if steps 4 and 9 still fail, add the Intents extension with a shared Keychain.
5. The Turn On card cannot be avoided; `SiriTipView` and `ShortcutsLink` make it one guided tap. No assistant schema now. Limits: section 9. Device checklist (en and de): section 10.

### Details

1. **Keep App Shortcuts as the main path; the SiriKit Intents extension is the fallback, built only if point 2's cheap test fails.** App
   Shortcuts (`AddItemsIntent`, `ReadListIntent`, `OpenListIntent`) already carry every natural
   phrase below. Free text such as "milk" cannot sit in an App Shortcut phrase, so "Add milk to
   Snacklist" works only for items the app suggested (`ItemSuggestion`); any other item must reach
   the SiriKit Lists intents (`INAddTasksIntent`, `INSearchForNotebookItemsIntent`).
2. **Order of work for job 503 (cheap test first).** The SiriKit fallback may never be reached
   (inference, not proven: Apple's dispatch page also describes in-app handling without an
   extension). Facts: `INIntentsSupported` is documented for an Intents extension's Info.plist,
   ours sits only in the app's; `application(_:handlerFor:)` is invoked "only in apps that support
   multiple scenes" and our Info.plist has `UIApplicationSupportsMultipleScenes` = false;
   `INAlternativeAppNames` is recognised only for apps with an Intents extension. Siri's "hasn't
   added support for that" is what an unrouted request looks like (HYPOTHESIS, section 5).
   - **First action:** set `UIApplicationSupportsMultipleScenes` = true, ship, run the checklist.
     Flipping it in a Flutter app's scene manifest can change Flutter's scene and lifecycle
     handling (INFERRED, not tested here): run the app smoke first (launch, deep link, widget tap).
   - **Only if steps 4 and 9 still fail:** add a `SnacklistIntents` Intents extension (Siri
     Intents) with the two handlers, `INIntentsSupported` in the extension's plist, the credential
     in a shared Keychain access group, and keep `INAlternativeAppNames` in the app plist.
   - **APIs by part:** App Shortcuts (`AppShortcutsProvider`, `AppEntity` + `EntityStringQuery`,
     `updateAppShortcutParameters()`) for the phrases; `INAddTasksIntent` and
     `INSearchForNotebookItemsIntent` handlers (SiriKit) for items Siri never learned;
     `INPreferences.requestSiriAuthorization` for the SiriKit permission; `SiriTipView` and
     `ShortcutsLink` for the first run. No assistant schema, no donations.
   - If checklist step 8 fails (Reminders takes "Setz Milch auf meine Snacklist"), drop that
     German phrase (job 92's rule).
3. **Phrases**, one set per intent, all with `\(.applicationName)`, in the catalog today
   (`AppShortcuts.xcstrings`, "Snacklist" stands for the app name). The work is making them reach
   the app, not new wording. Keep the negative phrases.
   - **Add, no item (en):** Add to Snacklist · Add to my Snacklist · Add something to Snacklist ·
     Add something to my Snacklist · Snacklist add · Snacklist add something · Put something on
     Snacklist · Put something on my Snacklist · Shop with Snacklist.
   - **Add, no item (de):** Füge etwas zu Snacklist hinzu · Füge etwas zur Snacklist hinzu · Füge
     etwas zu meiner Snacklist hinzu · Etwas auf Snacklist setzen · Etwas auf die Snacklist setzen
     · Etwas zur Snacklist hinzufügen · Snacklist, füge etwas hinzu · Snacklist, setz etwas drauf ·
     Setz etwas auf die Snacklist · Setz etwas auf meine Snacklist · Schreib etwas auf die
     Snacklist · Mit Snacklist einkaufen.
   - **Add item (en):** Add milk to Snacklist · Add milk to my Snacklist · Put milk on Snacklist ·
     Put milk on my Snacklist · Snacklist add milk.
   - **Add item (de):** Füge Milch zu Snacklist hinzu · Füge Milch zur Snacklist hinzu · Füge Milch
     zu meiner Snacklist hinzu · Setz Milch auf die Snacklist · Setz Milch auf meine Snacklist ·
     Snacklist, füge Milch hinzu.
   - **Read (en):** What's on my Snacklist · What's on Snacklist · What's on the Snacklist · Read
     my Snacklist · Read Snacklist · Snacklist what's on the list.
   - **Read (de):** Was steht auf meiner Snacklist · Was steht auf Snacklist · Was steht auf der
     Snacklist · Lies meine Snacklist vor · Lies die Snacklist vor · Snacklist, was steht drauf ·
     Snacklist, was brauchen wir.
   - **Open (en):** Show my Snacklist · Show Snacklist · Show me my Snacklist · Open my Snacklist.
   - **Open (de):** Zeig meine Snacklist · Zeig mir meine Snacklist · Zeig die Snacklist · Öffne
     meine Snacklist · Snacklist anzeigen.
4. **The "Turn On" card cannot be removed.** It is the system's first-run opt-in for App Shortcuts
   and no API turns it on. Minimise it: show `SiriTipView` (iOS) for the add intent on the list
   screen and in onboarding, so the first Siri use is a guided one; `ShortcutsLink` opens the
   Shortcuts page. Ask Siri authorization (done) so the SiriKit side is allowed.
5. **Limits (section 9, in short):** App Shortcuts iOS 17+, 10 shortcuts and 1,000 phrases per locale, item phrases only for suggested items, one unavoidable Turn On confirmation, SiriKit Lists is legacy and absent from Siri AI, German schema support unverified. Full table in section 9. The **device checklist** (English and German, for Peter on
   TestFlight) is section 10. Step 1 of it retests the natural phrases after tapping Turn On: the
   report of 1 Dec does not say whether they were retried after it.

## 1. App Shortcut phrase rules

| Rule | What Apple says | Source |
| --- | --- | --- |
| Every phrase names the app | "All trigger phrases must contain your app name or an app name synonym." Use `\(.applicationName)`, which also inserts the synonyms. | [WWDC23 10102](https://developer.apple.com/videos/play/wwdc2023/10102/), [WWDC22 10170](https://developer.apple.com/videos/play/wwdc2022/10170/), read 2026-12-01 |
| At most 10 shortcuts, 1,000 expanded phrases | Counted per locale, parameter values multiply the phrases. | [WWDC23 10102](https://developer.apple.com/videos/play/wwdc2023/10102/), [forum 807411](https://developer.apple.com/forums/thread/807411) (Apple DTS), read 2026-12-01 |
| Where the name may sit | UNVERIFIED as a rule. Apple's examples put it at the start, the middle and the end. | [WWDC22 10170](https://developer.apple.com/videos/play/wwdc2022/10170/), read 2026-12-01 |
| One parameter per phrase | "Phrases can also contain a single parameter reference." | [WWDC22 10170](https://developer.apple.com/videos/play/wwdc2022/10170/), read 2026-12-01 |
| Parameter types | AppEnum (known values) or AppEntity (dynamic). No String: no Apple page says so in one sentence, the WWDC statements below imply it. | [WWDC23 10102](https://developer.apple.com/videos/play/wwdc2023/10102/), [forum 759909](https://developer.apple.com/forums/thread/759909), read 2026-12-01 |
| Catalog file | `AppShortcuts.xcstrings`, one phrase set per language. | [forum 775638](https://developer.apple.com/forums/thread/775638) (DTS), read 2026-12-01 |
| Flexible matching | Minor wording variations need no extra phrases; Xcode's Product > App Shortcuts Preview tests them. | [forum 807411](https://developer.apple.com/forums/thread/807411), [WWDC23 10102](https://developer.apple.com/videos/play/wwdc2023/10102/), read 2026-12-01 |
| Negative phrases | `NegativeAppShortcutPhrases` keep requests for other apps away from yours. | [App Shortcuts](https://developer.apple.com/documentation/appintents/app-shortcuts), read 2026-12-01 |

What it means for "milk": Apple says "it's not possible to gather an arbitrary string from the user
in the initial utterance" ([WWDC22 10170](https://developer.apple.com/videos/play/wwdc2022/10170/))
and open-ended values like "Search my app for X" are not supported
([WWDC23 10102](https://developer.apple.com/videos/play/wwdc2023/10102/)); DTS: "no way for an App
Shortcut to capture the arbitrary spoken string during invocation"
([forum 759909](https://developer.apple.com/forums/thread/759909)). All read 2026-12-01. "Add
\(\.$item) to \(.applicationName)" therefore matches only items the system learned.

## 2. Parameterized phrases

- **Entity values are learned, not heard.** DTS: "When app shortcuts are updated, the system learns
  the possible values for each phrase parameter so it can match spoken phrases"
  ([forum 759909](https://developer.apple.com/forums/thread/759909), read 2026-12-01). The phrases
  that reference an entity do not work until the system fetched the entities once; call
  `updateAppShortcutParameters()` whenever they change and on first launch
  ([WWDC23 10102](https://developer.apple.com/videos/play/wwdc2023/10102/), read 2026-12-01). We do
  (`AppDelegate`, `SiriBridge` `suggestions`).
- **How many entities.** Apple publishes no cap for `suggestedEntities` (UNVERIFIED). DTS: values
  "can't be unbounded", a large set can exceed internal limits, test with about five first
  ([forum 759909](https://developer.apple.com/forums/thread/759909)). A developer report says about
  200 worked (anecdote). We send up to 50.
- **`EntityStringQuery` and arbitrary spoken text.** A forum poster reports that a default query
  conforming to `EntityStringQuery` made Siri match by string and that on iOS 26 "the system can use
  `suggestedEntities` to match a spoken string" (secondhand from a WWDC lab,
  [forum 774187](https://developer.apple.com/forums/thread/774187), read 2026-12-01). That is a
  match against suggested values, not free text. Whether `entities(matching:)` receives words
  outside the suggestions inside an App Shortcut phrase on iOS 17, 18 or 26: UNVERIFIED, no source;
  DTS says to file feedback ([forum 759909](https://developer.apple.com/forums/thread/759909)).
  Our `ItemSuggestionQuery` already adopts `EntityStringQuery`; the device test tells whether
  "Add oat milk to Snacklist" (not suggested) reaches it (checklist 4).
- **String parameter with a follow-up.** Siri cannot fill it from the first sentence. The working
  pattern is a phrase without parameter ("Add to Snacklist") and Siri then asks for the value
  (`AddItemsIntent` calls `$text.requestValue(dialog)`; Apple's `@Parameter(requestValueDialog:)`
  attribute, which sets the default question, was not read on any Apple page here: UNVERIFIED, we
  do not use it and ask in code). Cost: a second turn.
  This is the "Snacklist add" then "milk" flow that works for Peter.

## 3. Donations

Apple says donations "help the system identify trends and predict future behaviors" and that Apple
Intelligence and Siri use them "to improve conversational results"; it names `IntentDonationManager`
([Donations and discovery](https://developer.apple.com/documentation/appintents/donations-and-discovery),
read 2026-12-01). No source ties donations to App Shortcut phrase matching or to the Turn On card;
`NSUserActivity` donations: nothing relevant found (UNVERIFIED). SiriKit `INInteraction` donations
are the older "Add to Siri" model
([Donating shortcuts](https://developer.apple.com/documentation/sirikit/donating-shortcuts), read
2026-12-01). INFERRED: donations are not a fix for the natural phrases; do not spend job 503 on them.

## 4. Apple Intelligence, Siri AI and assistant schemas

- The macros are `AppIntent(schema:)`, `AppEntity(schema:)` and `AppEnum(schema:)`. Apple's docs do
  not show `@AssistantIntent` (UNVERIFIED name, do not use it).
  [App schema domains](https://developer.apple.com/documentation/appintents/app-schema-domains), read
  2026-12-01.
- Domains that reach Siri: Audio, Calendar, Camera, Clock, Mail, Maps, Messages, Notes, Phone, Photos,
  Reminders, System and in-app search, Video. Books, Browser, Files, Journaling, Presentation,
  Reader, Spreadsheet, Whiteboard and Word processor are Shortcuts-only (same page).
- The **Reminders** domain has `createList`, `createReminder`, `createSection`, `deleteReminders`,
  `updateReminder` and the entities `list`, `reminder`, `section`
  ([Reminders domain](https://developer.apple.com/documentation/appintents/app-schema-domain-reminders),
  read 2026-12-01). There is no grocery domain. Whether Siri routes "add milk to my shopping list" to
  a non-Apple app that adopts it instead of Apple's Reminders: UNVERIFIED.
- Which Siri versions and languages take schemas: UNVERIFIED. The Siri AI newsroom post lists German
  but was seen only in a search summary; German timing and EU availability: UNVERIFIED
  ([newsroom](https://www.apple.com/newsroom/2026/10/siri-ai-is-available-in-more-languages-starting-today/),
  read 2026-12-01 as a summary).
- The Siri AI developer preview (custom actions via `ToolIntent`) is not available to external
  TestFlight testers or App Store builds
  ([preview page](https://developer.apple.com/documentation/appintents/siri-ai-developer-preview),
  read 2026-12-01). Not usable for this job.
- DTS says Siri with Apple Intelligence matches phrases "more flexibly" when rebuilt with the latest
  SDK; a community reply calls that false for non-schema intents
  ([forum 837204](https://developer.apple.com/forums/thread/837204), read 2026-12-01). Open.
- A regression report: on iOS 27.0 with Siri AI on, donated phrases of one app stopped working,
  "doesn't support that" ([forum 847230](https://developer.apple.com/forums/thread/847230), read
  2026-12-01). Keep this in mind when reading the device results (note iOS version and the Siri AI
  switch).
- Decision: **do not adopt a schema now.** A schema only helps Siri AI devices, Reminders' schema
  invites confusion with Apple's own app, and `ToolIntent` is preview-only. Revisit when Apple
  documents list apps outside Reminders.

## 5. SiriKit Lists & Notes

| Fact | Source |
| --- | --- |
| The domain is legacy: "doesn't support Siri interactions in Apple Intelligence and Siri AI"; `INAddTasksIntent`, `INSearchForNotebookItemsIntent`, `INTaskList`, `INTask` are legacy (the INAddTasksIntent page shows no deprecation, iOS 11 to 27); the SiriKit overview says SiriKit keeps "most existing Siri interactions". | [Lists and Notes](https://developer.apple.com/documentation/sirikit/lists-and-notes), [SiriKit](https://developer.apple.com/documentation/sirikit), read 2026-12-01 |
| Apple's example phrases for `INAddTasksIntent`: en "Add persimmons to my shopping list", "Remind me to buy dog food"; de "Füge Äpfel zu meiner Einkaufsliste hinzu", "Erinnere mich daran Hundefutter kaufen". They name no app; "not exhaustive". | [INAddTasksIntent](https://developer.apple.com/documentation/intents/inaddtasksintent), read 2026-12-01 |
| The user must say the app's name: "users must include the name of your app in any spoken requests". The "in <app>" wording for Lists is UNVERIFIED on Apple's pages. | [Specifying synonyms](https://developer.apple.com/documentation/sirikit/specifying-synonyms-for-your-app-name), read 2026-12-01 |
| In-app handling: the app delegate's `application(_:handlerFor:)`; "On iOS ... the system only invokes the delegate method in apps that support multiple scenes". From iOS 14 resolve, confirm and handle can all run in the app. | [Dispatching intents to handlers](https://developer.apple.com/documentation/sirikit/dispatching-intents-to-handlers), read 2026-12-01 |
| An Intents extension declares what it supports in its own Info.plist (Xcode's Supported Intents); several matches resolve in table order; after install or a plist change "you may need to wait several minutes". The plist key name `INIntentsSupported` is not on that page (UNVERIFIED as Apple's text; our own plist uses it). | [Creating an Intents app extension](https://developer.apple.com/documentation/sirikit/creating-an-intents-app-extension), read 2026-12-01 |
| "Siri can't interact with your app or app extension until the user grants permission": `NSSiriUsageDescription` plus `INPreferences.requestSiriAuthorization(_:)`. The Settings > Siri > Apps > Use with Siri toggle is not in Apple's SiriKit pages; Todoist documents it (section 7). | [Requesting authorization](https://developer.apple.com/documentation/sirikit/requesting-authorization-to-use-siri), read 2026-12-01 |
| Resolve, confirm, handle: validate parameters, final check, fulfil. | [Resolving and handling intents](https://developer.apple.com/documentation/sirikit/resolving-and-handling-intents), read 2026-12-01 |

**Why Snacklist answers "hasn't added support for that with Siri".** No Apple page documents that
sentence, in English or German (UNVERIFIED). Candidates, checked against our code:

| Candidate | In our code | Verdict |
| --- | --- | --- |
| App has no Intents extension | `INAddTasksIntent` handled in `AppDelegate.application(_:handlerFor:)` only (`SiriKitLists.swift`), no extension target | HYPOTHESIS, strongest: Siri routes by an extension's declared intents |
| `INIntentsSupported` in the wrong plist | `Info.plist` of the app lists both intents (`app/ios/Runner/Info.plist`) | HYPOTHESIS: Apple documents the list for the extension |
| Delegate method not invoked without multiple scenes | `UIApplicationSupportsMultipleScenes` is `false` in `Info.plist` | HYPOTHESIS: Apple's wording is "support multiple scenes"; whether a single-scene scene manifest counts is UNVERIFIED |
| Siri authorization not granted | Job 467 asks on every app-became-active while `.notDetermined` | Fixed in build 1625 if the alert was answered; check Settings > Siri > Apps (checklist 2) |
| Name not matched | App name "Snacklist", alternative names set in the app's plist | HYPOTHESIS: alternative names apply "only for apps with an Intents extension" |
| App Shortcuts took the phrase first, item not suggested | `Add \(\.$item) to ...` matches suggested items only | Real, explains "Add milk" for unsuggested items; the card then shows instead of a clean refusal |
| Reminders wins | Competitors document it: Siri files into Reminders unless the app is named (section 7) | Real for "my shopping list" without the app name |

Third-party evidence of the same failure: "add task" kept going to Apple Reminders with "in <app>"
appended in a developer thread, unresolved as of April 2026
([forum 816370](https://developer.apple.com/forums/thread/816370), read 2026-12-01).

## 6. The "Turn On" card

- The system asks "Turn on '<App>' shortcuts with Siri?" at the first phrase after install, on some
  devices ([forum 725207](https://developer.apple.com/forums/thread/725207), read 2026-12-01). Apple
  DTS never answered how to reduce it ([forum 775638](https://developer.apple.com/forums/thread/775638),
  read 2026-12-01). WWDC22 says App Shortcuts "require zero user setup"
  ([WWDC22 10170](https://developer.apple.com/videos/play/wwdc2022/10170/), read 2026-12-01), which
  describes discovery, not this prompt.
- **Allowed levers:** `SiriTipView(intent:isVisible:)` shows a phrase for an intent that is in an
  `AppShortcut` (renders empty otherwise); `SiriTipUIView` is the UIKit twin
  ([SiriTipView](https://developer.apple.com/documentation/appintents/siritipview), read
  2026-12-01); `ShortcutsLink` opens the app's page in Shortcuts
  ([App Shortcuts](https://developer.apple.com/documentation/appintents/app-shortcuts), read
  2026-12-01); WWDC23 advises tips in context.
- **Not found:** an API or Info.plist key that enables shortcuts without the card, and any link
  between donations and the card.
- **Cannot be avoided:** the first spoken phrase after install may bring the system's own
  confirmation (INFERRED). Plan for one tap and say so in the in-app tip.

## 7. What other apps do

| App | Public statement | Source |
| --- | --- | --- |
| Bring! | "Hey Siri, add milk to my shopping list in Bring!"; checking the list; iOS only; needs the Siri permission. No German phrases, no Shortcuts mention. German press, 2021: the German form went to Reminders until Bring! added the spoken alias "bringo" (current behaviour UNVERIFIED). | [Bring for Siri](https://www.getbring.com/help-center-article-pages/bring-for-siri), [iphone-ticker 2021](https://www.iphone-ticker.de/erhalten-keine-antwort-von-apple-bring-nutzer-muessen-bringo-sagen-169787/), read 2026-12-01 |
| AnyList | Classic Siri: "Add olive oil to my grocery list in AnyList"; without the app name Siri may use Reminders. With Siri AI on iOS 27, a default list lets "add eggs to AnyList" work (beta, "not fully reliable"). Also Siri shortcuts per list. Warns Siri may not understand "AnyList" outside English. | [AnyList Siri](https://help.anylist.com/articles/siri/), read 2026-12-01 |
| Todoist | en: "Add [task] to my [project] list in Todoist"; start with "In Todoist" if Siri files it in Reminders. de: "Füge [Aufgabe] zu meiner [Projekt]-Liste hinzu, in Todoist"; use "Liste", not "Projekt". Toggle: Settings > Siri > App Access > Todoist > Use with Siri (iOS 27), Settings > Apple Intelligence & Siri > Apps on earlier iOS. App Shortcuts also offered. | [en](https://www.todoist.com/help/todoist/features/use-siri-with-todoist-zDdrA4), [de](https://www.todoist.com/de/help/todoist/features/use-siri-with-todoist-zDdrA4), read 2026-12-01 |
| Apple Reminders | Baseline: Apple's own phrases name no app. Whether Reminders has priority by design: UNVERIFIED on Apple's side; the three apps above show it in practice. | [INAddTasksIntent](https://developer.apple.com/documentation/intents/inaddtasksintent), read 2026-12-01 |

Whether each uses an Intents extension is UNVERIFIED for all three; the help pages say only what
users should say. INFERRED pattern: all three document the app name spoken at the end ("... in
<App>") and fall back to Reminders without it. Our phrases already take "... to Snacklist", which
is the same shape.

## 8. German, and the phrases we ship

- `${applicationName}` placement in German: no Apple rule found (UNVERIFIED). A Dutch forum case
  shows a name-first phrase failing and a name-last one working, without an answer
  ([forum 850345](https://developer.apple.com/forums/thread/850345), read 2026-12-01). Our own
  comment in `SnacklistIntents.swift` (job 92) keeps German phrases name-first or object-style
  because a bare "auf meine Snacklist" is Reminders' grammar and Reminders wins; the catalog still
  ships "Setz ${item} auf meine ${applicationName}". Device step 8 tests it: if Reminders takes it,
  drop that phrase. Do not add more name-last German phrases without a device result.
- Invented names: no Apple statement for German. DTS says the matching engine "has trouble" with
  accented names ([forum 838210](https://developer.apple.com/forums/thread/838210), read
  2026-12-01); "Snacklist" has none.
- **Alternative app names.** Key `INAlternativeAppNames` at the top level of the app's Info.plist, an
  array of at most three dictionaries per localization, each `INAlternativeAppName` (required) and
  `INAlternativeAppNamePronunciationHint` (optional, "sounds like"); localize through variables in
  `InfoPlist.strings` with a Base entry; recognised "only for apps with an Intents extension that
  supports at least one intent" ([Specifying synonyms](https://developer.apple.com/documentation/sirikit/specifying-synonyms-for-your-app-name),
  read 2026-12-01). Ours (`Info.plist`, `*.lproj/InfoPlist.strings`) uses the right keys, with "Snack
  List", "Snack-list", "Snack Lists" (en) and "Snäcklist" variants (de). Whether they apply to App
  Shortcuts: no Apple page says so (UNVERIFIED).

Phrases in `AppShortcuts.xcstrings` today (`app/ios/Runner/AppShortcuts.xcstrings`):

| Intent | English | German |
| --- | --- | --- |
| Add, no item | 9 phrases, Details point 3 | 12 phrases, Details point 3 |
| Add, item | 5 phrases, Details point 3 | 6 phrases, Details point 3 |
| Read | 6 phrases, Details point 3 | 7 phrases, Details point 3 |
| Open | 4 phrases, Details point 3 | 5 phrases, Details point 3 |

(The catalog is the source of truth; "Snacklist" stands for `${applicationName}`.) The English
phrases Peter says fail are all in it, so what fails is routing or opt-in state, not wording.

`CFBundleSpokenName` and `AppIntentVocabulary.plist` (present in the app) also bear on name
matching; this research did not read Apple's pages on them (UNVERIFIED, job 503 to check).

## 9. Limits

| Topic | Limit |
| --- | --- |
| iOS | App Shortcuts need iOS 16+, our target is 17; SiriKit Lists works on 17 and 18 and 26 as legacy, not with Siri AI |
| Languages | en and de catalogs ship; German schema support UNVERIFIED |
| Item phrases | Only suggested items (we send up to 50); other items need the follow-up question or SiriKit |
| Shortcuts | At most 10 per app (we use 3), 1,000 phrases per locale |
| First run | One system "Turn On" confirmation; no API to skip it |
| Settings | Siri authorization (`NSSiriUsageDescription`, `requestSiriAuthorization`) for the SiriKit side |
| Siri AI | Developer preview not available to TestFlight; on iOS 27 phrase regressions reported |
| Shortcut-only | Free-text add in one sentence, list names as a parameter, anything beyond the three intents |

## 10. Device-test checklist (Peter, TestFlight)

For every step write down the iOS version, Siri language and whether the Siri AI switch is on (iOS 27 changes phrase behaviour, forum 847230). Install the
newest build, open Snacklist, sign in, open the list once.

0. Settings > Siri > Apps (or App Access on iOS 27): is Snacklist listed at all? Absence supports the no-extension hypothesis; note it.
1. Siri language English. Settings > Siri > Apps > Snacklist: all switches on. Say "Hey Siri,
   what's on my Snacklist". If the Turn On card shows, tap it, then repeat: expect the items read
   out.
2. "Add to Snacklist", then "milk": expect "Added milk to Snacklist".
3. "Add milk to Snacklist" with milk on your list history (suggested): expect one sentence.
4. "Add oat milk to Snacklist" (never added before): note exact Siri reply. Pass: added.
   "hasn't added support" means the SiriKit side is still not routed.
5. "Add milk to my Snacklist", "Put milk on Snacklist": same expectation.
6. "Show my Snacklist": the app opens on the list.
7. "Add milk to my shopping list": must not reach Snacklist (Reminders).
8. Switch Siri to Deutsch. "Füge Milch zu Snacklist hinzu", "Füge Milch zu meiner Snacklist
   hinzu", "Setz Milch auf meine Snacklist", "Was steht auf meiner Snacklist?", "Zeig meine
   Snacklist", "Füge etwas zu Snacklist hinzu" then "Hafermilch".
9. German with an unsuggested item ("Füge Zahnpasta zu Snacklist hinzu").
10. Phone locked, repeat 2 and 8.
11. Delete and reinstall, say step 1 first: the Turn On card appears once; note whether the first
    phrase still runs afterwards.
12. Report per step: pass, the exact Siri sentence on failure, and the server log line
    (`scripts/voice/tail.sh --since 30m`: no line means the request never reached Snacklist).
