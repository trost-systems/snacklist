import { expect, test } from './fixtures';
import { dragHandle, openStoreDetails, openStores, outline, sectionHeadings, sectionItems, setStore, storeOf, storeRow } from './catalog';
import {
  addSheet, addField, addItem, closeSheet, createInviteCode, enterItem, itemRow, joinWithCode, newEmail, openEdit,
  openTab, screenshot, signUp, signUpWithHousehold, chainStores, storeDivider, tick, typeInto, within,
} from './helpers';

test('STORE ORDERING: store sections follow the saved order and remember item assignments', async ({ page }) => {
  test.setTimeout(120_000);
  await signUpWithHousehold(page, newEmail('stores'), { stores: chainStores });
  for (const item of ['Brot', 'Äpfel', 'Milch', 'Hack', 'Zahnpasta', 'Klopapier', 'Chips', 'Pizza']) {
    await enterItem(page, item);
  }
  await expect(addField(page), 'the list does not take focus from the add field').toBeFocused();
  await closeSheet(page);
  await expect(itemRow(page, 'Pizza')).toBeVisible();
  await expect.poll(() => sectionItems(page, 'Ohne Laden')).toHaveLength(7);
  expect(await sectionHeadings(page, 'Ohne Laden')).toEqual([]);
  await expect.poll(() => storeOf(page, 'Zahnpasta'), { message: 'the add sheet\'s store guess puts a drugstore item in dm' })
    .toBe('dm');
  await expect(page.getByRole('checkbox', { name: 'Alle' }), 'no store filter chips').toHaveCount(0);

  for (const item of ['Brot', 'Äpfel', 'Milch', 'Hack', 'Pizza']) {
    await setStore(page, item, 'Lidl');
    await expect.poll(() => storeOf(page, item)).toBe('Lidl');
  }
  await setStore(page, 'Chips', 'Lidl');
  await expect.poll(async () => (await sectionItems(page, 'Lidl')).sort())
    .toEqual(['Brot', 'Äpfel', 'Milch', 'Hack', 'Chips', 'Pizza'].sort());
  expect(await sectionHeadings(page, 'Lidl')).toEqual([]);
  await page.mouse.move(0, 899);
  await screenshot(page, '05-store-lidl');

  for (const item of ['Äpfel', 'Brot', 'Hack', 'Milch']) {
    await setStore(page, item, 'EDEKA');
    await expect.poll(() => storeOf(page, item)).toBe('EDEKA');
  }
  await expect.poll(async () => (await sectionItems(page, 'EDEKA')).sort())
    .toEqual(['Äpfel', 'Brot', 'Hack', 'Milch'].sort());
  expect(await sectionHeadings(page, 'EDEKA')).toEqual([]);

  for (const item of ['Klopapier', 'Chips']) {
    await setStore(page, item, 'dm');
    await expect.poll(() => storeOf(page, item)).toBe('dm');
  }
  await expect.poll(async () => (await sectionItems(page, 'dm')).sort())
    .toEqual(['Zahnpasta', 'Chips', 'Klopapier'].sort());
  expect(await sectionHeadings(page, 'dm')).toEqual([]);
  await expect(storeDivider(page, 'Ohne Laden'), 'no store section once it is empty').toHaveCount(0);
  await page.mouse.move(0, 899);
  await screenshot(page, '06-store-dm');

  const stores = async () => (await outline(page)).map((section) => section.store);
  await expect.poll(stores).toEqual(['dm', 'Lidl', 'EDEKA']);
  await openStores(page);
  // Use the position menu for the saved order and a drag in the live sync case.
  await page.getByRole('button', { name: 'EDEKA verschieben', exact: true }).click();
  const [saved] = await Promise.all([
    page.waitForResponse((response) => response.request().method() === 'POST'
      && new URL(response.url()).pathname === '/rest/v1/rpc/reorder_stores'),
    page.getByRole('button', { name: 'Erster Stopp', exact: true }).click(),
  ]);
  expect(saved.ok(), 'the server took the new order').toBe(true);
  await screenshot(page, '07-store-order');
  await openTab(page, 'Liste');
  await expect.poll(stores).toEqual(['EDEKA', 'dm', 'Lidl']);
  await page.reload();
  await expect(addField(page)).toBeFocused();
  await expect.poll(stores, { message: 'the store order was saved' }).toEqual(['EDEKA', 'dm', 'Lidl']);

  await tick(page, 'Hack');
  await expect(itemRow(page, 'Hack')).toHaveCount(0);
  await addItem(page, 'Hack');
  await expect.poll(() => storeOf(page, 'Hack'), { message: 'bought at EDEKA last time, so added there' })
    .toBe('EDEKA');
  await typeInto(addField(page), 'Zahnpasta');
  await expect(addSheet(page).getByRole('checkbox', { name: /^Zahnpasta/ })).toBeVisible();
  await closeSheet(page);
  await tick(page, 'Zahnpasta');
  await addItem(page, 'Zahnpasta');
  await expect.poll(() => storeOf(page, 'Zahnpasta'), { message: 're-added, it is still a dm item' }).toBe('dm');
  await page.mouse.move(0, 899);
  await screenshot(page, '08-store-memory');
});

test('store order and name changes sync live to the other member', async ({ browser }) => {
  const peter = await (await browser.newContext()).newPage();
  const lea = await (await browser.newContext()).newPage();
  await signUpWithHousehold(peter, newEmail('peter-cat'), { stores: ['Supermarkt', 'Drogerie'] });
  await addItem(peter, 'Spülmittel');
  await addItem(peter, 'Brot');
  await expect(itemRow(peter, 'Brot')).toBeVisible();
  await setStore(peter, 'Spülmittel', 'Drogerie');
  await setStore(peter, 'Brot', 'Supermarkt');
  await expect.poll(() => storeOf(peter, 'Brot')).toBe('Supermarkt');
  const code = await createInviteCode(peter);
  await signUp(lea, newEmail('lea-cat'));
  await joinWithCode(lea, code);
  await expect(itemRow(lea, 'Spülmittel')).toBeVisible();
  const stores = async () => (await outline(lea)).map((section) => section.store);
  await expect.poll(stores).toEqual(['Supermarkt', 'Drogerie']);
  await openStores(peter);
  await dragHandle(peter, 'Drogerie verschieben', 'Supermarkt verschieben');
  await within(3_000, (timeout) => expect.poll(stores, { message: 'the store reorder reaches the second device', timeout })
    .toEqual(['Drogerie', 'Supermarkt']));
  await storeRow(peter, 'Drogerie').click();
  await peter.getByRole('button', { name: 'Drogerie Laden umbenennen' }).click();
  await typeInto(peter.getByRole('textbox', { name: 'Name des Ladens' }), 'Markt');
  await peter.keyboard.press('Enter');
  await within(3_000, (timeout) => expect.poll(() => storeOf(lea, 'Spülmittel'), { message: 'the rename reaches the second device', timeout })
    .toBe('Markt'));
  await screenshot(lea, '09-live-catalog-sync');
});

test('the list, item sheet and store details do not expose the retired category editor', async ({ page }) => {
  await signUpWithHousehold(page, newEmail('list-stores'), { stores: ['Supermarkt'] });
  await addItem(page, 'Windeln');
  await addItem(page, 'Bier');
  await expect(itemRow(page, 'Windeln')).toBeVisible();
  expect(await sectionHeadings(page, 'Ohne Laden')).toEqual([]);
  await openEdit(page, 'Windeln');
  await expect(page.getByRole('button', { name: /^Laden: / })).toBeVisible();
  await expect(page.getByRole('button', { name: /^Kategorie: / })).toHaveCount(0);
  await page.getByRole('button', { name: 'Abbrechen' }).click();
  await openStoreDetails(page, 'Supermarkt');
  await expect(page.getByRole('button', { name: 'Supermarkt Laden umbenennen' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Kategorie hinzufügen' })).toHaveCount(0);
  await expect(page.getByText(/ verschieben$/)).toHaveCount(0);
});
