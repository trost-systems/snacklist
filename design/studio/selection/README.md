# Selection controls in Market

**B · Colour** was selected on 20 December 2026. A small patch of the cover colour connects the controls to the character. The dark tick, dot and moving thumb still carry the meaning in grayscale. **A · Ink** makes a denser mark that is easier to spot in a quick scan. Compare the same trip in Pickle and Berry, then switch to dark mode. Check whether you can tell what you’re bringing and which shop you picked at a glance.

The review opens side by side from 620 px. On a phone, tap A or B to swap the same frame in place. **Inspect states** shows keyboard focus, hover, press, off and disabled, plus a German example at 320 dp and double text size. These are stills from Flutter. To operate the controls, use Widgetbook → Studio → Market → a palette → Auswahl. The trip is a local example. It saves nothing and changes no app behaviour.

## Using the widgets

[Selection](../../../app/lib/design/market_selection.dart) uses one target of at least 48 dp per row. [The study](../../../app/widgetbook/lib/src/market/selection_study.dart) shows all three together.

| Intent | Widget | Interaction |
| --- | --- | --- |
| Choose any number of items to bring | `MarketToggleRow` | Tap anywhere in the row. Each checkbox changes independently. |
| Pick one shop | `MarketRadioRow<T>` inside `RadioGroup<T>` | Tab to the selected shop. Arrow keys move the choice. Stacked rows leave room for longer names. |
| Change a preference immediately | `MarketToggleRow(kind: MarketToggleKind.switchTrack, …)` | Tap the row or slide the switch. Dragging the label leaves the value alone. |

Keep **editable groceries** on the existing split interaction. Tap the name to edit or the box to check off. A full-row choice would hide that distinction.

- The owner supplies each value. Disable toggles with `onChanged: null` and radios with `enabled: false`. Keep choices flat. The row shows focus and pressed feedback while the indicator changes in place.
- A uses `text` for the face and `paper` for the mark. B uses `selection` and `onSelection`, including in dark mode. Both keep an ink edge on active choices and show a separate focus ring around the row.
- A 22 dp slide spans the switch. Include travel before the drag is recognised, respect cancellation and settle on the owner’s value. Reduced motion skips the transition. At larger type sizes decorative art yields to labels.

## Rebuild and check

From the repository root with the pinned FVM SDK and packages resolved, use Node, ImageMagick with AVIF support and the repo’s e2e Playwright install.

```sh
export PATH="$PWD/.fvm/flutter_sdk/bin:$PATH"
frames="$PWD/design/studio/out/selection-frames"
mkdir -p "$frames"
(
  cd app/widgetbook
  flutter analyze --no-pub
  SELECTION_OUT="$frames" flutter test --no-pub test/selection_test.dart
  flutter test --no-pub
)
node design/studio/selection/build.cjs
MARKET_PROOF="$frames" node design/studio/selection/check.cjs --all
```

Open `design/studio/out/selection.html` offline. The generator embeds 38 captures at 2× density. Omit `--all` for Chromium alone. Omit `MARKET_PROOF` to skip browser screenshots. The optional Flutter captures leave existing goldens alone.

[Widget tests](../../../app/widgetbook/test/selection_test.dart) cover 112 layout combinations across four palettes, two modes and two fills, including German and English at up to 3.1× text. They also check semantic labels and values, keyboard control, cancellation, disabled choices, hit areas and reduced motion. The browser check exercises nine widths from 288 to 1024 px. Device testing with VoiceOver and TalkBack remains a separate step before rollout.
