# Siri natural phrases: what job 503 built

Job 502's research is `docs/voice/SIRI_NATURAL_PHRASES.md`. This page says what job 503 took from it,
what it checked against Apple's own pages (read 2026-12-01), and where it went another way.

## What a user can say on iPhone and iPad (iOS 17+)

| Request | English | German | Path |
| --- | --- | --- | --- |
| Add a common item in one sentence | "Add milk to Snacklist", "Add milk to my Snacklist", "Put milk on Snacklist" | „Füge Milch zu Snacklist hinzu“, „Füge Milch zu meiner Snacklist hinzu“, „Füge Milch zur Snacklist hinzu“, „Setz Milch auf die Snacklist“ | App Shortcut with the `GroceryItem` AppEnum (new) |
| Add an item the household used before | "Add carrots to Snacklist" | „Füge Karotten zu Snacklist hinzu“ | App Shortcut with the `ItemSuggestion` entity (job 92) |
| Add anything else in one sentence | "Add oat milk to Snacklist" | „Füge Hafermilch zu Snacklist hinzu“ | SiriKit Lists `INAddTasksIntent`, now reachable (new) |
| Add, Siri asks what | "Add to Snacklist", "Snacklist add" | „Snacklist, füge etwas hinzu“ | App Shortcut, then Siri asks (job 51) |
| Read the list | "What's on my Snacklist?", "Snacklist what's on the list" | „Was steht auf meiner Snacklist?“, „Snacklist, was steht drauf?“ | App Shortcut (job 51); SiriKit `INSearchForNotebookItemsIntent` for other wordings (new) |
| Open the app | "Show my Snacklist", "Open my Snacklist" | „Zeig meine Snacklist“, „Öffne meine Snacklist“ | App Shortcut (job 97) |

The catalog `app/ios/Runner/AppShortcuts.xcstrings` holds every phrase; `scripts/siri-phrases.ts`
checks it.

## Changes

1. **SiriKit Lists reaches the app.** Apple, `UIApplicationDelegate.application(_:handlerFor:)`:
   "The system only invokes this method in apps that support multiple scenes." The app said
   `UIApplicationSupportsMultipleScenes` false, so `AddTasksHandler` and `SearchTasksHandler` never
   ran, and Siri answered "Snacklist hasn't added support for that with Siri" for any item no App
   Shortcut knew. `Info.plist` now says true. A first try put that only in
   `UIApplicationSceneManifest~iphone`; CI's iPhone simulator still reported
   `supportsMultipleScenes` false, so UIKit reads only the plain key. The app still has one
   window: `AppDelegate.application(_:configurationForConnecting:options:)` gives the first window
   the Flutter scene from `Info.plist` and any further one (an iPad's New Window, a drag) a scene
   without Flutter that closes itself at once (`AppWindows` in `SceneDelegate.swift`). Flutter 3.50
   still hands cold-start links to plugins with multiple scenes on: its scene delegate adds the
   root `FlutterViewController`'s engine itself (`FlutterSceneLifeCycle.mm`,
   `scene:willConnectToSession:options:`). RunnerTests checks that the test host's one scene is
   the Flutter one.
2. **"Add milk" no longer depends on the household's history.** An App Shortcut phrase can take
   only an AppEntity or an AppEnum, never free text. The `ItemSuggestion` entity knows only names
   the app sent from the household's list, so an English speaker whose list says „Milch“ got
   nothing for "milk". `GroceryItem` is an AppEnum of 78 common groceries with English and German
   names (`Localizable.xcstrings`); Xcode trains its values into the phrase model at build time, so
   they work from the first launch. The intent sends the name in Siri's language
   (`INPreferences.siriLanguageCode()`) to `voice`, which treats it like a dictated item.
   The 1,000 expanded phrases Apple allows per language (WWDC23 "Spotlight your app with App
   Shortcuts") limit the list: 100 item suggestions times six German item phrases, plus 78 groceries
   times four German grocery phrases, plus the rest, stays under it. `scripts/siri-phrases.ts` fails
   the lint gate when a language goes over.
3. **A SiriKit Lists extension, and one tap into Shortcuts.** `SnacklistIntents` (bundle
   `com.snacklist.app.SnacklistIntents`) handles `INAddTasksIntent` and
   `INSearchForNotebookItemsIntent`, the same handlers the app still hands out. The app's own
   keychain group stays first, so existing keychain items stay readable; the credential is also
   written to `group.com.snacklist.app` (the shared copy first, so a kill between the two writes
   cannot leave the extension on a token just replaced; the team prefix is included when the
   device has one), which the extension reads. The extension does not use the App Group container.
   A credential stored before this update is copied into the shared group the next time the app
   launches. Alternative app names in `Info.plist` apply because the extension exists.
   Mehr → Integrationen & Zugänge shows `SiriTipView` for the add shortcut and a Shortcuts link
   (`SiriTip.swift`); that opens Shortcuts and does not skip Siri's Turn On card. No tip is on the
   list. The extension's App ID and a renewed App Store profile are a portal step before the next
   release (`docs/RELEASE.md`, Capabilities); the simulator CI build signs automatically.

## Checked against Apple, and where 503 differs from 502

| 502's claim | Checked | 503 |
| --- | --- | --- |
| `application(_:handlerFor:)` runs only in apps that support multiple scenes | Apple's page for the method and "Dispatching intents to handlers" say exactly that | Multiple scenes on, one Flutter window (above) |
| Multiple scenes first; an Intents extension only if the device test still fails | Apple routes SiriKit to an extension or, since iOS 14, to the app delegate; both are documented | Multiple scenes first (above). The extension ships in the same change: the phrases have to work, and alternative names stay inert without one. It needs a new App ID and a match profile before the next release (`docs/RELEASE.md`, Capabilities), or the release preflight fails. Simulator CI signs automatically. |
| "Add milk" works only for suggested items | Same sources as the next row | 503 adds `GroceryItem`, which 502 does not propose, so common items need no suggestion |
| `INAlternativeAppNames` only for apps with an Intents extension | Apple, "Specifying synonyms for your app name": "Siri recognizes alternative app names only for apps that include an Intents app extension" | The names in `Info.plist` stay; the `SnacklistIntents` extension is what makes them apply. |
| Free text cannot fill an App Shortcut phrase | WWDC22 10170, Apple DTS (forum 759909); a Xcode 27 build rejects a String parameter ("'AppEntity' and 'AppEnum' are the only allowed types") | `GroceryItem` AppEnum for common items; SiriKit for the rest |
| The "Turn On" card cannot be removed | No App Intents API grants or reads that consent; `SiriTipView` and `ShortcutsLink` only show a phrase or open Shortcuts | Agreed. The Zugänge Siri card shows both, as one native view, so the tap into Shortcuts is guided. No tip on the list or in onboarding (the native-siri hold, and the list's tips stay off until Siri without the Shortcut is announced). |
| SiriKit Lists is legacy and not used by Siri AI | Apple, "Lists and Notes": the domain "doesn't support Siri interactions in Apple Intelligence and Siri AI" | Limit below; the App Shortcuts work either way |

## Limits

- **The first spoken phrase may bring Siri's "Turn on Snacklist shortcuts?" card.** One tap on
  **Turn On**; no API skips it. The Zugänge card's tip opens Shortcuts; it does not grant that.
- **One Snacklist window on iPad.** New Window opens and closes again at once. A universal link, the auth callback, a widget tap or a notification that UIKit opens as that second scene is handed to the open window first.
- **Siri AI (iOS 27 with Apple Intelligence's new Siri):** Apple does not route SiriKit Lists
  there, so uncommon items need "Add to Snacklist" and then the item. Common items and the
  household's items work through the App Shortcuts.
- **Alternative spellings of the name** ("Snack List", „Snäcklist“) are in `Info.plist` and apply
  because the Intents extension is in the app. Whether Siri accepts each one is a device test.
- **One item per sentence** in the one-sentence forms. "Add milk and eggs to Snacklist" depends on
  how Siri splits it; "Add to Snacklist" then "milk and eggs" always works.
- **Without the app's name** ("Add milk to my shopping list") Siri uses Reminders, by design
  (negative phrases, job 92).
