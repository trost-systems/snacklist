# Market controls · round seven

**Selected on 19 December 2026 — A, only the primary action is raised.** Apply it to the next Market trials. Keep B here as the comparison. The production theme stays unchanged.

Open `controls.html` in the review package. Change four bananas to six, toggle “I'll bring it”, then hold Done for a moment before releasing it. Try Cancel the next time through. Change theme and switch to German or dark mode with your edits in place. On a narrow screen, use A and B to switch views. The browser comparison shares one local draft. Reset returns to four bananas.

## Reading the result

- **A reserves the raised edge for Done.** The quantity controls still have a 2 px outline. Cancel stays in the same position with the same hit area.
- **B raises all four buttons.** This makes the smaller controls easy to spot, especially when first encountering the screen. Watch which button draws attention as you press Done.
- **Why A works here.** The quantity controls are easy to find next to the number. The edge under Cancel in B becomes visually stronger than Done just as the main action is pressed. Keep the asymmetric corners.
- **A reason to reconsider** would be shoppers missing the stepper or mistaking Cancel for a label in A. Observe first attempts without pointing out the controls. Record wrong taps, hesitation and whether people can leave without saving.

To test recovery, select Simulate save error and press Done. The quantity and claim should survive. Try again or cancel. The error is local and disposable. No list, account, invitation or device settings are affected.

## What might scale

| Role | Trial treatment | What travels |
| --- | --- | --- |
| Finish the current task | Filled, contrasting face, a 2 px contour and 4 px edge. The face travels down over 70 ms and returns over 160 ms. | One primary action per sheet or website decision. In a product demo, keep the same press timing and origin. |
| Change a value | Paired 48 × 48 targets. Keep the count still at normal text sizes. | Keep repeated adjustments close to their value. Give an accessible label to each icon. |
| Leave or cancel | Full target, quiet text. Preserve the last saved value. | Pair with a clear way to finish. At larger sizes give the primary action its own full-width row first. |
| Destructive action | Danger ink and outline on paper. Use an explicit verb and object. | Keep apart from everyday actions. Reuse existing confirmation and recovery flows. |
| Keyboard or pointer | 3 px focus ring. Raised controls lift 2 px on hover. The target stays fixed. | Allow immediate state changes with reduced motion. Sound is optional and absent here. |

The illustrated cover gives context to the controls. It does not prescribe a second cover on a production sheet. A still or ad can borrow the colors, character and corner pattern. Reserve interactive styling for a product action or a real link. Avoid a fake button next to an ad platform's own call to action.

## Flutter proof

In Widgetbook → Studio → Market, start with **Artikel bearbeiten** for the [app’s editor](../entry/EDITOR.md) in German or English. The same MarketButton now serves the editor and this study. Each palette also retains the original six control studies. Four compare the two treatments in English and German. One exercises a failed save. **Aktionen** shows rest, hover, keyboard focus, press, disabled, busy, secondary and destructive examples. All have light and dark scenarios. The local browser study reuses the illustrations, palettes, role values, product labels, fonts and motion tokens. Flutter remains the reference for rendering and input.

- `flutter/` contains the captured editors, mid-press, pressed, saved, claim focus, retry and a two-digit 310% example. The example uses a 320 px viewport. Other captures use 358 px. The palette filenames use `primary` for A and `all` for B.
- `actions/` contains the Flutter state examples when the full Widgetbook test ran before packaging. Hell and Dunkel mean light and dark.
- The trial contains no changes to app theme defaults or network behavior. It isolates the quantity and claim controls. Preserve free-form units, partial claims, store, notes, duplicate handling, keyboard dismissal and the other production behaviors when applying a design to the full sheet.

At the time of this comparison the Widgetbook suite passed 418 tests including 30 Market tests. The editor matrix covers 96 combinations across palettes, modes and depth treatments with six selected width, language and text-scale cases. The offline checks cover 144 layouts and exercise shared edits, cancellation, failure, recovery, keyboard, bounds, hover, press travel and reduced motion. Reviewed browser and Flutter frames locally on macOS. Physical device ergonomics, platform screen readers, real shoppers and server writes remain untested here.

## Reproduce from the repository root

Use the project's Flutter SDK through FVM and the Playwright install in `e2e`. The assets script exports the existing Pop vectors to Widgetbook PNGs and builds the Dart palette from `../pop/themes.json` and `roles.json`. The app and site continue to use their existing tokens.

```sh
export PATH="$PWD/.fvm/flutter_sdk/bin:$PATH"
mkdir -p design/studio/out/controls-frames
export MARKET_OUT="$PWD/design/studio/out/controls-frames"
node design/studio/controls/assets.cjs
(
  cd app/widgetbook
  flutter pub get --enforce-lockfile
  flutter analyze --no-pub
  flutter test --no-pub
  flutter test --no-pub --update-goldens test/market_test.dart
  flutter build web --no-pub --release --no-web-resources-cdn
)
python3 -B design/studio/controls/compile_controls.py "$MARKET_OUT"
node design/studio/controls/check.cjs
```

Omit the frames argument to build only the standalone review. The HTML embeds font and Material Icons notices. The package also includes the notice files.
