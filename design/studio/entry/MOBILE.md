# Market Quick Add · choosing among similar items

**Decision · 19 December 2026.** Use A for Quick Add. A shopper can tap any row, including their own wording. Keep the illustration, quantity and name aligned so the shopper can compare products from top to bottom. Show the difference between similar products at the start of the second line. “Unsweetened” helps someone choose. “Bought before” explains why the option appeared and comes second.

Keep the exact reading available for a new product. Its quiet outline indicates what Enter will do. Arrow keys move the selection. Only a deliberate tap or submission commits an item. Keep the field ready for the next one.

## Try it on a phone

Open `quick-add-mobile.html`. Add two cartons of unsweetened oat milk. Did you pick the intended variety on the first attempt? Did you need to close the keyboard to find it?

Reset and try **Short phone**. Try adding exactly “2 oat”, then try the usual Barista milk. Check the quantity and the detail in the item marked New. Try editing the four bananas without adding a duplicate. Toggle DE for the German examples. The two examples on wide screens start independently so you can compare before and after expanding. On narrow screens you get one working list.

## What is still a proposal

- **Two rows to start.** Leave the shopping list visible above the input. All results are immediately scrollable. A slim indicator stays visible when there are more results than fit.
- **More and Less.** With more than two results, try a flat action alongside the count. The input stays in place. The example shows up to five results with 530 px available above the keyboard and three with 376 px. Changing the query or adding an item returns to the small state. At 200% text size on the short Flutter example, Next pages through the options and Top returns to the start.
- **Cost.** The app’s handle alone is 12 px tall to preserve space for controls and the keyboard. The browser study uses a 48 px strip. Keep the bigger strip only if it helps people find a hidden variety. Check how often people choose the wrong product, need a second attempt, or lose sight of what they just added. Run the first attempt without explaining More or suggesting a swipe.
- **Consistency.** Keep the variety in one predictable position across narrow screens and long German labels. At large text sizes, hide the repeated source on rows with details and keep it in the accessibility label. Assess the exact-input outline separately if people repeatedly add a fragment.

## Scope of the review

Widgetbook → Studio → Market → a palette → Quick Add · Mobile uses the bundled Snacklist catalogue and local parser with fictional history. “2 oat” returns the typed reading, three oat milks (Barista, Unsweetened, Vanilla), Oats, Oatmeal and the generic Oat milk. The German “2 hafer” example has three matching purchases and the local catalogue entries Haferdrink, Haferkekse and Hafermilch. The Flutter component reports the selection locally.

The offline HTML mirrors these examples with a small vocabulary and a simplified number parser. It provides the surrounding list, correction controls, editing and undo. It simulates the space above a keyboard. These studies make no live writes and change no production UI. Audio starts muted. Enabling it auditions the existing 03-E1 add, 01-G1 check and 02-C restore cues. Production audio remains undecided. Real phone reach, operating system keyboards, assistive technologies and network prediction still need separate testing.

## Reproduce from the repository root

Use the FVM SDK and the e2e Playwright install. Generate the studio assets first. Use an empty capture folder so the ZIP contains only this round.

```sh
export PATH="$PWD/.fvm/flutter_sdk/bin:$PATH"
frames="$PWD/design/studio/out/mobile-frames"
mkdir -p "$frames"
node design/studio/controls/assets.cjs
(
  cd app/widgetbook
  flutter pub get --enforce-lockfile
  flutter analyze --no-pub
  flutter test --no-pub
  MARKET_OUT="$frames" flutter test --no-pub --update-goldens test/market_test.dart --plain-name mobile
  flutter build web --no-pub --release --no-web-resources-cdn
)
python3 -B design/studio/entry/compile_entry.py --mobile "$frames"
MARKET_PROOF="$PWD/design/studio/out/mobile-browser" node design/studio/entry/mobile-check.cjs
```

The compiler writes the self-contained HTML and the review archive to `design/studio/out`. Omit the frame directory for HTML alone. The 160 simulated touch layouts cover five widths from 304 to 430 px, four palettes, English and German, light and dark, and two available heights. Interaction checks include a touch pan without selection, choosing a variety, adding the literal interpretation, editing an existing item and preserving the input position. The archive includes the Flutter frames and font notices.
