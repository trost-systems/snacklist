// A signed-out draft stays on this device until sign-in, then becomes a private list.
import { expect, type Locator, type Page, test } from './fixtures';
import {
  addField, addNeed, adminClient, apiAs, firstOf, itemRow, must, newEmail,
  onboardingChip, openEmailSignIn, password, screenshot, typeInto,
} from './helpers';

const phone = { width: 390, height: 844 };

async function userIdOf(email: string): Promise<string | undefined> {
  const { data, error } = await adminClient().auth.admin.listUsers({ perPage: 1000 });
  if (error) throw error;
  return data.users.find((u) => u.email === email)?.id;
}

async function listsCreatedBy(userId: string) {
  const { data, error } = await adminClient().from('lists').select('id, name, household_id')
    .eq('created_by', userId);
  if (error) throw error;
  return data as { id: string; name: string; household_id: string }[];
}

async function listOf(household: string) {
  const { data, error } = await adminClient().from('items').select('name, quantity, category_id')
    .eq('household_id', household).eq('status', 'active').order('name');
  if (error) throw error;
  return data as { name: string; quantity: string | null; category_id: string | null }[];
}

/** „Schritt N von 6“: one labelled node on the web. */
const progress = (page: Page, step: number): Locator => {
  const label = `Schritt ${step} von 6`;
  return page.getByLabel(label, { exact: true }).or(page.getByText(label, { exact: true })).first();
};

/** The first screen's „Los geht's“, then the usage question declined (a fresh browser has not answered). */
async function letsGo(page: Page): Promise<void> {
  await page.goto('/');
  await expect(page).toHaveURL(/\/start$/);
  await page.getByRole('button', { name: "Los geht's", exact: true }).click();
  await expect(page).toHaveURL(/\/start\/usage$/);
  await expect(progress(page, 1)).toBeAttached();
  const decline = page.getByRole('button', { name: 'Nicht erlauben', exact: true });
  const size = must(page.viewportSize(), 'viewport');
  await page.mouse.move(size.width / 2, size.height / 2);
  await expect(async () => {
    if (!(await decline.isVisible())) await page.mouse.wheel(0, 400);
    await expect(decline).toBeVisible({ timeout: 500 });
  }).toPass();
  await decline.click();
  await expect(page).toHaveURL(/\/start\/who$/);
}

const next = (page: Page): Locator => page.getByRole('button', { name: 'Weiter', exact: true });
const skip = (page: Page): Locator => page.getByRole('button', { name: 'Überspringen', exact: true });

/** The X on a step, then one of its dialog's answers. */
async function leave(page: Page, choice: 'Stattdessen anmelden' | 'Fortschritt verwerfen'): Promise<void> {
  await page.getByRole('button', { name: 'Einrichtung verlassen' }).click();
  await page.getByRole('button', { name: choice, exact: true }).click();
}

test('signed out: the questions first, kept across a reload, then the account; a private list is created from the draft', async ({ browser }) => {
  const page = await (await browser.newContext({ viewport: phone })).newPage();
  const email = newEmail('guided');
  await page.goto('/');
  await expect(page).toHaveURL(/\/start$/);
  await expect(page.getByRole('button', { name: 'Ich habe schon ein Konto', exact: true })).toBeVisible();
  await screenshot(page, '168b-01-start');

  await letsGo(page);
  await expect(progress(page, 2)).toBeAttached();
  await screenshot(page, '168b-02-choice');
  await page.getByRole('button', { name: 'Neue Liste', exact: true }).click();

  await expect(page).toHaveURL(/\/start\/name$/);
  await expect(page.getByRole('textbox', { name: 'Name der Liste' })).toBeVisible();
  await next(page).click();

  await expect(page).toHaveURL(/\/start\/stores$/);
  await onboardingChip(page, 'Lidl').click();
  await page.getByRole('button', { name: 'Eigenen Laden hinzufügen' }).click();
  await typeInto(page.getByRole('textbox', { name: 'Name des Ladens' }), 'Wochenmarkt');
  await page.keyboard.press('Enter');
  await expect(onboardingChip(page, 'Wochenmarkt')).toBeChecked();
  await expect(onboardingChip(page, 'Lidl')).toBeChecked();

  // The draft is on the device: a reload resumes here with the picks.
  await page.reload();
  await expect(page).toHaveURL(/\/start\/stores$/);
  await expect(onboardingChip(page, 'Lidl')).toBeChecked();
  await expect(onboardingChip(page, 'Wochenmarkt')).toBeChecked();
  await expect(onboardingChip(page, 'EDEKA')).not.toBeChecked();
  await next(page).click();

  await expect(page).toHaveURL(/\/start\/need$/);
  await onboardingChip(page, 'Milch').click();
  await addNeed(page, '2 Gurken');
  await screenshot(page, '168b-03-need');
  await page.getByRole('button', { name: 'Weiter mit 2 Artikeln', exact: true }).click();

  await expect(page).toHaveURL(/\/start\/account$/);
  await expect(progress(page, 6)).toBeAttached();
  expect(await userIdOf(email), 'no account, so no list, before the sign-up').toBeUndefined();
  await openEmailSignIn(page);
  await screenshot(page, '168b-04-account');
  await typeInto(page.getByRole('textbox', { name: 'E-Mail' }), email);
  await typeInto(page.getByRole('textbox', { name: 'Passwort' }), password);
  await page.getByRole('button', { name: 'Registrieren' }).click();

  await expect(addField(page)).toBeVisible({ timeout: 20_000 });
  await expect(itemRow(page, 'Gurken')).toBeVisible();
  await expect(itemRow(page, 'Milch')).toBeVisible();
  const userId = must(await userIdOf(email), 'the new user');
  const list = firstOf(await listsCreatedBy(userId), 'list');
  expect(list.name).toBe('Einkaufsliste');
  const admin = adminClient();
  const { data: stores } = await admin.from('stores').select('name').eq('household_id', list.household_id).order('sort_order');
  expect((stores as { name: string }[]).map((s) => s.name), 'in the order picked').toEqual(['Lidl', 'Wochenmarkt']);
  const items = await listOf(list.household_id);
  expect(items.map((i) => [i.name, i.quantity])).toEqual([['Gurken', '2'], ['Milch', null]]);
  for (const item of items) expect(item.category_id, `${item.name} has a category`).not.toBeNull();
  const { data: members } = await admin.from('household_members').select('user_id').eq('household_id', list.household_id);
  expect((members as { user_id: string }[]).map((m) => m.user_id), 'the user is its only member').toEqual([userId]);
});

test('the X: sign in instead keeps the draft for later; discard starts over with nothing kept', async ({ browser }) => {
  const page = await (await browser.newContext({ viewport: phone })).newPage();
  await letsGo(page);
  await page.getByRole('button', { name: 'Neue Liste', exact: true }).click();
  await expect(page).toHaveURL(/\/start\/name$/);
  await next(page).click();
  await expect(page).toHaveURL(/\/start\/stores$/);

  await leave(page, 'Stattdessen anmelden');
  await expect(page).toHaveURL(/\/login$/);
  await page.getByRole('button', { name: "Neu bei Snacklist? Los geht's", exact: true }).click();
  await expect(page, 'the draft resumes').toHaveURL(/\/start\/stores$/);

  await leave(page, 'Fortschritt verwerfen');
  await expect(page).toHaveURL(/\/start$/);
  await page.reload();
  await expect(page, 'nothing kept on the device').toHaveURL(/\/start$/);
  await page.getByRole('button', { name: "Los geht's", exact: true }).click();
  // Usage stays answered (that is the install's choice, not the draft's).
  await expect(page).toHaveURL(/\/start\/who$/);
  await expect(page.getByRole('button', { name: 'Neue Liste', exact: true })).toBeVisible();
});

test('a private draft stays separate from an existing list after sign in', async ({ browser }) => {
  const email = newEmail('guided-existing');
  const { error } = await adminClient().auth.admin.createUser({ email, password, email_confirm: true });
  if (error) throw error;
  const { data: created, error: createError } = await (await apiAs(email)).rpc('create_independent_list', { p_request_id: crypto.randomUUID(), p_name: 'Familie Trost' });
  if (createError) throw createError;
  const household = created as string;

  const page = await (await browser.newContext({ viewport: phone })).newPage();
  await letsGo(page);
  await page.getByRole('button', { name: 'Neue Liste', exact: true }).click();
  await next(page).click();
  await skip(page).click();
  await expect(page).toHaveURL(/\/start\/need$/);
  await onboardingChip(page, 'Brot').click();
  await addNeed(page, 'Kaffee');
  await page.getByRole('button', { name: 'Weiter mit 2 Artikeln', exact: true }).click();
  await expect(page).toHaveURL(/\/start\/account$/);
  // The account step offers only „Registrieren“. An existing account signs in
  // from the leave dialog, which keeps the draft.
  await leave(page, 'Stattdessen anmelden');
  await expect(page).toHaveURL(/\/login$/);
  await openEmailSignIn(page);
  await typeInto(page.getByRole('textbox', { name: 'E-Mail' }), email);
  await typeInto(page.getByRole('textbox', { name: 'Passwort' }), password);
  await page.getByRole('button', { name: 'Anmelden', exact: true }).click();

  await expect(page).toHaveURL(/\/$/, { timeout: 20_000 });
  await expect(itemRow(page, 'Brot')).toBeVisible();
  await expect(itemRow(page, 'Kaffee')).toBeVisible();
  expect(await listOf(household), 'the previous list stays untouched').toEqual([]);
  const lists = await listsCreatedBy(must(await userIdOf(email), 'user'));
  expect(lists).toHaveLength(2);
  const added = must(lists.find((l) => l.household_id !== household), 'new private list');
  expect((await listOf(added.household_id)).map((i) => i.name)).toEqual(['Brot', 'Kaffee']);
});
