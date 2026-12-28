// Real list invitations, public preview privacy, member roles and access removal.
import { type Browser, expect, type Locator, type Page, test } from './fixtures';
import {
  addField, adminClient, anonClient, answerConsent, apiAs, confirmJoin, createShoppingList, householdChip, invitePath, itemRow,
  must, newEmail, openEmailSignIn, openHouseholds, password, screenshot, signUp, signUpHere,
  typeInto,
} from './helpers';

const phone = { width: 390, height: 844 };

async function newPage(browser: Browser, options: Parameters<Browser['newContext']>[0] = {}): Promise<Page> {
  return (await browser.newContext({ viewport: phone, ...options })).newPage();
}

// The join page allows 30 opens an hour per client, and every page here is the same client: a
// rerun within the hour starts from no opens.
test.beforeEach(async () => {
  const { error } = await adminClient().from('invite_preview_rate').delete().gte('hits', 0);
  if (error) throw error;
});

async function userIdOf(email: string): Promise<string> {
  const { data } = await (await apiAs(email)).auth.getUser();
  return must(data.user, `user ${email}`).id;
}

/** Sets the name the household shows for [email]'s user (it starts as the email's local part). */
async function nameUser(email: string, name: string): Promise<void> {
  const { error } = await adminClient().from('profiles').update({ 'display_name': name }).eq('id', await userIdOf(email));
  if (error) throw error;
}

async function householdIdOf(email: string, name: string): Promise<string> {
  const { data, error } = await (await apiAs(email)).rpc('my_shopping_lists');
  if (error) throw error;
  return must((data as { id: string; name: string }[]).find((h) => h.name === name), `household ${name}`).id;
}

async function membersOf(household: string): Promise<string[]> {
  const { data, error } = await adminClient().from('household_members').select('user_id').eq('household_id', household);
  if (error) throw error;
  return (data as { user_id: string }[]).map((m) => m.user_id);
}

/** A user made on the server, named [name], with household [household] and a person invite. */
async function serverHousehold(tag: string, household: string, name: string) {
  const email = newEmail(tag);
  const { error } = await adminClient().auth.admin.createUser({ email, password, email_confirm: true });
  if (error) throw error;
  await nameUser(email, name);
  const api = await apiAs(email);
  const { data: created, error: createError } = await api.rpc('create_independent_list', { p_request_id: crypto.randomUUID(), p_name: household });
  if (createError) throw createError;
  const { data: invite, error: inviteError } = await api.rpc('create_invite', { p_household: created, p_kind: 'person' });
  if (inviteError) throw inviteError;
  return { email, api, household: created as string, code: invite.code as string, invite: invite.id as string };
}

async function manageMembers(page: Page, list: string): Promise<void> {
  await openHouseholds(page, list);
  await page.getByRole('button', { name: list + ' verwalten' }).click();
}

const joinHeading = (page: Page): Locator => page.getByRole('heading', { level: 1 });
const escape = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** A member's row on the household page: the name, then the role label if any („Hauptadmin“, „Admin“). */
const memberRow = (page: Page, name: string, role?: string): Locator => {
  const label = new RegExp(`(?:^|\\s)${escape(name)}${role === undefined ? '' : `\\s+${role}`}(?:\\s|$)`);
  // Admins have a labelled group with menu buttons. Members see plain text.
  const text = page.getByText(label).filter({ hasNotText: /^Optionen für / });
  return text.or(page.getByRole('group', { name: label }));
};
const memberMenu = (page: Page, name?: string): Locator =>
  page.getByRole('button', { name: name === undefined ? /^Optionen für / : `Optionen für ${name}` });
const menuItem = (page: Page, name: string): Locator =>
  page.getByRole('menuitem', { name, exact: true }).or(page.getByRole('button', { name, exact: true }));
/** A plain snackbar's text, the semantics copy (the announcement duplicates it). */
const snack = (page: Page, text: string): Locator => page.locator('[id^="flt-semantic-node-"]').getByText(text, { exact: true });

/** The tab goes to the background and comes back, as the app sees a switch to another app. */
async function backAndFront(page: Page): Promise<void> {
  await page.evaluate(() => globalThis.dispatchEvent(new Event('blur')));
  await page.waitForTimeout(300);
  await page.evaluate(() => globalThis.dispatchEvent(new Event('focus')));
}

test('the join page shows the real invite without item names; its button joins through sign-up', async ({ browser }) => {
  const owner = await serverHousehold('loop-page', 'Familie Brandt', 'Peter Trost');
  const { error } = await owner.api.from('items').insert([
    { 'household_id': owner.household, name: 'Hafermilch' },
    { 'household_id': owner.household, name: 'Zahnpasta' },
  ]);
  if (error) throw error;

  const page = await newPage(browser);
  await page.goto(`/join/${owner.code}`);
  await expect(joinHeading(page)).toHaveText('Peter lädt dich zu „Familie Brandt“ ein');
  await expect(page.getByText('1 Mitglied · 2 offene Einträge')).toBeVisible();
  await expect(page.getByText(/Premium/)).toBeHidden();
  await expect(page.getByText(`${owner.code.slice(0, 4)}-${owner.code.slice(4)}`)).toBeVisible();
  const html = await page.content();
  for (const secret of ['Hafermilch', 'Zahnpasta', owner.email, 'Trost', owner.household]) {
    expect(html, `no "${secret}" in the page`).not.toContain(secret);
  }
  const { data: answer } = await anonClient().rpc('preview_invite_public', { p_code: owner.code });
  expect(answer, 'what a signed-out caller gets').toMatchObject({
    status: 'ok', independent: true, household: 'Familie Brandt', inviter: 'Peter', members: 1, 'open_items': 2, premium: false, 'invite_kind': 'person',
  });
  expect(Object.keys(answer as object).sort(), 'nothing else: no ids, emails or item names')
    .toEqual(['household', 'independent', 'invite_kind', 'inviter', 'members', 'open_items', 'premium', 'status']);
  const { data: counted } = await adminClient().from('invites').select('preview_count').eq('id', owner.invite).single();
  expect(must(counted, 'invite').preview_count, 'the page open and the call above').toBeGreaterThanOrEqual(2);
  await screenshot(page, 'w2-de-light-join-page');

  await page.getByRole('link', { name: 'Im Browser beitreten' }).click();
  await expect(page).toHaveURL(new RegExp(`/login\\?invite=${owner.code}$`));
  await signUpHere(page, newEmail('loop-page-lea'));
  await expect(page).toHaveURL(new RegExp(`/join/${owner.code}$`));
  await confirmJoin(page, 'Familie Brandt');
  await expect(itemRow(page, 'Hafermilch')).toBeVisible();
  expect(await membersOf(owner.household)).toHaveLength(2);

  // The used person invite and a made-up code: the page says the invite no longer works.
  for (const code of [owner.code, 'ZZZZ2345']) {
    const other = await newPage(browser);
    await other.goto(`/join/${code}`);
    await expect(joinHeading(other), code).toHaveText('Diese Einladung gilt nicht mehr');
    await expect(other.getByRole('link', { name: 'Code im Browser eingeben' })).toHaveAttribute('href', invitePath(code));
  }
});

test('the owner can issue only single-use links, and a member cannot issue any', async () => {
  const owner = await serverHousehold('links-owner', 'Reise', 'Lea');
  const guest = await serverHousehold('links-guest', 'Zuhause', 'Anna');
  const group = await owner.api.rpc('create_invite', { p_household: owner.household, p_kind: 'group' });
  expect(group.error?.message).toContain('person_link_required');
  const accepted = await guest.api.rpc('accept_invite', { p_code: owner.code });
  expect(accepted.data.status).toBe('joined');
  for (const kind of ['person', 'group']) {
    const member = await guest.api.rpc('create_invite', { p_household: owner.household, p_kind: kind });
    expect(member.error?.code).toBe('42501');
  }
  const link = await owner.api.rpc('create_invite', { p_household: owner.household });
  expect(link.error).toBeNull();
  expect(link.data.code).not.toBe(owner.code);
  expect(link.data.max_uses).toBe(1);
});

test('roles: the owner makes an admin, the admin removes a member, whose open app says so; members remove nobody', async ({ browser }) => {
  test.setTimeout(240_000);
  const peterEmail = newEmail('roles-peter');
  const peter = await newPage(browser);
  await signUp(peter, peterEmail);
  await createShoppingList(peter, { name: 'Verein Grün' });

  await nameUser(peterEmail, 'Peter Trost');
  const household = await householdIdOf(peterEmail, 'Verein Grün');
  const { data: invite, error } = await (await apiAs(peterEmail)).rpc('create_invite', { p_household: household, p_kind: 'person' });
  if (error) throw error;
  const code = (invite as { code: string }).code;

  const annaEmail = newEmail('roles-anna');
  const anna = await newPage(browser);
  await signUp(anna, annaEmail, invitePath(code));
  await nameUser(annaEmail, 'Anna Berg');
  await confirmJoin(anna, 'Verein Grün');
  const benEmail = newEmail('roles-ben');
  const ben = await newPage(browser);
  await signUp(ben, benEmail);
  await createShoppingList(ben, { name: 'Bens WG' });

  await nameUser(benEmail, 'Ben Kurz');
  const second = await (await apiAs(peterEmail)).rpc('create_invite', { p_household: household });
  if (second.error) throw second.error;
  await ben.goto(invitePath(second.data.code));
  await confirmJoin(ben, 'Verein Grün');

  // The owner's page: roles, and a menu for each other member.
  await manageMembers(peter, 'Verein Grün');
  await expect(memberRow(peter, 'Peter Trost (du)', 'Hauptadmin')).toBeVisible();
  await expect(memberRow(peter, 'Anna Berg')).toBeVisible();
  await expect(memberMenu(peter, 'Peter Trost (du)'), 'none for oneself').toHaveCount(0);
  await memberMenu(peter, 'Anna Berg').click();
  await expect(menuItem(peter, 'Aus der Liste entfernen')).toBeVisible();
  await menuItem(peter, 'Zum Admin machen').click();
  await expect(memberRow(peter, 'Anna Berg', 'Admin')).toBeVisible();
  await expect.poll(async () => {
    const { data } = await adminClient().from('household_members').select('role')
      .eq('household_id', household).eq('user_id', await userIdOf(annaEmail)).single();
    return data?.role;
  }).toBe('admin');
  await screenshot(peter, 'w2-de-light-members-roles');

  // Ben, a member, has no menu for anyone; the server refuses him too.
  await manageMembers(ben, 'Verein Grün');
  await expect(memberRow(ben, 'Ben Kurz (du)')).toBeVisible();
  await expect(memberRow(ben, 'Anna Berg', 'Admin')).toBeVisible();
  await expect(memberMenu(ben)).toHaveCount(0);
  const { error: notAdmin } = await (await apiAs(benEmail)).rpc('remove_member', {
    p_household: household, p_user: await userIdOf(annaEmail),
  });
  expect(notAdmin?.message).toContain('not_admin');
  await ben.reload();
  await expect(householdChip(ben, 'Verein Grün')).toBeVisible();

  // Anna, now admin: a menu for Ben (remove only), none for the owner. Her open app learns its
  // new role only from a fresh read of her households (reported: the household page's own row
  // says Admin before that, without the admin's menu), so she reloads.
  await anna.reload();
  await expect(addField(anna)).toBeVisible();
  await manageMembers(anna, 'Verein Grün');
  await expect(memberRow(anna, 'Anna Berg (du)', 'Admin')).toBeVisible();
  await expect(memberRow(anna, 'Peter Trost', 'Hauptadmin')).toBeVisible();
  await expect(memberMenu(anna, 'Peter Trost'), 'not for the owner').toHaveCount(0);
  await memberMenu(anna, 'Ben Kurz').click();
  await expect(menuItem(anna, 'Zum Admin machen'), 'only the owner names admins').toHaveCount(0);
  await menuItem(anna, 'Aus der Liste entfernen').click();
  await expect(anna.getByText('Ben Kurz entfernen?')).toBeVisible();
  await anna.getByRole('button', { name: 'Entfernen', exact: true }).click();
  // The open dialog hides the page from the accessibility tree, so the row's absence alone proves
  // nothing: wait for the dialog to go and the server to answer.
  await expect(anna.getByText('Ben Kurz entfernen?')).toHaveCount(0);
  await expect.poll(() => membersOf(household), 'removed on the server')
    .not.toContain(await userIdOf(benEmail));
  await expect(memberRow(anna, 'Ben Kurz')).toHaveCount(0);

  // Ben's open app finds out when it comes back to the front: the notice, and his own household.
  const removedNotice = 'Du wurdest aus der Liste „Verein Grün“ entfernt. Alte Einladungen gelten für dich 30 Tage lang nicht. In dieser Zeit kannst du nur mit einer neuen Einladung vom Eigentümer oder einem Admin beitreten.';
  await backAndFront(ben);
  await expect(snack(ben, removedNotice)).toBeVisible({ timeout: 15_000 });
  await expect(householdChip(ben, 'Bens WG')).toBeVisible();
  await expect(addField(ben)).toBeVisible();

  // A device that never knew the club tells him too, at sign-in (my_household_removals), but only
  // once he has answered the analytics consent asked first: there it would cover the answers and
  // run out (15 s) while he reads (review 1 of job 178).
  const benPhone = await newPage(browser);
  await benPhone.goto('/login');
  await openEmailSignIn(benPhone);
  await typeInto(benPhone.getByRole('textbox', { name: 'E-Mail' }), benEmail);
  await typeInto(benPhone.getByRole('textbox', { name: 'Passwort' }), password);
  await benPhone.getByRole('button', { name: 'Anmelden', exact: true }).click();
  await expect(benPhone).toHaveURL(/\/analytics-consent(\?|$)/);
  await expect(benPhone.getByRole('heading', { name: 'Nutzungsdaten', exact: true })).toBeVisible();
  await benPhone.waitForTimeout(16_000);
  await expect(snack(benPhone, removedNotice), 'held behind the consent').toHaveCount(0);
  await answerConsent(benPhone);
  await expect(snack(benPhone, removedNotice)).toBeVisible({ timeout: 15_000 });
  await expect(householdChip(benPhone, 'Bens WG')).toBeVisible();

  // The used link doesn't take him back; a new invite from the owner
  // or an admin does (a plain member's would not, pgTAP).
  await ben.goto(invitePath(code));
  await expect(ben.getByText('Dieser Code ist ungültig oder abgelaufen.', { exact: true }).first()).toBeVisible();
  await expect(ben.getByRole('button', { name: 'Liste beitreten', exact: true })).toHaveCount(0);
  expect(await membersOf(household), 'the old link').not.toContain(await userIdOf(benEmail));
  const { data: fresh, error: freshError } = await (await apiAs(peterEmail)).rpc('create_invite', {
    p_household: household, p_kind: 'person',
  });
  if (freshError) throw freshError;
  await ben.goto(invitePath((fresh as { code: string }).code));
  await confirmJoin(ben, 'Verein Grün');
  expect(await membersOf(household), 'a new invite').toContain(await userIdOf(benEmail));
});
