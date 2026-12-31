# Website and embedded demos

Use [the identity and tokens](identity.md) for the page’s release stage. Keep the public site and the browser page at mcp.snacklist.app together when Market becomes public. A static join page gets its design at build time, independently of the Flutter pilot. The static site serves files from `site/public/`. Copy only the assets used by the page. A file under `design/brand/` is a source file and has no public URL by default.

For the **Market website**, see [Last drop on the web](../../../../design/studio/web/landing/README.md) and its [portable web controls](../../../../design/studio/web/landing/WEB.md). Use the Whole list roles with each shopper’s personal theme. Start in the kitchen when someone uses the last of the oil. Let them add it immediately. Omit demo disclaimers and use the [shared product drawings](../../../../design/studio/products/README.md) for recognisable items. Show who added the item. Leave it unchecked until bought. Keep the demo silent. Store its temporary list in page memory. It connects to no shopper account.

Check [the web rollout guide](../../../../design/studio/web/ROLLOUT.md) before choosing a social preview, lockup or installation icon. Keep private creative tests separate from active metadata. Use the [same form controls](../../../../design/studio/web/landing/WEB.md) for desktop and touch and check keyboard focus, translated labels, reduced motion and failure feedback.

## Choose a playback mode

- **Landing demo** — Keep the localized poster, silent video loop, captions, play/pause button and text alternative. The export recipe in `marketing/videos/README.md` drops audio. `site/landing.mjs` renders the player. `site/public/demo.js` handles visibility, manual pause and reduced motion. Keep Dewdrop out of the loop.
- **Visitor starts a film with sound** — A clearly labeled, accessible play control can start a single audible viewing. Keep pause, mute and captions available. Stop audio with the picture and on navigation. If playback is blocked, leave a usable poster and control.
- **Animated brand moment** — Use the [muted Dewdrop or the stacked still](video.md#dewdrop) once, where the full name is readable. For reduced motion show the settled logo immediately. On dark pages use the themed mark or a deliberately light frame for the light artwork.
- **Interactive list demo** — Let the visitor opt into a [short action cue](sound.md) for their own gestures. Automatic resets and replayed demo state stay quiet.

Check the compact and wide layouts, both locales for localized demos, and reduced motion. Scroll away and return. A manual pause should persist, and returning to the viewport should never start audio. Check that the story still works with the poster alone.
