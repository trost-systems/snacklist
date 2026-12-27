# Home Screen widgets (job 63)

The iPhone and Android Home Screen widgets show the last list opened on this
device. They read the open count, items, quantities and stores already saved
by the app. A tap opens the list. Add opens the app's add sheet. Neither
widget contacts the server or changes the shopping list.

## Pieces

| Piece | Where |
| --- | --- |
| Payload, sync, launch links | `app/lib/home_widget/` |
| iOS WidgetKit extension `HomeWidget` (`com.snacklist.app.HomeWidget`) | `app/ios/HomeWidget/` |
| Android Jetpack Glance widget | `app/android/app/src/main/kotlin/com/snacklist/app/widget/` |
| Market colours | `app/lib/design/market.g.dart` via `HomeWidgetAppearance` and `HomeWidgetSync` |
| Colours outside Market | `app/ios/HomeWidget/SnacklistColors.swift`, `app/android/app/src/main/res/values{,-night}/snacklist_tokens.xml` (`node design/tokens/build.mjs`) |

The package is [`home_widget`](https://pub.dev/packages/home_widget) (Anton
Borri). On iOS the app and the extension share the App Group
`group.com.snacklist.app`; on Android the app and the widget share the plugin's
`HomeWidgetPreferences`.

## The payload

The app writes one string under the key `snacklist_widget`: JSON, version 1.

```json
{
  "version": 1,
  "state": "ready",
  "open": 9,
  "items": [
    {"name": "Hafermilch", "quantity": "2 l", "store": "Rewe"},
    {"name": "Äpfel", "quantity": null, "store": "Rewe"},
    {"name": "Brot", "quantity": null, "store": null}
  ],
  "updatedAt": "2026-11-01T21:30:00.000Z"
}
```

- `state`: `ready`, `signedOut` (no session) or `noHousehold` (signed in,
  no list yet). Only `ready` carries `open`, `items` and `updatedAt`.
- `open`: every open item on the list, not just the ones in `items`.
- `items`: the first six open items in the list's own order (stores in the
  household's order, then items without a store; categories in each store's
  walking order). `store` is the store's full name, or null without a store.
  The widget shows a store's pill on the first of its rows.
- `updatedAt`: when the app wrote it (UTC).
- No key yet, an unreadable string or another `version`: the widget asks the
  user to open Snacklist.

## Market pilot

The same five flags that select the list design select the widget design.
The optional `market` object contains two maps named `light` and `dark`. Each
has ten opaque sRGB integers from 0 to 16777215. The keys are `paper`,
`text`, `detail`, `cover`, `onCover`, `action`, `onAction`, `highlight`,
`success` and `boundary`. Each platform chooses the current system appearance.
Changing the personal palette rewrites the snapshot even if no groceries
changed. Leaving the pilot removes the field. Missing or invalid colour data
falls back to the existing widget without discarding valid groceries.

At large text sizes, preserve the count and the action before showing more
rows. On both platforms the small widget opens the list. The medium widget
also offers Add. On Android the Add button switches to a plus with an
accessible label when space is tight. Store names
stay secondary. The signed-out and no-list states carry no groceries.

Run `flutter test test/home_widget` from `app`, then
`scripts/verify.sh --only android,ios` from the repository root. Check a
placed widget on each platform in both sizes and system appearances. Change
colour and then revoke pilot eligibility without adding a product. Check
that neither action changes the list. Check offline relaunch, a second list,
sign-out, a tap on the count and a tap on Add. A parser test alone cannot
verify launcher layout or tap routing.

## Taps

| Link | Opens |
| --- | --- |
| `snacklist-widget://open/?homeWidget` | the list (the whole widget; every prompt) |
| `snacklist-widget://add/?homeWidget` | the list with the add sheet open (Add) |

iOS needs the `homeWidget` query item, or the plugin passes the URL on;
Android sends the plugin's launch action with the URI as data.
`lib/home_widget/widget_launch.dart` maps the two; anything else is ignored.
The router's auth gating still applies: signed out, both end on sign-in.

## When the app writes

`HomeWidgetSync` follows the session (signed out, no household) and the list
(every state change: start from the device's cache, sync, add, tick, a
partner's change), at most once a second, and only when the payload changed.
Starting offline, the cached list goes out as soon as the cache is read.

## Not in v1

No ticking from the widget. Android Glance actions and iOS 17 App Intents can
run code without opening the app, but a tick there has to go through the
app's op queue (`ItemOp`, retried until the server acknowledges it) or it is
lost offline; a second, native op queue is a project of its own.
