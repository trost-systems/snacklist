# A small web kit for Snacklist

This is a design study. Open `market-kitchen-en.html` or `market-kitchen-de.html` directly. Try the oil suggestion. Check which shopper sees it, then use the checkbox and Undo. Both shoppers and the list share one tab. A reload clears the example.

Open `example.html` for the Saturday shop. Choose **Deutsch** or **English**, a list theme and a light or dark appearance. Keep the CSS files, `fonts/`, `logos/` and `art/` beside the example. If a browser blocks local files, use the single-file `market-controls-web.html` proof in the studio output folder.

1. Tap **Oat milk**, type “Barista” and press Enter. The note stays under the name. The box beside the carton checks off the purchase independently.
2. Switch **Remind me** off and on. The schedule becomes unavailable immediately, keeping any edits. Pick **On the day**, type **7** and choose **35**. The line under the switch still shows the saved Friday time.
3. Under **Next save**, choose **Fail once**. Press **Save** and watch the button. **Try again** keeps the draft and saves Saturday at 07:35. The failure option resets after one attempt.
4. Enter **24** and press Enter to see the hour error. **Cancel** restores the last saved schedule. Switch languages at any point to check that the note, day, time and feedback survive.

The reminder uses a fixed Saturday shopping day, a 24-hour clock and five-minute choices. The local example starts on Friday at 19:00. It never schedules a notification, asks for permission or contacts a service. Reload to reset.

The oat milk example uses `art/oat-milk.svg`. The ear of grain distinguishes it from the dairy carton. Use the same product ID on each surface. The two landing examples include the bilingual illustration library for trying your own words offline. Keep the written item name visible. If a photo is available, show the photo and open it with its own button. Any item shown or mentioned in a video needs a dedicated illustration, even with a photo.

## Build a new page

1. Keep `market.css` next to `fonts/`, including the licences. Load `controls.css` second. Type, spacing, shape, colour and timing come from the same definitions used for the Flutter studies. Use the role that describes the job, such as `--market-detail` for secondary text.
2. Scope the parts to a self-contained area. Put `data-market="whole"`, `data-theme` and `data-mode` on the same element. Use `pickle`, `berry`, `lemon` or `tomato` in `light` or `dark`. Two people can share one list and choose different themes.
3. Choose the most useful action, then give it the filled button. A normal button has an outline. Use `quiet` to back out, `danger` for a confirmed destructive action and `icon` for a named 48 px control. Use native buttons with `disabled` when unavailable. The primary button reserves its bottom edge.
4. Save the checkmark for a purchase. Put a label on each field. Wrap a native select with `<span class="market-select">` to preserve its touch height. Let an item name reopen and focus the editor and leave the checkbox on its own. Show save and error feedback in text. Keep a draft separate until Done, provide a way back and make changes to real lists undoable.
5. Tab through in both directions. Check the focus ring on the sign and on paper. Try reduced motion, large type, a 320 px viewport and the longest German labels. Keep touch targets at least 48 px square. Test any product integration separately with a screen reader and a real phone.

```html
<link rel="stylesheet" href="market.css">
<link rel="stylesheet" href="controls.css">
<section data-market="whole" data-theme="pickle" data-mode="light">
  <header class="market-sign">
    <strong class="market-type-item">Groceries</strong>
    <img alt="" src="art/pickle.svg">
  </header>
  <a class="market-btn" data-kind="primary" href="#example">Try the shared list</a>
</section>
```

Give each control enough space for its focus outline. Put the destination of the link on the same page. Use native links for navigation. Keep form actions on buttons.

## Add a preference

Put `market-form` on the element carrying the theme to opt into system colour pairs in forced-colour mode. Each `market-choice` covers the entire label with a native input. Keep the indicator last and hidden from assistive technology. The switch moves its thumb. The selected radio shows a dot. Both keep their meaning without colour.

```html
<form class="market-form" data-market="whole" data-theme="pickle" data-mode="light">
  <label class="market-choice">
    <input id="enabled" type="checkbox" role="switch" checked aria-controls="schedule">
    <span>Remind me</span>
    <span class="market-indicator" aria-hidden="true"></span>
  </label>
  <fieldset id="schedule">
    <legend class="market-type-section">When</legend>
    <label class="market-choice">
      <input type="radio" name="when" value="before" checked>
      <span>The day before</span>
      <span class="market-indicator" aria-hidden="true"></span>
    </label>
    <label class="market-choice">
      <input type="radio" name="when" value="today">
      <span>On the day</span>
      <span class="market-indicator" aria-hidden="true"></span>
    </label>
  </fieldset>
</form>
<script>
  const enabled = document.getElementById('enabled');
  const schedule = document.getElementById('schedule');
  function update() {
    schedule.disabled = !enabled.checked;
  }
  enabled.addEventListener('change', update);
  update();
</script>
```

Use Space for a switch and the arrow keys inside a group. Give each group its own radio name and legend. Tab enters at the selected option. On a Mac, Option-Tab can reach controls skipped by the browser’s default keyboard settings. Keep the full label a touch target. The optional `draggableSwitch` helper in `example.html` lets the user drag the track while keeping vertical scrolling available.

In the complete example, a short switch label stays constant and `aria-describedby` points to the saved time. The hour field points to its error while invalid. On a failed save, keep the draft, explain what happened and offer a retry. The example guards duplicate submissions while the form is busy and leaves the submit button focusable. In an integration, use the actual pending operation and its result in place of the simulated delay. Test on a phone and with a screen reader before release.

## Choose a mark

Use `logos/horizontal-full.svg` on light paper at 160 px or wider. Use `horizontal-small-full.svg` from 116 to 159 px. For less space use the apple from the main Sprig kit. Leave a quarter of the apple width free on all sides. Choose `reverse` for dark paper and `ink` for one-colour reproduction. Keep the approved outlines intact. The art folder includes the four runners, a milk carton and the kitchen scene.

## What stays in review

These pages have no real account, analytics, list requests or signup. Keep live navigation, consent, language routing, accessibility, service availability, Premium wording and release controls intact in any later production work. Recheck each product promise in the target account and locale before publishing.
