# Web controls example

Open [the example](example.html) from the extracted kit. The example works offline, in English and German. It simulates a list and a reminder. It sends no notifications or data. Reload resets it.

Load the shared tokens before the controls. This example starts at the kit root.

```html
<link rel="stylesheet" href="foundations/market.css">
<link rel="stylesheet" href="components/controls.css">
<section class="market-form" data-market="whole" data-theme="pickle" data-mode="light">
  <header class="market-sign">
    <strong class="market-type-item">Groceries</strong>
    <img src="artwork/characters/pickle.svg" alt="">
  </header>
  <button class="market-btn" data-kind="primary" type="button">Save reminder</button>
</section>
```

Choose `pickle`, `berry`, `lemon` or `tomato` and `light` or `dark`. The stylesheet resolves its fonts relative to `foundations/market.css`. Use native labelled controls and test your integration for keyboard, screen reader and mobile use. Connect your own save and notification handlers.

## Edges on bright controls

Use `--market-action-edge` for both the outline and hard shadow of a primary action. On dark paper, mix 42% of the action colour into the paper colour in sRGB. This keeps at least 3:1 contrast against the face and the surface beneath it across all four themes. Use `--market-selection-edge` for the thin outline around a filled choice. Its dark-mode value is the same ink as the check or selected label. Leave the focus ring independent.
