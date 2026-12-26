# Visual identity

For the redesign, use [Market 01](../../../../design/brand/market/README.md). For company profiles use the [1024 px avatar](../../../../design/brand/market/lettering/symbol/avatar-1024.png). For a horizontal placement use [Sprig](../../../../design/brand/market/lettering/sprig/horizontal-full.svg) at 160 px or wider and the [compact drawing](../../../../design/brand/market/lettering/sprig/horizontal-small-full.svg) from 116 to 159 px. See the [placement guide](../../../../design/studio/lettering/README.md) for smaller spaces and dark surfaces. Pickle, Berry, Lemon and Tomato change the character and the list while the apple and name stay fixed.

For private design deliveries, use the [handoff guide](../../../../design/studio/handoff/README.md) and its manifest. Use [the launcher exports](../../../../design/studio/platform/README.md) for device proofs and the [localized listing kit](../../../../design/studio/listing/README.md) for store proofs. Keep system-tinted and masked variants out of the social avatar.

## Match the release stage

| Destination | Use this source |
| --- | --- |
| App launcher, web installation and splash | The [staged apple masters](../../../../design/app-icon/market/) and `design/app-icon/build.mjs`. These files ship with the build. |
| Flutter screens | Reuse the Market lockup supplied by the app when the five design flags apply. Keep `BrandBlock` and the existing tile for the fallback. |
| Marketing and MCP browser pages | In the held website change, use the Sprig lockup suited to its width and background. Keep existing public pages until the app rollout. |
| Login and product mail | Use `site/public/email/snacklist-apple-96.png` with the name once in text or alt text. Check the hosted image before installing the mail template. |
| Store listing and Alexa packages | Check the separately approved package files. Launcher generation does not release a new listing or skill. |
| Social stills, thumbnail or ad | Use the [stacked signature](../../../../design/brand/market/lettering/sprig/stacked-full.svg) in clear space, or the apple where the name is present. Use the avatar PNG for square profiles. |
| Existing square-tile campaign | Preserve the full legacy lockup, light or dark version and original brand colours for that placement. Keep artwork from the two campaigns separate. |

The screen should communicate its purpose before the branding draws attention. For example, on a yogurt detail card expose the highlighted fat percentage and size at reading scale. In a film, leave the name for the separate close. In a still, move the mark away from the detail.

## Color and type

For Market use the [semantic palette](../../../../design/brand/market/foundations/market.tokens.json), its CSS or `app/lib/design/market.g.dart`. Pair text with paper, on-cover with cover and on-action with action. Pickle is the default. Keep `design/tokens/snacklist.tokens.json` for the older screens and shared tokens.

Use Bricolage Grotesque for headings and Inter for UI. Preserve the outlined Sprig lettering. Local fonts live in `app/assets/fonts/` and `site/public/fonts/`. For a static image, check contrast on the actual background. For a live component, check both themes and accessible naming. Hide decorative duplicates from screen readers.

The older tile comes from `design/app-icon/art/ai1.mjs`. Verify shared tokens, generated platform files and the Market kit before exporting.

```sh
node design/app-icon/build.mjs --check
node design/tokens/build.mjs --check
python3 design/brand/market/check.py
```
