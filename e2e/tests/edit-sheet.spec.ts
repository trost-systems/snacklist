import { devices, expect, test, type Locator, type Page } from './fixtures';
import {
  addItem, apiAs, boxOf, editField, editSheet, expectFieldValue, finger, itemName, itemRow, must, newEmail, nextFrames, openEdit,
  pickInSheet, saveEdit, screenshot, signUpWithHousehold, typeInto, within,
} from './helpers';
import { householdWithItems, signIn } from './web-build';

type Row = Record<string, unknown>;

async function rowOf(email: string, name: string): Promise<Row> {
  const { data, error } = await (await apiAs(email)).from('items').select('*').eq('name', name).single();
  if (error) throw error;
  return data;
}

async function box(locator: Locator) {
  const b = await locator.boundingBox();
  if (!b) throw new Error('not on screen');
  return { top: b.y, bottom: b.y + b.height, height: b.height };
}

/**
 * The sheet hugs its content: its top sits just above the Bezeichnung field, its bottom just below Fertig.
 * Measured once the sheet holds still: it slides in and grows as a chip folds out, and boxes read a frame apart
 * during that disagree by up to the distance it moved.
 */
async function expectHugsContent(page: Page, why: string): Promise<void> {
  await expect.poll(async () => {
    const a = await box(editSheet(page));
    await nextFrames(page);
    const b = await box(editSheet(page));
    return Math.abs(a.top - b.top) + Math.abs(a.height - b.height);
  }, { message: `${why}: the sheet stops moving` }).toBeLessThan(0.5);
  const sheet = await box(editSheet(page));
  const name = await box(editField(page, 'Bezeichnung'));
  const done = await box(editSheet(page).getByRole('button', { name: 'Fertig' }));
  const viewport = must(page.viewportSize(), 'viewport');
  // Above the field's hex: the 16 px handle strip and 8 px, then its label (job 148: above the hex, named into
  // the field, so outside its box); 47 px measured.
  expect(name.top - sheet.top, `${why}: no dead area above the fields`).toBeLessThanOrEqual(56);
  expect(name.top - sheet.top).toBeGreaterThanOrEqual(40);
  // Below Fertig: 16 px.
  expect(sheet.bottom - done.bottom, `${why}: no dead area below the buttons`).toBeLessThanOrEqual(24);
  expect(sheet.bottom - done.bottom).toBeGreaterThanOrEqual(12);
  expect(Math.abs(sheet.bottom - viewport.height), `${why}: the sheet sits on the bottom edge`).toBeLessThanOrEqual(2);
}

test('edit: right click opens prefilled fields; Fertig writes only what changed', async ({ page }) => {
  const email = newEmail('edit');
  await signUpWithHousehold(page, email);
  await addItem(page, 'Milch');
  await expect(page.getByText('Wird einsortiert')).toHaveCount(0);
  const before = await rowOf(email, 'Milch');

  await openEdit(page, 'Milch');
  await expectFieldValue(editField(page, 'Bezeichnung'), 'Milch');
  await expectFieldValue(editField(page, 'Marke'), '');
  await expectFieldValue(editField(page, 'Menge'), '');
  await expectFieldValue(editField(page, 'Eigenschaften'), '');
  await expect(editSheet(page).getByRole('button', { name: 'Laden: Ohne Laden' })).toBeVisible();
  await expect(editSheet(page).getByRole('button', { name: 'Kategorie: Kühlregal' })).toBeVisible();
  await expectHugsContent(page, 'opened');

  await typeInto(editField(page, 'Marke'), 'Weihenstephan');
  await editSheet(page).getByRole('button', { name: 'Eins mehr' }).click();
  // Job 122: a stepper's tooltip moved the sheet's DOM as it closed, and the first click into Menge
  // lost its focus (expectFieldValue's retry hid it, at 10 s a time).
  await editField(page, 'Menge').click();
  await within(2_000, (timeout) =>
    expect(editField(page, 'Menge'), 'a click into Menge right after a stepper focuses it').toBeFocused({ timeout }));
  await expectFieldValue(editField(page, 'Menge'), '2');
  await editSheet(page).getByRole('button', { name: 'Eins mehr' }).click();
  await editSheet(page).getByRole('button', { name: 'Eins weniger' }).click();
  await expectFieldValue(editField(page, 'Menge'), '2');
  await screenshot(page, 'edit-01-sheet');
  await saveEdit(page);

  await expect(itemRow(page, 'Milch'), 'the row shows brand and quantity').toHaveAccessibleName('Milch Weihenstephan 2');
  await page.reload();
  await expect(itemRow(page, 'Milch'), 'after a reload too').toHaveAccessibleName('Milch Weihenstephan 2');

  const after = await rowOf(email, 'Milch');
  const changed = Object.keys(after).filter((k) => JSON.stringify(after[k]) !== JSON.stringify(before[k])).sort();
  expect(changed, 'only Marke, Menge and the timestamp changed').toEqual(['brand', 'quantity', 'updated_at']);
  expect(after.brand).toBe('Weihenstephan');
  expect(after.quantity).toBe('2');
});

test('edit: the sheet is as tall as its content, also with a chip folded out', async ({ page }) => {
  await signUpWithHousehold(page, newEmail('edit-size'));
  await addItem(page, 'Glutenfreie Dinkel-Vollkorn-Toastbrötchen mit Sonnenblumenkernen');
  await openEdit(page, 'Glutenfreie Dinkel-Vollkorn-Toastbrötchen mit Sonnenblumenkernen');
  await expectHugsContent(page, 'closed chips');
  for (const name of [/^Laden: /, /^Kategorie: /, /^Abbrechen$/, /^Eins mehr$/]) {
    expect((await box(editSheet(page).getByRole('button', { name }))).height, `${name} is a 44 px target`)
      .toBeGreaterThanOrEqual(44);
  }
  expect((await box(editSheet(page).getByRole('button', { name: 'Fertig' }))).height).toBeGreaterThanOrEqual(52);
  const closed = await box(editSheet(page));
  expect(closed.height, 'well under the screen: no fixed fraction').toBeLessThan(must(page.viewportSize(), 'viewport').height * 0.7);

  await editSheet(page).getByRole('button', { name: /^Kategorie: / }).click();
  const option = editSheet(page).getByRole('button', { name: 'Getränke', exact: true });
  await expect(option).toBeVisible();
  await expect.poll(async () => (await box(editSheet(page))).height, { message: 'it grows by the options' })
    .toBeGreaterThan(closed.height + 40);
  await expectHugsContent(page, 'category chip open');
  await screenshot(page, 'edit-02-category-open');
  await option.click();
  await expect(editSheet(page).getByRole('button', { name: 'Kategorie: Getränke' })).toBeVisible();
  await expect.poll(async () => (await box(editSheet(page))).height, { message: 'and shrinks back' })
    .toBeLessThan(closed.height + 2);
  await saveEdit(page);
});

test('edit: the name opens the sheet on release; Abbrechen drops a picked store', async ({ page }) => {
  const email = newEmail('edit-hold');
  await signUpWithHousehold(page, email, { stores: ['Drogerie'] });
  await addItem(page, 'Zahnpasta');
  await expect(page.getByText('Wird einsortiert')).toHaveCount(0);
  await expect(itemRow(page, 'Zahnpasta')).toBeVisible();
  const before = await rowOf(email, 'Zahnpasta');
  expect(before.store_id, 'a new household routes nothing to a store yet').toBeNull();
  const row = await boxOf(itemName(page, 'Zahnpasta'));

  await page.mouse.move(row.x + row.width / 2, row.y + row.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(450);
  await expect(editSheet(page), 'no timed edit').toHaveCount(0);
  await page.mouse.up();
  await expect(editSheet(page), 'release opens edit').toBeVisible();
  await expectFieldValue(editField(page, 'Bezeichnung'), 'Zahnpasta');

  await pickInSheet(page, 'Laden', 'Drogerie');
  await editSheet(page).getByRole('button', { name: 'Abbrechen' }).click();
  await expect(editSheet(page)).toHaveCount(0);
  await expect(itemRow(page, 'Zahnpasta'), 'Abbrechen keeps the item').toBeVisible();
  await page.waitForTimeout(1_000);
  expect(await rowOf(email, 'Zahnpasta'), 'nothing was written').toEqual(before);
  await openEdit(page, 'Zahnpasta');
  await expect(editSheet(page).getByRole('button', { name: 'Laden: Ohne Laden' }), 'the pick was dropped').toBeVisible();
});

test('edit: Abbrechen and an unchanged Fertig write nothing', async ({ page }) => {
  const email = newEmail('edit-nochange');
  await signUpWithHousehold(page, email);
  await addItem(page, 'Brot');
  await expect(page.getByText('Wird einsortiert')).toHaveCount(0);
  const before = await rowOf(email, 'Brot');
  await openEdit(page, 'Brot');
  await typeInto(editField(page, 'Marke'), 'Harry');
  await editSheet(page).getByRole('button', { name: 'Abbrechen' }).click();
  await expect(editSheet(page)).toHaveCount(0);
  await openEdit(page, 'Brot');
  await expectFieldValue(editField(page, 'Marke'), '');
  await saveEdit(page);
  await page.waitForTimeout(1_000);
  expect(await rowOf(email, 'Brot'), 'nothing was written').toEqual(before);
});

// Touch events in Chrome on Android. WebKit is covered in iphone.spec.ts.
test.describe('on a phone browser', () => {
  const { viewport, deviceScaleFactor, userAgent } = devices['Pixel 7'];
  test.use({ viewport, deviceScaleFactor, userAgent, isMobile: true, hasTouch: true });

  test('edit: tap a name to edit, drag a checkbox to scroll, tap a checkbox to tick', async ({ page }) => {
    const email = newEmail('hold-phone');
    await householdWithItems(email, ['Zahnpasta', 'Milch', 'Brot'], { stores: ['Supermarkt'] });
    await page.goto('/login');
    await signIn(page, email);
    const row = itemRow(page, 'Zahnpasta');
    const before = await boxOf(row);

    expect(before.width).toBeGreaterThanOrEqual(48);
    expect(before.height).toBeGreaterThanOrEqual(48);
    await itemName(page, 'Zahnpasta').tap();
    await expect(editSheet(page), 'the name opens edit').toBeVisible();
    await expectFieldValue(editField(page, 'Bezeichnung'), 'Zahnpasta');
    await screenshot(page, 'phone-name-edit-sheet');
    await editSheet(page).getByRole('button', { name: 'Abbrechen' }).tap();
    await expect(editSheet(page)).toHaveCount(0);

    const mid = { x: before.x + before.width / 2, y: before.y + before.height / 2 };
    await finger(page, [mid, { x: mid.x, y: mid.y + 75 }], { hold: 450, steps: 6, pause: 300 });
    await expect(editSheet(page), 'a drag never edits').toHaveCount(0);
    await expect(row, 'a drag never buys the item').toBeVisible();

    await itemName(page, 'Milch').tap();
    await editSheet(page).getByRole('button', { name: /^Laden: / }).tap();
    await editSheet(page).getByRole('button', { name: 'Supermarkt', exact: true }).tap();
    await editSheet(page).getByRole('button', { name: 'Fertig' }).tap();
    await expect(editSheet(page)).toHaveCount(0);
    await expect.poll(async () => (await rowOf(email, 'Milch')).store_id, { message: 'moved to Supermarkt' }).not.toBeNull();

    await itemRow(page, 'Brot').tap();
    await expect(itemRow(page, 'Brot'), 'ticked').toHaveCount(0);
    // The row can be gone before the server has the write (tickSaved in helpers.ts): wait for it, then reload.
    await expect.poll(async () => (await rowOf(email, 'Brot')).status, { message: 'the server took the tick' }).toBe('bought');
    await page.reload();
    await expect(itemRow(page, 'Milch'), 'the list loaded').toBeVisible({ timeout: 30_000 });
    await expect(itemRow(page, 'Zahnpasta'), 'untouched').toBeVisible();
    await expect(itemRow(page, 'Brot'), 'ticked on the server').toHaveCount(0);
  });
});
