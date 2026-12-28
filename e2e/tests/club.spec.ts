// Independent lists, claims, approval and realtime privacy.
import { type Browser, expect, type Locator, type Page, test } from './fixtures';
import {
  addField, addItem, adminClient, apiAs, confirmJoin, createShoppingList, editSheet, firstOf, householdChip, invitePath, itemRow,
  must, newEmail, openEdit, password, saveEdit, screenshot, signUp, signUpWithHousehold, tick,
  typeInto, wheelTo,
} from './helpers';


const phone = { width: 390, height: 844 };
const escape = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

async function newPage(browser: Browser, options: Parameters<Browser['newContext']>[0] = {}): Promise<Page> {
  return (await browser.newContext({ viewport: phone, ...options })).newPage();
}

const snack = (page: Page, text: string): Locator => page.locator('[id^="flt-semantic-node-"]').getByText(text, { exact: true });
/** [text] as its own node, or inside a group's accessible name (Flutter web merges a card's texts). */
const shown = (page: Page, text: string): Locator =>
  page.getByText(text, { exact: true }).or(page.getByRole('group', { name: new RegExp(escape(text)) })).first();

async function userIdOf(email: string): Promise<string> {
  const { data } = await (await apiAs(email)).auth.getUser();
  return must(data.user, `user ${email}`).id;
}

async function nameUser(email: string, name: string): Promise<void> {
  const { error } = await adminClient().from('profiles').update({ 'display_name': name }).eq('id', await userIdOf(email));
  if (error) throw error;
}

/** Names a new list in the open "Neue Liste" dialog and creates it. */
async function householdOf(email: string): Promise<string> {
  const { data, error } = await (await apiAs(email)).rpc('my_shopping_lists');
  if (error) throw error;
  return firstOf(data as { id: string }[], 'household').id;
}

async function serverUser(tag: string, household = 'Verein Grün') {
  const email = newEmail(tag);
  const { error } = await adminClient().auth.admin.createUser({ email, password, email_confirm: true });
  if (error) throw error;
  const api = await apiAs(email);
  const { data, error: createError } = await api.rpc('create_independent_list', {
    p_request_id: crypto.randomUUID(), p_name: household,
  });
  if (createError) throw createError;
  return { email, api, household: data as string };
}

test('a claim\'s or a list\'s end names no person to another household (realtime deletes skip RLS)', async () => {
  const lea = await serverUser('club-rt-lea');
  const eve = await serverUser('club-rt-eve', 'Eves WG');
  const leaId = await userIdOf(lea.email);
  const deleted: { table: string; old: Record<string, unknown> }[] = [];
  const channel = eve.api.channel('club-deletes');
  for (const table of ['item_claims', 'lists', 'join_requests']) {
    channel.on('postgres_changes', { event: 'DELETE', schema: 'public', table }, (p) => deleted.push({ table, old: p.old }));
  }
  // Joined is not listening yet: the Postgres listener reports itself as a system event.
  await new Promise<void>((resolve) => {
    channel.on('system', {}, (p: { extension?: string; status?: string }) => {
      if (p.extension === 'postgres_changes' && p.status === 'ok') resolve();
    }).subscribe();
  });

  const { data: items, error } = await lea.api.rpc('add_item', { p_household: lea.household, p_text: 'Kuchen' });
  if (error) throw error;
  const item = firstOf(items as { id: string }[], 'item').id;
  expect((await lea.api.rpc('claim_item', { p_item: item, p_quantity: '2' })).error).toBeNull();
  expect((await lea.api.rpc('unclaim_item', { p_item: item })).error).toBeNull();
  const { data: list, error: createError } = await lea.api.rpc('create_independent_list', {
    p_request_id: crypto.randomUUID(), p_name: 'Sommerfest',
  });
  if (createError) throw createError;
  expect((await lea.api.rpc('leave_shopping_list', { p_list: list, p_delete: true })).error).toBeNull();

  await expect.poll(() => deleted.map((d) => d.table).sort(), { message: 'the deletes arrive' }).toEqual(['item_claims', 'lists']);
  for (const { table, old } of deleted) {
    expect(Object.keys(old), `${table}: a random id only`).toEqual(['id']);
    expect(JSON.stringify(old), `${table}: not Lea's id`).not.toContain(leaId);
  }
  await eve.api.removeAllChannels();
});

test('claims: Lea says she brings 2, Peter\'s open app shows it live; taking it back; a tick ends a claim', async ({ browser }) => {
  test.setTimeout(240_000);
  const peterEmail = newEmail('club-claim-peter');
  const peter = await newPage(browser);
  await signUp(peter, peterEmail);
  await createShoppingList(peter, { name: 'Verein Grün' });

  await nameUser(peterEmail, 'Peter Trost');
  const household = await householdOf(peterEmail);
  const { data: invite, error } = await (await apiAs(peterEmail)).rpc('create_invite', { p_household: household, p_kind: 'person' });
  if (error) throw error;
  await addItem(peter, 'Kuchen');
  await addItem(peter, 'Salat');
  const leaEmail = newEmail('club-claim-lea');
  const lea = await newPage(browser);
  await signUp(lea, leaEmail, invitePath((invite as { code: string }).code));
  await nameUser(leaEmail, 'Lea Berg');
  await confirmJoin(lea, 'Verein Grün');
  await lea.reload();
  await expect(itemRow(lea, 'Kuchen')).toBeVisible();

  await openEdit(lea, 'Kuchen');
  await editSheet(lea).getByRole('checkbox', { name: 'Ich bringe das' }).click();
  await typeInto(editSheet(lea).getByRole('textbox', { name: 'Wie viel?' }), '2');
  await screenshot(lea, 'w3-de-light-edit-sheet-list-claim');
  await saveEdit(lea);
  await expect(itemRow(lea, 'Kuchen'), 'her own claim').toHaveAccessibleName(/Du bringst 2/);
  await expect(itemRow(peter, 'Kuchen'), 'live on Peter\'s open app').toHaveAccessibleName(/Lea Berg bringt 2/, { timeout: 15_000 });

  await openEdit(peter, 'Salat');
  await editSheet(peter).getByRole('checkbox', { name: 'Ich bringe das' }).click();
  await saveEdit(peter);
  await expect(itemRow(lea, 'Salat')).toHaveAccessibleName(/Peter Trost bringt/, { timeout: 15_000 });
  await screenshot(peter, 'w3-de-light-claims');

  await openEdit(lea, 'Kuchen');
  await editSheet(lea).getByRole('checkbox', { name: 'Ich bringe das' }).click();
  await saveEdit(lea);
  await expect(itemRow(peter, 'Kuchen'), 'taken back').not.toHaveAccessibleName(/bringt/, { timeout: 15_000 });

  const salat = firstOf((await adminClient().from('items').select('id').eq('household_id', household).eq('name', 'Salat')).data, 'Salat');
  await tick(lea, 'Salat');
  await expect.poll(async () => (await adminClient().from('item_claims').select('user_id').eq('item_id', salat.id)).data)
    .toEqual([]);
});

test('join approval: the owner turns it on; a request waits, is approved live and the app switches; a decline', async ({ browser }) => {
  test.setTimeout(300_000);
  const peterEmail = newEmail('club-approve-peter');
  const peter = await newPage(browser);
  await signUp(peter, peterEmail);
  await createShoppingList(peter, { name: 'Verein Grün' });

  await nameUser(peterEmail, 'Peter Trost');
  const household = await householdOf(peterEmail);
  await addItem(peter, 'Bier');

  await householdChip(peter, 'Verein Grün').click();
  await peter.getByRole('button', { name: 'Verein Grün verwalten' }).click();
  const toggle = peter.getByRole('switch', { name: /Beitritte bestätigen/ }).or(peter.getByRole('checkbox', { name: /Beitritte bestätigen/ }));
  await wheelTo(peter, toggle);
  await toggle.click();
  await expect.poll(async () => (await adminClient().from('households').select('join_approval').eq('id', household).single()).data?.join_approval)
    .toBe(true);
  const { data: invite, error } = await (await apiAs(peterEmail)).rpc('create_invite', { p_household: household, p_kind: 'person' });
  if (error) throw error;
  const code = (invite as { code: string }).code;

  // Anna, new, opens the invitation: a request, no membership.
  const annaEmail = newEmail('club-approve-anna');
  const anna = await newPage(browser);
  await signUp(anna, annaEmail, invitePath(code));
  await nameUser(annaEmail, 'Anna Berg');
  await anna.getByRole('button', { name: 'Liste beitreten', exact: true }).click();
  await expect(shown(anna, 'Anfrage gesendet: Ein Admin von „Verein Grün“ bestätigt deinen Beitritt.')).toBeVisible();
  await screenshot(anna, 'w3-de-light-approval-waiting');
  const { data: members } = await adminClient().from('household_members').select('user_id').eq('household_id', household);
  expect(members, 'not a member yet').toHaveLength(1);

  // Flutter puts the name on the section's <header>. Inside a dialog region
  // the header has no implicit banner role, but keeps its accessible label.
  const approve = peter.getByRole('button', { name: /^Aufnehmen/ });
  await expect(peter.getByLabel('Beitrittsanfragen Anna Berg', { exact: true })).toBeVisible({ timeout: 15_000 });
  await wheelTo(peter, approve);
  await screenshot(peter, 'w3-de-light-approval-admin');
  await approve.click();

  await expect(snack(anna, 'Du bist jetzt in „Verein Grün“.')).toBeVisible({ timeout: 15_000 });
  await expect(householdChip(anna, 'Verein Grün')).toBeVisible();
  await expect(itemRow(anna, 'Bier')).toBeVisible();

  // Ben has a list of his own and asks with a person link; Peter declines.
  const benEmail = newEmail('club-approve-ben');
  const ben = await newPage(browser);
  await signUpWithHousehold(ben, benEmail);
  await nameUser(benEmail, 'Ben Kurz');
  const { data: person } = await (await apiAs(peterEmail)).rpc('create_invite', { p_household: household, p_kind: 'person' });
  await ben.goto(invitePath((person as { code: string }).code));
  await ben.getByRole('button', { name: 'Liste beitreten', exact: true }).click();
  await expect(shown(ben, 'Anfrage gesendet: Ein Admin von „Verein Grün“ bestätigt deinen Beitritt.')).toBeVisible();
  await ben.getByRole('button', { name: 'Zur Liste', exact: true }).click();
  await expect(addField(ben)).toBeVisible();

  const decline = peter.getByRole('button', { name: /^Ablehnen/ });
  await expect(peter.getByLabel('Beitrittsanfragen Ben Kurz', { exact: true })).toBeVisible({ timeout: 15_000 });
  await wheelTo(peter, decline);
  await decline.click();
  await expect(snack(ben, 'Deine Anfrage für „Verein Grün“ wurde nicht angenommen.')).toBeVisible({ timeout: 15_000 });
  await expect(householdChip(ben, 'Einkaufsliste')).toBeVisible();
  const { data: after } = await adminClient().from('household_members').select('user_id').eq('household_id', household);
  expect(after, 'Peter and Anna').toHaveLength(2);
});
