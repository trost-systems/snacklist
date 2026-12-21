# How much of your list should change with your theme?

**B · Whole list was selected on 20 December 2026.** Pickle can feel like your list and Berry can feel like mine, even when we buy the same groceries. Keep the apple, the position of each control and the meaning of the feedback consistent. A · Sign only is a quieter alternative with cream paper, dark ink and yellow accents under every sign.

Open `design/studio/out/colour.html` after the build. Compare the same list at phone size. Below 600 px, switch A and B in the same space. Start with Pickle, then try Berry and Dark. Can you spot the olive oil Anna added? Switch between **Offline** and **Error**. Which one needs another try? Check the recovery action in **Ticked** and the keyboard outline on the sign in **Focus**. Prefer A if the tint competes with the item or shoppers read the colour as a different list.

The review controls switch between stills. The list, notices and amounts are examples. The theme belongs to the viewer. This study has no shared settings, no account and no live writes.

## What stays fixed

- Brand artwork comes from the [apple study](../identity/README.md). The [Market themes](../pop/themes.json) supply the sign and characters. B extends the theme to the paper, lettering, field, count, highlight and notice.
- Both treatments keep dark labels on bright surfaces, even in dark mode. Include the state in words. Keep a check for bought items. Use the same error, pending and success colours across all four themes within each mode.
- Use `boundary` for required edges and `divider` for decorative rules. Use `focus-on-cover` on a bright sign. On paper use a 3 px `focus` ring with a 2 px gap from the control. Preserve the label and contour when a button face resembles its background.

## Pair checks

[The palette builder](palette.mjs) samples 26 flat foreground and background pairs in each of 16 combinations. It compares unrounded sRGB contrast ratios. The lowest text ratio is 4.92 on the Berry light highlight against a target of 4.5. The lowest field edge or focus ratio is 5.30 against a target of 3.

The table tests possible token substitutions in B. For example, the [Quick Add](../../../app/lib/list/add_sheet/market_suggestion.dart) typed choice has an explicit label and a soft 24% edge. If that edge alone defined a field, it would fall short in every theme. Treat these comparisons as guidance for building new components.

| Pair tested across four themes and two modes | Below target | Lowest ratio | Proposed role and new minimum |
| --- | --- | --- | --- |
| 24% edge on field | 8 of 8 | 1.52 | `boundary` 5.87 |
| Paper focus ring on bright sign | 5 of 8 | 1.07 | `focus-on-cover` 5.87 |
| Current success green on row tint | 3 of 8 | 4.18 | `success` 5.01 |
| List text on bright selection | 4 of 8 | 1.32 | `on-selection` 5.87 |

## Build and reuse

Run from the repository root with Node and the local e2e Playwright install. Pass `--engines` to include WebKit and Firefox alongside Chromium.

```sh
node design/studio/colour/build.mjs
node design/studio/colour/check.cjs --frames
```

The offline HTML embeds values from the [control roles](../controls/roles.json) and [shared colour source](../../tokens/snacklist.tokens.json), plus the artwork, fonts and licences it needs. Generated files under `design/studio/out/colour/` stay out of production.

| File | Use |
| --- | --- |
| `market.tokens.json` | Twenty colour roles per combination, with sRGB values, role descriptions and the tested pairs. For example, `color.whole.pickle.dark.detail`. |
| `market.css` | Set `data-market="whole" data-theme="pickle" data-mode="dark"` on the same element. Use `var(--market-detail)` for supporting text. |
| `contrast.csv`, `substitutions.csv` | All 416 pair checks and 32 reuse comparisons. |
| `frames/` | 358 and 712 px Chromium stills. Each list has a 16 px gap to its neighbour at desktop width. |

Sibling proofs can import `resolve('whole', 'Pickle', 'dark')` from `palette.mjs`. The browser check measures 1,600 list examples per engine across ten widths, both languages, both modes, four themes, five list states and both treatments. It also checks keyboard and touch selection, target bounds, stationary controls, token parity and the unchanged apple. Real devices, assistive technology and rendered contrast over textures need a separate pass before release.
