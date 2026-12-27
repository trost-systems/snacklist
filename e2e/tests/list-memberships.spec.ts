import { expect, test } from './fixtures';
import { addItem, apiAs, createShoppingList, itemRow, newEmail, signUp, typeInto } from './helpers';

test('a second private list stays separate across reloads and does not change capture', async ({ page }) => {
  const email = newEmail('list-switch');
  await signUp(page, email);
  await createShoppingList(page, { name: 'Zuhause' });
  await addItem(page, 'Milch');
  await page.getByRole('button', { name: 'Zuhause', exact: true }).click();
  await page.getByRole('button', { name: /^Neue Liste/ }).click();
  await typeInto(page.getByRole('textbox', { name: 'Name der Liste' }), 'Reise');
  await page.getByRole('button', { name: 'Erstellen', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Reise', exact: true })).toBeVisible();
  await expect(itemRow(page, 'Milch')).toHaveCount(0);
  await addItem(page, 'Tee');
  await page.reload();
  await expect(itemRow(page, 'Tee')).toBeVisible();
  await expect(itemRow(page, 'Milch')).toHaveCount(0);

  const api = await apiAs(email);
  const { data: rows, error } = await api.rpc('my_shopping_lists');
  expect(error).toBeNull();
  expect(rows).toEqual(expect.arrayContaining([
    expect.objectContaining({ list_name: 'Zuhause', is_default: true, role: 'owner' }),
    expect.objectContaining({ list_name: 'Reise', is_default: false, role: 'owner' }),
  ]));
  const [home, trip] = rows as { id: string; list_id: string }[];
  if (!home || !trip) throw new Error('Expected both private lists');
  expect(home.id).not.toBe(trip.id);
  expect(home.list_id).not.toBe(trip.list_id);
  await page.getByRole('button', { name: 'Reise', exact: true }).click();
  await page.getByRole('button', { name: /^Zuhause/ }).first().click();
  await expect(itemRow(page, 'Milch')).toBeVisible();
  await expect(itemRow(page, 'Tee')).toHaveCount(0);
});
