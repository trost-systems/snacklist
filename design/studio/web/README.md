# Market on the web

These are self-contained studies for design review. The live website, Flutter builds, accounts, list data and purchases have no dependency on this folder. Each page opens from disk and works without a connection.

| Open in `design/studio/out/` | First question |
| --- | --- |
| [market-kitchen.html](landing/README.md) | Does adding oil for Sam make a shared list understandable before signup? |
| [market-controls-web.html](landing/WEB.md) | Can a developer use the same field, check and action in all eight theme and brightness combinations? |
| [Snacklist-Web-Study.zip](landing/WEB.md) | Can the two language examples and the small controls example be reused offline? |
| [market-photo.html](photo/README.md) | Can a shopper tell three similar pink bottles apart without a call? |
| [market-pantry.html](pantry/README.md) | Can someone recognise the original dozen studies at 32 px? |
| [Snacklist-Pantry-Study.zip](pantry/README.md) | Does the same drawing read cleanly at each screen density? |

The [full product library](../products/README.md) includes the pantry study and the earlier starter set. Open `design/studio/out/market-illustrations.html` for current artwork, close comparisons and a bilingual search.

## Shared parts

Use the [selected kit](../review/SPRIG.md) with Whole list, the compact Sprig lockup in small headers, Colour for selection and the Orchard end card. The [writing guide](../review/VOICE.md) covers the everyday problem, the person taking action and the result. The studies are silent.

- Build from `type/build.mjs` and `colour/palette.mjs`. The same source defines type roles, theme pairs, corner order, spacing, hit sizes, focus, motion and press depth. `assets.mjs` checks the generated theme CSS and embeds the local fonts and licences. Rebuild if the palette changes.
- Apply `data-market="whole"`, `data-theme="pickle"` and `data-mode="light"` to a single container. Swap the theme and mode independently for the current shopper. A theme never belongs to list data.
- Use `market-sign` for the shop sign. Keep its focus colour on the sign. Use the paper focus colour below it. A shopper’s name, item name or sync warning takes precedence over a decorative character.
- Use `market-btn` for a standalone control, `data-kind="primary"` for the main action, `quiet` for a choice such as Cancel, `danger` for a destructive action and `icon` for a labelled 48 px target. Keep the primary action’s lower edge inside its reserved space. Give icon buttons a name, use a real disabled state and retain keyboard focus.
- Use `market-input` with a visible label. Put a separate `market-check` beside the name. Use `role="checkbox"`, `aria-checked` and a visible tick on a real button. A checked grocery means bought. A newly added item stays open.
- Use [the catalogue](../products/catalogue.mjs) for list products. The lettered market sign, shopping characters and product illustrations have separate jobs. Skip decorative art in the accessibility tree. Name the control that opens a reference photo.
- [The offline loader](products.mjs) gives every scripted name the right SVG immediately. It unpacks the other drawings locally on the first custom name in browsers with gzip streams. An older browser can still show the example and use the bag for a new name. A deployed site should load the art it needs from its own assets. Keep typed words out of network requests.

## Build and check

From the repository root with the locked Playwright dependencies in `e2e/` and the Chromium, WebKit and Firefox binaries available locally, run

```sh
bash design/studio/web/make.sh
```

The checks open local files with the browser offline, fail on attempted network requests or script errors, exercise narrow screens up to wide displays and check control bounds, image decoding and hit targets. Run the separate [selected kit build](../review/README.md) when changing its library or exports.

Inspect the result at 358 px, in German, and at large text sizes. Recheck in a real browser with zoom, a physical phone and a screen reader before treating a study as a product component. Preserve the existing site’s content, language routes, legal links, tracking consent and release holds when integrating a reviewed design. Nothing here authorises publishing.
