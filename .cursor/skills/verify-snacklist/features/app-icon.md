# App icon

The app launcher and splash screens use the Market Sprig apple. Check each published surface independently. The site, store marketing assets and Alexa icons have separate outputs.

## Sub-features

- `icon-ios` Check the launcher in light, dark and tinted appearance.
- `icon-android` Check adaptive masks and themed icons separately.
- `icon-web` web app: favicon (SVG follows the browser's light or dark scheme, PNG fallback), PWA icons with a maskable pair, Apple touch icon.
- `icon-splash` the splash screens (iOS launch screen, Android 12 splash and older, the web's `#splash`): the icon on a rounded tile, centred on the surface colour.
- `icon-brand-block` the brand block on the start, login and welcome screens: the icon at 56 dp over the wordmark.
- `icon-elsewhere` the site's favicon and touch icon, the MCP page's logo, the Alexa skill's icons, and the store listing files `marketing/store-icons/app-store-1024.png` and `play-512.png`.

## How to get to it (user POV)

- Install the app and look at the Home Screen; long-press the Home Screen on iOS 18+ → Edit → Customize for dark and tinted, Android 13+ Wallpaper & style → Themed icons.
- In the web app: the browser tab's favicon; the start and login screens show the brand block.

## Driving it

- Run `node design/app-icon/build.mjs --check`. The app slots come from `design/app-icon/market/`. The generator also checks separate Soft tile outputs.
- Inspect the built favicon and launch assets directly. The old Soft tile previews cannot prove the current launcher.
- Brand block: the goldens `start-*`, `login-*` and `jh2-invite-sheet-*` in `app/test/design/goldens/`; in the web app, signed out, the start screen at `/start`.

## Gotchas

- No simulator or emulator on the runners: the Home Screen pictures in `docs/screenshots/385/` are drawn by the generator's previews from the same art on a wallpaper, not captured from a phone. iOS 26's Clear look is rendered only by the phone (check on TestFlight).
- Store listings take the icon from the store consoles, not from the build: Ops uploads `marketing/store-icons/*` by hand.
