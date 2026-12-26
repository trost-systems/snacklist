# Market foundations · selected direction

One set of roles feeds the CSS samples, portable token file, Flutter Widgetbook and the opt-in Market list. The default app and public site keep their release themes.

## Starting points

- On the web link `market.css` with the adjacent `fonts/` directory. For the proposed default set `data-market="whole" data-theme="pickle" data-mode="light"` on the area that should receive the colours. Use `sign` for the neutral paper study, `berry`, `lemon` or `tomato` for the other themes, and `dark` for dark mode. Apply the three attributes to the same element.
- On a bright shop sign use `--market-on-cover` and `--market-focus-on-cover`. On `--market-paper` use `--market-text`, `--market-detail` and `--market-focus`. Give fields a `--market-boundary` outline. Use the divider for decoration. Make the outcome of an action legible in words or shape alongside its colour.
- In Flutter import `package:family_groceries/design/market.dart`. Use `MarketType.row.copyWith(color: colors.text)` with the current `MarketColors`. Both the app and Widgetbook use the generated `app/lib/design/market_type.g.dart` and `app/lib/design/market.g.dart`. Read `activeMarketColors(context)` at the boundary with the release theme.
- `market.tokens.json` follows the structure and units of this repository’s token file. Theme colours are under `color.<approach>.<theme>.<mode>`. Brand colours belong to the artwork. Use semantic roles on interactive surfaces. Use `whole` for new Market work. The curated kit contains only that branch.

## Reading order

| Job | CSS class suffix or Flutter member | Family | Size at base scale |
| --- | --- | --- | --- |
| Wide site headline | display | Bricolage Grotesque 800 | 72 |
| Short poster line | story | Bricolage Grotesque 800 | 48 |
| List name | cover | Bricolage Grotesque 800 | 30 |
| Sheet title | sheet | Bricolage Grotesque 800 | 25 |
| Product being edited | item | Bricolage Grotesque 800 | 23 |
| Group heading | section | Bricolage Grotesque 800 | 20 |
| Button | action | Inter 700 | 17 |
| Item name and setting | row | Inter 600 | 16 |
| Explanation | body | Inter 400 | 16 |
| Variety or quantity | detail | Inter 500 | 14 |
| Short suggestion source | hint | Inter 500 | 13 |

In CSS the class is `market-type-` followed by the role, for example `market-type-row`. Sizes are in rem against the reader’s own base size, expressed above at 16 px. The Flutter styles use logical units and retain system scaling. Let long names wrap, move quantity or detail to another line, and give the illustration’s space back to the words as type grows. On the site let text reflow. For a fixed 4∶5 or vertical image check the actual crop, type size and caption boundaries separately. Market and Sprig lettering are vector artwork reserved for the name Snacklist.

The display and story samples use the existing type sizes with looser tracking. The original display tracking closed the space between the L and a in “Last drop?” at 72 px. The trial uses normal spacing for display and −0.01 em for story. The size table describes the base scale. A particular campaign image can adjust the line breaks and fit for its channel.

## Geometry

Use 4, 8, 12, 16, 24 and 32 for fine spacing through section gaps. Keep a minimum 48 × 48 hit area. Use diagonally paired 17 and 6 corners on large controls, 12 and 5 for compact ones, 8 and 3 for checkboxes. Give a raised primary action a 4 px edge and a 2 px outline. Keep value changes and secondary actions flat. Use 70 ms for a press, 160 ms for a release and the platform’s reduced motion path. Keep focus visible separately from selection.

## Rebuild

The lint gate runs `node design/studio/type/build.mjs --check` to compare both Flutter tables and the Market 01 files in `design/brand/market/foundations/` with the shared sources. It checks the Whole list tokens, CSS, two web fonts and licences without writing files. The handoff uses the same theme selection in `design/studio/type/whole.mjs`. When a change is intentional, review and refresh the kit alongside the Flutter tables. The separate `python3 design/brand/market/check.py` check verifies the pinned files and colour contrast.

Run `node design/studio/type/build.mjs` from the repository root to verify the generated Flutter styles and palettes and emit the portable assets. After editing the scale, shape or colour roles, run that command with `--update-flutter`, review the Dart diff, then run the checks in the Market review guide. The local font files and their licences come from the site.
