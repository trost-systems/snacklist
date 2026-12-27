import { expect, test, type Page } from './fixtures';
import {
  addField, addSheet, editField, editSheet, expectFieldValue, fakeCollector, holdFrames, itemName, itemRow, newEmail, nextFrames, screenshot, settledBox, swipeLeft,
} from './helpers';
import { householdWithItems, signIn, watchBuild } from './web-build';

// Job 28, in WebKit as an iPhone (the `iphone` project). Peter had to tap the add field twice in
// Safari before the keyboard opened. iOS opens the keyboard only for a focus that happens while
// the tap is being handled, and closes it on blur. So one tap must focus the field's DOM input
// either natively or from inside the tap's own events, and nothing may blur or refocus it later.

type FocusEntry = { at: number; what: string; target: string; during: string; already?: boolean | undefined };

/** Logs every focus change of the page from now on, and every focus()/blur() call, with the event being handled. */
async function logFocus(page: Page): Promise<void> {
  await page.evaluate(() => {
    const log: FocusEntry[] = [];
    (window as unknown as { focusLog: FocusEntry[] }).focusLog = log;
    const name = (el: EventTarget | null) => el instanceof HTMLElement
      ? `${el.tagName.toLowerCase()}${el.dataset.semanticsRole ? `[${el.dataset.semanticsRole}]` : ''}`
      : String(el);
    const add = (what: string, target: EventTarget | null, during: string | undefined, already?: boolean) =>
      log.push({ at: Math.round(performance.now()), what, target: name(target), during: during ?? globalThis.event?.type ?? 'none', already });
    for (const type of ['touchstart', 'touchend', 'click', 'focusin', 'focusout']) {
      document.addEventListener(type, (event) => add(type, event.target, type), true);
    }
    for (const method of ['focus', 'blur'] as const) {
      const original = HTMLElement.prototype[method];
      HTMLElement.prototype[method] = function (this: HTMLElement, ...args: [FocusOptions?]) {
        add(`${method}()`, this, undefined, document.activeElement === this);
        return original.apply(this, args);
      };
    }
  });
}

const format = (log: FocusEntry[]) =>
  log.map((e) => `  ${e.at} ${e.what} ${e.target} during ${e.during}${e.already ? ' (already focused)' : ''}`).join('\n');

const focusLog = (page: Page) => page.evaluate(() => (window as unknown as { focusLog: FocusEntry[] }).focusLog);

const gestureEvents = new Set(['touchstart', 'touchend', 'pointerdown', 'pointerup', 'mousedown', 'mouseup', 'click']);

const isInput = (e: FocusEntry) => /^(input|textarea)/.test(e.target);

/**
 * A focus() that moved the focus outside a tap: iOS shows no keyboard for it. The engine calls
 * focus() again on the input it already focused when it places it, a no-op (no focus change, no
 * keyboard change), so only a call that moves the focus counts.
 */
const focusOutsideTap = (log: FocusEntry[]) =>
  log.filter((e) => isInput(e) && e.what === 'focus()' && !e.already && !gestureEvents.has(e.during));

/**
 * Taps the add field once and checks it took the focus for the keyboard, with the log as the
 * reason: the input is focused during the tap (natively, or by focus() in the tap's events; a
 * tap that refocuses an input brings the keyboard back on iOS), nothing moves the focus later,
 * and nothing blurs it.
 */
async function tapFieldOnce(page: Page, text: string): Promise<void> {
  await logFocus(page);
  await addField(page).tap();
  await nextFrames(page);
  // Observe deferred focus changes, including the engine's blur after a frame.
  await page.waitForTimeout(500);
  await nextFrames(page);
  const log = await focusLog(page);
  const report = `focus log after one tap:\n${format(log)}`;
  console.log(report);

  await expect(addField(page), report).toBeFocused();
  expect(log.filter((e) => isInput(e) && (e.what === 'focusin' || (e.what === 'focus()' && gestureEvents.has(e.during)))),
    `the tap did not focus the input\n${report}`).not.toEqual([]);
  expect(focusOutsideTap(log), `the input was focused outside the tap, so iOS shows no keyboard\n${report}`).toEqual([]);
  expect(log.filter((e) => isInput(e) && (e.what === 'focusout' || e.what === 'blur()')), `the input lost focus after the tap, which closes the keyboard\n${report}`)
    .toEqual([]);

  // Typing right away reaches the app: no second tap.
  await page.keyboard.insertText(text);
  await expect(addSheet(page).getByRole('button', { name: new RegExp(`^${text}, Wie getippt(,|$)`) })).toBeVisible();
  await expect(addField(page)).toHaveValue(text);
}

// Playwright's iPhone profile sets the user agent, but navigator.platform stays the host's
// ("Linux x86_64" on CI), and Flutter takes the OS from the platform: it would run its Linux
// text input and autofocus the field like on a desktop. Safari on an iPhone says "iPhone".
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(Navigator.prototype, 'platform', { get: () => 'iPhone' });
  });
});

test('one tap on the add field opens the sheet with the field focused for the keyboard', async ({ page }) => {
  const email = newEmail('iphone');
  await householdWithItems(email, ['Brot']);
  const loaded = watchBuild(page);
  await page.goto('/login');
  await signIn(page, email);
  expect(await page.evaluate(() => navigator.platform)).toBe('iPhone');
  // Job 201: WebKit (Safari, every iOS browser) is on the wasm allow list.
  expect(loaded()).toEqual(['wasm']);
  await expect(addField(page), 'phones get the keyboard only when asked').not.toBeFocused();

  await tapFieldOnce(page, 'Milch');
  await screenshot(page, '28-iphone-one-tap');

  // Closed with the sheet's button, the field again takes one tap.
  await page.keyboard.press('ControlOrMeta+a');
  await page.keyboard.press('Backspace');
  await addSheet(page).getByRole('button', { name: 'Schließen' }).tap();
  await expect(addSheet(page)).toHaveCount(0);
  await expect(addField(page)).not.toBeFocused();
  await tapFieldOnce(page, 'Milch');
});

test('after a tapped suggestion one tap on the field brings the keyboard back', async ({ page }) => {
  const email = newEmail('iphone-pick');
  await householdWithItems(email, ['Brot']);
  await page.goto('/login');
  await signIn(page, email);
  await tapFieldOnce(page, 'Milch');

  // Takes "Milch" from the sheet with a tap, as on the phone. The tap blurs the input, which puts
  // the keyboard away. The field keeps Flutter's focus for the next item, and the engine focuses
  // the input again on its next semantics update, outside the tap: no keyboard until the next
  // tap on the field, which must bring it back by itself (DECISIONS job 28, 6).
  await logFocus(page);
  await addSheet(page).getByRole('button', { name: /^Milch, Wie getippt(,|$)/ }).tap();
  await expect(addSheet(page).getByText(/^✓ Hinzugefügt: Milch\b/)).toBeVisible();
  await page.waitForTimeout(500);
  console.log(`focus log after tapping a suggestion:\n${format(await focusLog(page))}`);
  await screenshot(page, '28-iphone-after-pick');

  await tapFieldOnce(page, 'Eier');
});

test('Market: after changing the quantity, one tap lets the next name reach suggestions', async ({ page }) => {
  await fakeCollector(page.context(), {
    flags: {
      'market-quick-add': true,
      'add-feedback-list': true,
      'add-sheet-compact': true,
      'add-match-rows': true,
      'add-ae2-list-peeks': true,
    },
  });
  const email = newEmail('iphone-market');
  await householdWithItems(email, ['Brot']);
  await page.goto('/login');
  await signIn(page, email);
  await tapFieldOnce(page, 'Milch');
  const sheet = addSheet(page);
  const close = sheet.getByRole('button', { name: 'Vorschläge schließen' });
  await expect(close).toBeVisible();
  await sheet.getByRole('button', { name: /^Milch, Wie getippt(,|$)/ }).tap();
  const more = sheet.getByRole('button', { name: 'Eins mehr' });
  await settledBox(more);
  // Reproduce a slow frame while the browser's timers keep running. A
  // timer-only refocus used to skip the frame that disconnects the editor.
  const release = await holdFrames(page);
  await more.tap();
  await page.waitForTimeout(175);
  expect(await release(), 'the stepper requested a frame').toBeGreaterThan(0);
  await expect(itemRow(page, 'Milch')).toHaveAccessibleName(/2/);
  // Let the stepper's editor reconnect before measuring the next gesture.
  await expect(addField(page)).toBeFocused();

  // The DOM input could take focus and contain “Eier” while Flutter still
  // showed the milk controls. tapFieldOnce checks the new suggestion too.
  await tapFieldOnce(page, 'Eier');
  await close.tap();
  await expect(sheet).toHaveCount(0);
  await expect(itemRow(page, 'Milch')).toHaveCount(1);
  await expect(itemRow(page, 'Eier')).toHaveCount(0);
});

test('a finger swipe across a row opens nothing and moves nothing; the name edits; Abbrechen in it closes', async ({ page }) => {
  const email = newEmail('iphone-hold');
  await householdWithItems(email, ['Zahnpasta', 'Brot']);
  await page.goto('/login');
  await signIn(page, email);
  const row = itemName(page, 'Zahnpasta');
  const before = await settledBox(row);

  // Lifted after the engine's 200 ms click window, so it is a drag, not a tap that ticks.
  await swipeLeft(page, row, { pause: 300, onMove: () => screenshot(page, '78-iphone-swipe-mid') });
  await page.waitForTimeout(500);
  await expect(editSheet(page), 'a finger swipe opens nothing').toHaveCount(0);
  await expect(row, 'and ticks nothing').toBeVisible();
  expect((await row.boundingBox())?.x, 'and the row stayed put').toBe(before.x);

  await row.tap();
  await expect(editSheet(page), 'tapping the name opens edit').toBeVisible();
  await expectFieldValue(editField(page, 'Bezeichnung'), 'Zahnpasta');
  await editSheet(page).getByRole('button', { name: 'Abbrechen' }).tap();
  await expect(editSheet(page), 'Abbrechen closes the sheet').toHaveCount(0);
  await expect(itemRow(page, 'Zahnpasta'), 'and keeps the item').toBeVisible();
  await expect(itemRow(page, 'Brot')).toBeVisible();
});
