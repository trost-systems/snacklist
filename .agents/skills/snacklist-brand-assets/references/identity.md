# Visual identity

For the redesign, use [Market 01](../../../../design/brand/market/README.md). For company profiles use the [1024 px avatar](../../../../design/brand/market/lettering/symbol/avatar-1024.png). For a horizontal placement use [Sprig](../../../../design/brand/market/lettering/sprig/horizontal-full.svg) at 160 px or wider and the [compact drawing](../../../../design/brand/market/lettering/sprig/horizontal-small-full.svg) from 116 to 159 px. See the [placement guide](../../../../design/studio/lettering/README.md) for smaller spaces and dark surfaces. Pickle, Berry, Lemon and Tomato change the character and the list while the apple and name stay fixed.

For private design deliveries, use the [handoff guide](../../../../design/studio/handoff/README.md) and its manifest. Use [the launcher exports](../../../../design/studio/platform/README.md) for device proofs and the [localized listing kit](../../../../design/studio/listing/README.md) for store proofs. Keep system-tinted and masked variants out of the social avatar.

## Published identity

Use the full name **Snacklist**. The app tile has a cobalt ground, yellow ring, white inner tile and cobalt check in light mode. Preserve the nested rounded squares and the check geometry. Use the existing dark variant for dark UI. Keep the edges clear and scale proportionally.

| Destination | Use this source |
| --- | --- |
| Flutter login or welcome | `BrandBlock` in `app/lib/design/brand_block.dart` handles a 56 dp mark, 28 dp wordmark, theme, spacing and semantics. |
| Flutter mark alone | `app/assets/brand/mark-light.png` or `mark-dark.png`. Flutter selects the 2× and 3× variants. |
| Fixed light or dark artwork | `app/web/splash/mark-light.svg` or `mark-dark.svg`. Choose explicitly for a fixed-color export. |
| Site header | Reuse `.brand` and `.mark` in `site/public/styles.css`. The generated `site/public/favicon.svg` follows the viewer’s color scheme. |
| Email | `site/public/email/snacklist-icon-96.png`. Include the name in text or alt text once. |
| Store icon artwork | `marketing/store-icons/app-store-1024.png` and `marketing/store-icons/play-512.png`. Keep platform masking separate from marketing layouts. |
| Stacked mark and name on light paper | `design/brand/motion/on-the-taps-still.svg`, the settled final frame. Also use it for reduced motion. |
| Still social post, thumbnail or ad | Show one recognizable result. Use the stacked still in clear space, or the tile alone if the name is already present. Keep headlines clear of the mark. |

The screen should communicate its purpose before the branding draws attention. For example, on a yogurt detail card expose the highlighted fat percentage and size at reading scale. In a film, leave the name for the separate close. In a still, move the mark away from the detail.

## Color and type

Use `design/tokens/snacklist.tokens.json` through the generated Flutter or CSS tokens. For light artwork start with paper #f7f7f2, navy #0f1530, cobalt #1b3fae and lemon #ffe24a. Mint and tomato draw attention to a change. Use navy on yellow. Give a yellow control on light paper the 2 px navy contour.

Use Bricolage Grotesque for headings and the wordmark, Inter for UI. Local fonts live in `app/assets/fonts/` and `site/public/fonts/`. For a static image, check contrast on the actual background. For a live component, check both themes and accessible naming. Hide decorative duplicates from screen readers.

The icon source lives in `design/app-icon/art/ai1.mjs`. For an intentional source change, regenerate with the corresponding build script. These commands only check consistency.

```sh
node design/app-icon/build.mjs --check
node design/tokens/build.mjs --check
```
