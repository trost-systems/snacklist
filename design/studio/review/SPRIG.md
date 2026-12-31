# Snacklist · Sprig

**20 December 2026 · Selected design for the redesign.** Use this kit for working files. The website, app icon and campaign each need their own release decision.

Start in **index.html** to save an individual SVG, inspect the type scale or export theme CSS. It works offline. The ready-made graphics and media are also in the folders below.

## Keep the apple recognisable

- Pair the two-leaf apple with the **Sprig** lettering across themes. Use the outlines in `lettering/sprig/`. Keep a quarter of the apple width clear on all sides.
- At 160 px or wider, use the regular horizontal or stacked version. For a header at 116–159 px, choose the compact cut. For the name alone, use the compact cut from 96 px. Below those sizes use the apple alone. Use the simplified apple at 16–24 px.
- Use full colour on quiet light paper, ink for a single dark colour and reverse on dark surfaces. Profile pictures and maskable launcher studies live in `lettering/symbol/`.
- **Dewdrop** closes a film in 2.4 seconds. Both the [feed](dewdrop/dewdrop-4x5.mp4) and [vertical](dewdrop/dewdrop-9x16.mp4) MP4s include the jingle. For a custom edit, centre the [transparent MOV](dewdrop/dewdrop.mov) and start the [WAV](dewdrop/dewdrop.wav) on the same frame. Use the stacked still for reduced motion.

## Give the list a personal theme

Use `foundations/market.css` beside its fonts. Put `data-market="whole" data-theme="pickle" data-mode="light"` on the same container. Choose Pickle, Berry, Lemon or Tomato per shopper. The sign, paper, item colours and controls travel together. The apple and status meanings stay constant.

Use **Colour** for selected controls. Keep the checkmark, radio dot or thumb position legible without colour. Use the focus colour for the actual background. Check the Flutter examples in `proofs/controls/`. Checking off a grocery and editing its name remain separate actions.

## Lead with Last drop

The last pour tells someone to put the next bottle on their list. Show the person acting, then leave the box open for whoever shops next.

- `campaign/sprig/` contains English and German stills for LinkedIn (`feed`), X, the site and a vertical ad (`paid`). Match captions and image descriptions by filename in `captions.md`.
- `kitchen/` contains ten-second silent drafts and covers for 4∶5 and 9∶16. These are illustrated examples. Use a current app recording to teach the product.
- `artwork/` contains the characters, fifteen product drawings, a fallback bag and two scenes. Keep characters on the shop sign or in the story. Use a 32 px product drawing beside the item name. Use the plain bag for an unfamiliar item on a live list. For art beyond this starter selection, use `Snacklist-Product-Illustrations.zip`. Every shopping item seen or heard in a video needs its own illustration before filming. Include suggestions, nearby rows, photos and spoken items. The bag cannot stand in for a product.
- `VOICE.md` covers the writing and viewer tests. Before publishing, verify copy, locale, accessibility, platform cropping and the live behaviour.
