// Real app, Auth, Postgres and realtime. Only this test's browser has the
// client flag. An empty account must be able to create and share its first list.
import { Client, StreamableHTTPClientTransport, UnauthorizedError } from '@modelcontextprotocol/client';
import process from 'node:process';
import { deadlineFetch } from './deadline';
import { expect, type Page, test } from './fixtures';
import { call, callbackParams, callExpectingError, connectWithToken, mcpUrl, openAuthorization, TestOAuthProvider, timedFetch } from './mcp-helpers';
import {
  actionSnackBar, addField, addItem, addSheet, adminClient, apiAs, confirmJoin, editField, fakeCollector,
  firstOf, invitePath, itemRow, must, newEmail, offlineIndicator, openEdit, openMore, publishableKey,
  saveEdit, screenshot, shownInviteCodes, signUp, supabaseUrl, tick, typeInto,
} from './helpers';

const phone = { width: 358, height: 812 };
const flags = { 'independent-lists': true, 'joiner-direct-list': true };

// These cases share the local rollout switch, even with multiple workers.
test.describe.configure({ mode: 'default' });
async function toggle(enabled: boolean): Promise<void> {
  const { error } = await adminClient().from('app_switches').update({ enabled }).eq('key', 'independent_lists');
  if (error) throw error;
}

async function createList(page: Page, name: string) {
  await page.getByRole('button', { name: /^Neue Liste/ }).click();
  await typeInto(page.getByRole('textbox', { name: 'Name der Liste' }), name);
  await page.getByRole('button', { name: 'Erstellen', exact: true }).click();
  await expect(page.getByRole('button', { name })).toBeVisible();
}

async function approveTripOnly(owner: Page, base: string, tripId: string) {
  const provider = new TestOAuthProvider('Trip assistant');
  const transport = new StreamableHTTPClientTransport(mcpUrl, { authProvider: provider, fetch: timedFetch });
  await expect(new Client({ name: 'snacklist-list-e2e', version: '1.0.0' }).connect(transport))
    .rejects.toThrow(UnauthorizedError);
  const consent = await owner.context().newPage();
  await openAuthorization(consent, must(provider.authorizationUrl, 'authorization URL'), base);
  const allow = consent.getByRole('button', { name: 'Erlauben' });
  await expect(allow).toBeDisabled();
  await expect(consent.getByText(/Trip assistant und sein Anbieter/)).toBeVisible();
  await consent.getByRole('button', { name: 'Liste auswählen' }).click();
  const option = consent.getByText('Hütte', { exact: true }).or(consent.getByRole('menuitem', { name: 'Hütte', exact: true }));
  await expect(option).toBeVisible();
  await option.click();
  await expect(allow).toBeEnabled();
  await allow.click();
  const params = await callbackParams(consent);
  await transport.finishAuth(must(params.get('code'), 'authorization code'));
  await consent.close();
  const token = must(provider.saved, 'saved tokens').access_token;
  const agent = await connectWithToken(token);
  try {
    expect(await call(agent, 'list_lists')).toEqual([{ id: tripId, name: 'Hütte', default: false }]);
    await callExpectingError(agent, 'list_items', { list: 'Geschenke' });
    await callExpectingError(agent, 'add_items', { items: [{ name: 'Kaffee' }] });
    expect(await call(agent, 'list_items', { list: 'Hütte' })).toMatchObject({ items: [{ name: 'Grillkohle' }] });
    // The same OAuth credential cannot bypass the endpoint through PostgREST.
    const raw = await deadlineFetch(`${supabaseUrl}/rest/v1/rpc/my_households`, {
      method: 'POST', headers: { apikey: publishableKey, authorization: `Bearer ${token}`, 'content-type': 'application/json' },
      body: '{}',
    });
    expect(raw.status).toBe(403);
  } finally {
    await agent.close();
  }
}

async function seedTrip(owner: Page, alice: string) {
  await signUp(owner, alice);
  await createList(owner, 'Geschenke');
  await addItem(owner, 'Parfüm');
  const ownerApi = await apiAs(alice);
  // A real converted list has two distinct IDs and may have a different
  // title from the old group. Carry an item through the conversion.
  const group = await ownerApi.rpc('create_household', {
    p_request_id: crypto.randomUUID(), p_name: 'Alte Reisegruppe',
  });
  expect(group.error).toBeNull();
  const scope = (group.data as { id: string }).id;
  const original = await ownerApi.from('lists').select('id').eq('household_id', scope).single<{ id: string }>();
  const trip = must(original.data, 'old trip').id;
  expect(trip).not.toBe(scope);
  expect((await ownerApi.rpc('rename_list', { p_list: trip, p_name: 'Hütte' })).error).toBeNull();
  expect((await ownerApi.from('items').insert({ household_id: scope, name: 'Grillkohle' })).error).toBeNull();
  return { ownerApi, scope, trip };
}

async function adoptTrip(owner: Page, scope: string) {
  const adopted = await adminClient().rpc('adopt_shopping_lists', { p_household: scope });
  expect(adopted.error).toBeNull();
  expect(adopted.data).toBe(1);
  await owner.reload();
  await owner.getByRole('button', { name: 'Geschenke' }).click();
  await owner.getByRole('button', { name: /^Hütte/ }).first().click();
  await expect(itemRow(owner, 'Grillkohle')).toBeVisible();
}

test('direct sharing gives a friend only the trip and removes its cached items after reconnect', async ({ browser, baseURL }) => {
  test.setTimeout(120_000);
  const host = await browser.newContext({ viewport: phone });
  const guest = await browser.newContext({ viewport: phone });
  const alice = newEmail('list-host');
  const bob = newEmail('list-friend');
  try {
    await toggle(true);
    await fakeCollector(host, { flags });
    await fakeCollector(guest, { flags });
    const owner = await host.newPage();
    const { ownerApi, scope, trip } = await seedTrip(owner, alice);
    await adoptTrip(owner, scope);
    await approveTripOnly(owner, must(baseURL, 'base URL'), trip);
    await owner.getByRole('button', { name: 'Hütte' }).click();
    await expect(owner.getByText('Listen', { exact: true })).toBeVisible();
    await expect(owner.getByText('Neuer Haushalt', { exact: true })).toHaveCount(0);
    await screenshot(owner, 'independent-list-picker');
    await owner.getByRole('button', { name: 'Hütte verwalten' }).click();
    await owner.getByRole('button', { name: 'Liste teilen' }).click();
    await expect(owner.getByRole('group', { name: /Wer „Hütte“ beitritt/ })).toBeVisible();
    await screenshot(owner, 'independent-share-warning');
    await owner.getByRole('button', { name: 'Neue Einladung', exact: true }).click();
    await expect.poll(async () => (await shownInviteCodes(owner)).length).toBe(1);
    const code = firstOf(await shownInviteCodes(owner), 'invite code');
    const friend = await guest.newPage();
    await signUp(friend, bob, invitePath(must(code, 'code')));
    await expect(friend.getByText(/Du bist zu dieser Liste eingeladen\s+Hütte/)).toBeVisible();
    await friend.getByRole('button', { name: 'Liste beitreten', exact: true }).click();
    await expect(itemRow(friend, 'Grillkohle')).toBeVisible();
    const friendApi = await apiAs(bob);
    const mine = await friendApi.rpc('my_shopping_lists');
    expect(mine.error).toBeNull();
    expect(mine.data).toMatchObject([{
      id: scope, list_id: trip, list_name: 'Hütte', role: 'member', capture_paused: true,
    }]);
    const visible = await friendApi.from('items').select('name');
    expect(visible.data).toEqual([{ name: 'Grillkohle' }]);
    await friend.getByRole('button', { name: 'Hütte' }).click();
    await expect(friend.getByRole('button', { name: /^Geschenke/ })).toHaveCount(0);
    // A named shopping partner can be invited directly. The offer reaches
    // an open picker in the other browser, with no change to item access.
    expect((await friendApi.rpc('set_display_name', { p_name: 'Max' })).error).toBeNull();
    await owner.reload();
    await owner.getByRole('button', { name: 'Hütte', exact: true }).click();
    await createList(owner, 'Picknick');
    await addItem(owner, 'Wassermelone');
    await owner.getByRole('button', { name: 'Picknick', exact: true }).click();
    await owner.getByRole('button', { name: 'Picknick verwalten' }).click();
    await owner.getByRole('button', { name: 'Liste teilen' }).click();
    await owner.getByRole('button', { name: 'Max einladen', exact: true }).click();
    await expect(owner.getByText('Max zu „Picknick“ einladen?')).toBeVisible();
    await owner.getByRole('button', { name: 'Einladen', exact: true }).last().click();
    await expect(friend.getByRole('group', { name: /^Picknick/ })).toBeVisible();
    expect((await friendApi.from('items').select('name')).data).toEqual([{ name: 'Grillkohle' }]);
    await friend.getByRole('button', { name: 'Ablehnen' }).click();
    await expect(friend.getByRole('group', { name: /^Picknick/ })).toHaveCount(0);
    expect((await friendApi.rpc('my_list_offers')).data).toEqual([]);
    await createList(friend, 'Privat');
    await friend.getByRole('button', { name: 'Privat' }).click();
    await friend.getByRole('button', { name: /^Hütte/ }).first().click();
    await expect(itemRow(friend, 'Grillkohle')).toBeVisible();
    await guest.setOffline(true);
    await addItem(friend, 'Brot');
    const uid = must((await friendApi.auth.getUser()).data.user, 'friend').id;
    const removed = await ownerApi.rpc('remove_member', { p_household: scope, p_user: uid });
    expect(removed.error).toBeNull();
    await guest.setOffline(false);
    await expect(friend.getByRole('button', { name: 'Privat' })).toBeVisible({ timeout: 30_000 });
    await expect(itemRow(friend, 'Grillkohle')).toHaveCount(0);
    await friend.reload();
    await expect(friend.getByRole('button', { name: 'Privat' })).toBeVisible();
    await expect(itemRow(friend, 'Grillkohle')).toHaveCount(0);
    expect((await ownerApi.from('items').select('name').eq('name', 'Brot')).data).toEqual([]);
    expect((await friendApi.from('items').select('name')).data).toEqual([]);
    expect((await friendApi.rpc('my_shopping_lists')).data).toMatchObject([{ list_name: 'Privat', capture_paused: true }]);

    // Reverting the server switch restores the older picker. List membership,
    // the disclosure and the pause on voice capture must survive that change.
    await toggle(false);
    expect((await friendApi.rpc('my_shopping_lists')).data).toBeNull();
    const fallback = await friendApi.rpc('my_households', { p_list_signals: true });
    expect(fallback.error).toBeNull();
    expect(fallback.data).toMatchObject([{ sharing_name: 'Privat', capture_paused: true }]);
    await friend.reload();
    await openMore(friend, 'Leute einladen');
    await expect(friend.getByRole('group', { name: /Wer „Privat“ beitritt/ })).toBeVisible();
    await expect(friend.getByRole('button', { name: 'Gruppenlink erstellen' })).toHaveCount(0);
    expect((await friendApi.from('items').select('name')).data).toEqual([]);
  } finally {
    await toggle(false);
    await host.close();
    await guest.close();
  }
});

// The old page needs a real loopback navigation to reach local Auth.
// Switch the build on the server while retaining cookies and localStorage.
async function householdBuild(page: Page, base: string): Promise<void> {
  if (!process.env.FG_LIST_RELEASE_WEB) return;
  await page.context().addCookies([{ name: 'fg_household', value: '1', url: base, httpOnly: true }]);
  const version = await page.request.get('/version.json');
  expect(await version.json()).toMatchObject({ version: '1.0.3' });
}

function queuedAdds(page: Page, scope: string) {
  return page.evaluate((id) => {
    const key = Object.keys(localStorage).find(k => /\blist\./.test(k) && k.endsWith('.' + id));
    const raw = key && localStorage.getItem(key);
    if (!raw) return null;
    const value = JSON.parse(raw);
    const snapshot = typeof value === 'string' ? JSON.parse(value) : value;
    return (snapshot.pending as { op: string; item?: { id: string; list_id: string; name: string } }[])
      .filter(change => change.op === 'add').map(change => change.item);
  }, scope);
}

test('an offline household add survives adoption, a lost reply and an app upgrade exactly once', async ({ browser, baseURL }) => {
  test.setTimeout(120_000);
  const admin = adminClient();
  const host = await browser.newContext({ viewport: phone });
  // With both devices in one Chromium process, emulating offline for
  // the guest can delay the owner's otherwise fast responses by seconds.
  const guestBrowser = await browser.browserType().launch();
  const alice = newEmail('upgrade-owner');
  const bob = newEmail('upgrade-guest');
  try {
    const guest = await guestBrowser.newContext({
      baseURL: must(baseURL, 'base URL'), viewport: phone, locale: 'de-DE', timezoneId: 'Europe/Berlin',
    });
    await toggle(true);
    await fakeCollector(host, { flags });
    const guestFlags: Record<string, boolean> = {};
    await fakeCollector(guest, { flags: guestFlags });
    const owner = await host.newPage();
    const { ownerApi, scope, trip } = await seedTrip(owner, alice);
    const invite = await ownerApi.rpc('create_invite', { p_household: scope });
    expect(invite.error).toBeNull();
    const old = await guest.newPage();
    await householdBuild(old, must(baseURL, 'base URL'));
    await signUp(old, bob, invitePath(invite.data.code));
    await confirmJoin(old);
    await expect(itemRow(old, 'Grillkohle')).toBeVisible();
    await expect(itemRow(old, 'Parfüm')).toHaveCount(0);
    await guest.setOffline(true);
    await addItem(old, 'Brot');
    await expect(itemRow(old, 'Brot')).toBeVisible();
    await expect.poll(() => queuedAdds(old, scope)).toMatchObject([{ name: 'Brot', list_id: trip }]);
    const id = must(firstOf(must(await queuedAdds(old, scope), 'queue'), 'add'), 'queued item').id;
    expect((await ownerApi.from('items').select('id').eq('name', 'Brot')).data).toEqual([]);

    await adoptTrip(owner, scope);
    await addItem(owner, 'Käse');

    // Deliver the old browser's real request once, but lose the response.
    // Keep retries offline until the new bundle takes over its saved queue.
    const put = supabaseUrl + '/rest/v1/rpc/put_item';
    let committed = false;
    await old.route(put, async route => {
      if (route.request().method() !== 'POST') return route.continue();
      expect(route.request().postDataJSON()).toMatchObject({ p_id: id, p_household: scope, p_list: trip });
      if (!committed) {
        const response = await route.fetch();
        expect(response.ok()).toBe(true);
        committed = true;
      }
      await route.abort('connectionreset');
    });
    await guest.setOffline(false);
    await expect(itemRow(old, 'Käse')).toBeVisible({ timeout: 20_000 });
    await expect(itemRow(owner, 'Brot')).toBeVisible({ timeout: 20_000 });
    await expect.poll(() => committed).toBe(true);
    expect(await queuedAdds(old, scope)).toMatchObject([{ id }]);
    await old.close();

    await guest.clearCookies({ name: 'fg_household' });
    Object.assign(guestFlags, flags);
    const current = await guest.newPage();
    if (process.env.FG_LIST_RELEASE_WEB) {
      expect(await (await current.request.get('/version.json')).json()).not.toMatchObject({ version: '1.0.3' });
    }
    const [ack] = await Promise.all([
      current.waitForResponse(r => r.url() === put && r.request().method() === 'POST'),
      current.goto('/'),
    ]);
    expect(ack.ok()).toBe(true);
    expect(ack.request().postDataJSON()).toMatchObject({ p_id: id, p_household: scope, p_list: trip });
    await expect(current.getByRole('button', { name: 'Hütte', exact: true })).toBeVisible();
    await expect.poll(() => queuedAdds(current, scope)).toEqual([]);
    await current.reload();
    await expect(itemRow(current, 'Brot')).toHaveCount(1);
    await expect(itemRow(current, 'Grillkohle')).toBeVisible();
    await expect(itemRow(current, 'Parfüm')).toHaveCount(0);
    const friend = await apiAs(bob);
    expect((await friend.from('lists').select('id')).data).toEqual([{ id: trip }]);
    expect((await friend.from('items').select('id').eq('name', 'Parfüm')).data).toEqual([]);
    expect((await ownerApi.from('items').select('id, household_id, list_id').eq('name', 'Brot')).data)
      .toEqual([{ id, household_id: scope, list_id: trip }]);
    expect((await admin.from('item_events').select('item_id, list_id')
      .eq('household_id', scope).eq('action', 'added').eq('item_name', 'Brot')).data)
      .toEqual([{ item_id: id, list_id: trip }]);
  } finally {
    await Promise.all([toggle(false), host.close(), guestBrowser.close()]);
  }
});

async function addMarketItem(page: Page, name: string): Promise<void> {
  await addField(page).click();
  await expect(addSheet(page)).toBeVisible();
  await typeInto(addField(page), name);
  await addSheet(page).getByRole('button', { name: new RegExp(`^${name}, Wie getippt(,|$)`) }).click();
  await addSheet(page).getByRole('button', { name: 'Schließen', exact: true }).tap();
  await expect(itemRow(page, name)).toBeVisible();
}

const marketFlags = {
  ...flags,
  'list-declutter': true,
  'market-quick-add': true,
  'add-feedback-list': true,
  'add-sheet-compact': true,
  'add-ae2-list-peeks': true,
  'add-match-rows': true,
};

async function localMarketSwitch(baseURL: string | undefined): Promise<boolean> {
  // Refuse hosted projects before touching the rollout switch or test users.
  for (const url of [supabaseUrl, baseURL]) {
    if (!url || !['127.0.0.1', 'localhost', '[::1]'].includes(new URL(url).hostname)) {
      throw new Error('This proof requires the isolated local stack and web server');
    }
  }
  const current = await adminClient().from('app_switches').select('enabled').eq('key', 'independent_lists').single<{ enabled: boolean }>();
  if (current.error) throw current.error;
  return current.data.enabled;
}

test('Market: Glide, copy-first setup and an accessible opt-out with trip mode off', async ({ browser, baseURL }) => {
  const original = await localMarketSwitch(baseURL);
  const host = await browser.newContext({ viewport: phone, hasTouch: true, colorScheme: 'dark' });
  try {
    await toggle(true);
    await fakeCollector(host, { flags: { ...marketFlags, 'learned-order': true, 'trip-mode': false } });
    // Keep the host clipboard untouched and check the message that leaves the app.
    await host.addInitScript(() => {
      Object.defineProperty(navigator.clipboard, 'writeText', {
        value(text: string) {
          document.documentElement.dataset.setupCopy = text;
          return Promise.resolve();
        },
      });
    });
    const owner = await host.newPage();
    const email = newEmail('market-setup');
    await signUp(owner, email);
    await createList(owner, 'Einkauf');
    const api = await apiAs(email);
    const buyer = must((await api.auth.getUser()).data.user, 'shopper');
    const { error } = await adminClient().from('user_entitlements')
      .insert({ user_id: buyer.id, source: 'promotional', premium_source: 'promotional' });
    if (error) throw error;
    await owner.reload();
    const list = owner.getByRole('tab', { name: 'Liste', exact: true });
    const more = owner.getByRole('tab', { name: 'Mehr', exact: true });
    await expect(list).toBeVisible();
    const initial = must(await list.boundingBox(), 'List target');
    expect(initial.height).toBeGreaterThanOrEqual(48);
    const target = must(await more.boundingBox(), 'More target');
    expect(target.width).toBeCloseTo(initial.width, 0);
    await more.tap();
    await expect(more).toHaveAttribute('aria-selected', 'true');
    const settings = owner.getByRole('button', { name: /^Einstellungen/ });
    await expect(settings).toBeInViewport();
    expect(await list.boundingBox()).toEqual(initial);
    await owner.getByRole('button', { name: /^Integrationen & Zugänge/ }).tap();
    const copy = owner.getByRole('button', { name: 'Anleitung kopieren' });
    const manual = owner.getByRole('button', { name: /Manuell einrichten/ });
    await expect(copy).toBeInViewport();
    await expect(manual).toHaveAttribute('aria-expanded', 'false');
    const instructions = owner.getByRole('group', { name: /Installiere das Snacklist-Plugin/ });
    await expect(instructions).toBeVisible();
    const accessibleScreen = () => owner.locator('body').ariaSnapshot();
    expect(await accessibleScreen()).not.toContain('Snacklist hinzufügen');
    await copy.tap();
    await expect(owner.locator('html')).toHaveAttribute('data-setup-copy', /^Installiere das Snacklist-Plugin .*MCP-Server unter\nhttps?:\/\//);
    await manual.tap();
    await expect(manual).toHaveAttribute('aria-expanded', 'true');
    await expect.poll(accessibleScreen).toContain('Snacklist hinzufügen');
    await manual.tap();
    await expect.poll(accessibleScreen).not.toContain('Snacklist hinzufügen');
    // Both rows are in reach on this phone. Re-tap More to return to its
    // root and use touch throughout, including on mobile WebKit.
    await more.tap();
    await expect(owner).toHaveURL(/\/more$/);
    await settings.tap();
    await expect(owner.getByText('Darstellung', { exact: true }).first()).toBeVisible();
    const detection = owner.getByRole('switch', { name: /^Einkäufe aus meinen Häkchen erkennen/ });
    await expect(detection).toBeChecked();
    await detection.tap();
    await expect(detection).not.toBeChecked();
    await expect.poll(async () => (await api.rpc('my_trip_detection')).data?.on).toBe(false);
    await owner.reload();
    await expect(detection).toBeVisible();
    await expect(detection).not.toBeChecked();
    await list.tap();
    await expect(addField(owner)).toBeVisible();
  } finally {
    await Promise.all([toggle(original), host.close()]);
  }
});

test('Market: two phones share one independent list through edit, undo and reconnect', async ({ browser, baseURL }) => {
  test.setTimeout(120_000);
  const original = await localMarketSwitch(baseURL);
  const host = await browser.newContext({ viewport: phone, hasTouch: true });
  const guest = await browser.newContext({ viewport: phone, hasTouch: true });
  try {
    await toggle(true);
    await fakeCollector(host, { flags: marketFlags });
    await fakeCollector(guest, { flags: marketFlags });
    const owner = await host.newPage();
    const friend = await guest.newPage();
    const ownerEmail = newEmail('market-owner');
    const friendEmail = newEmail('market-friend');
    await signUp(owner, ownerEmail);
    await createList(owner, 'Privat');
    await addMarketItem(owner, 'Parfüm');
    await owner.getByRole('button', { name: 'Privat', exact: true }).click();
    await createList(owner, 'Gemeinsam');
    await addMarketItem(owner, 'Brot');

    await owner.getByRole('button', { name: 'Gemeinsam', exact: true }).click();
    // A failed members fetch must be recoverable without closing the list.
    const members = /\/rest\/v1\/rpc\/household_members_of(?:\?|$)/;
    await owner.route(members, route => route.fulfill({
      status: 503,
      json: { code: 'PGRST000', message: 'Unavailable' },
    }), { times: 1 });
    await owner.getByRole('button', { name: 'Gemeinsam verwalten' }).click();
    const retry = owner.getByRole('button', { name: /^Erneut versuchen · Die Mitglieder/ });
    await expect(retry).toBeVisible();
    const recovery = owner.waitForResponse(response => members.test(response.url()) && response.ok());
    await retry.tap();
    await recovery;
    await expect(retry).toHaveCount(0);
    await owner.getByRole('button', { name: 'Einladen', exact: true }).click();
    await owner.getByRole('button', { name: 'Link und Code erstellen', exact: true }).click();
    await expect.poll(async () => (await shownInviteCodes(owner)).length).toBe(1);
    const code = firstOf(await shownInviteCodes(owner), 'invite code');
    await owner.getByRole('button', { name: 'Schließen', exact: true }).click();
    await signUp(friend, friendEmail, invitePath(code));
    await friend.getByRole('button', { name: 'Liste beitreten', exact: true }).click();
    await expect(itemRow(friend, 'Brot')).toBeVisible();
    await expect(itemRow(friend, 'Parfüm')).toHaveCount(0);

    await addMarketItem(owner, 'Milch');
    await expect(itemRow(friend, 'Milch')).toBeVisible();
    await openEdit(friend, 'Milch');
    await typeInto(editField(friend, 'Bezeichnung'), 'Hafermilch');
    await saveEdit(friend);
    await expect(itemRow(owner, 'Hafermilch')).toBeVisible();
    await tick(friend, 'Hafermilch');
    await expect(itemRow(owner, 'Hafermilch')).toHaveCount(0);
    await actionSnackBar(friend, 'Abgehakt: Hafermilch').getByRole('button', { name: 'Rückgängig' }).click();
    await expect(itemRow(owner, 'Hafermilch')).toBeVisible();

    // Both clients add something while one is offline. Neither should have
    // to reload to see the other shopper's item once the connection returns.
    await guest.setOffline(true);
    await addMarketItem(friend, 'Salz');
    await expect(offlineIndicator(friend)).toBeVisible();
    await expect(itemRow(owner, 'Salz')).toHaveCount(0);
    await addMarketItem(owner, 'Kaffee');
    await guest.setOffline(false);
    await expect(itemRow(owner, 'Salz')).toBeVisible({ timeout: 30_000 });
    await expect(itemRow(friend, 'Kaffee')).toBeVisible({ timeout: 30_000 });
    await friend.reload();
    await expect(itemRow(friend, 'Salz')).toBeVisible();
    await expect(itemRow(friend, 'Hafermilch')).toBeVisible();
    await expect(itemRow(friend, 'Kaffee')).toBeVisible();
    await expect(itemRow(friend, 'Parfüm')).toHaveCount(0);
    const friendApi = await apiAs(friendEmail);
    const privateRows = await friendApi.from('items').select('id').eq('name', 'Parfüm');
    expect(privateRows.error).toBeNull();
    expect(privateRows.data).toEqual([]);
    const lists = await friendApi.rpc('my_shopping_lists');
    expect(lists.error).toBeNull();
    expect(lists.data).toMatchObject([{ list_name: 'Gemeinsam', role: 'member' }]);
  } finally {
    try {
      await toggle(original);
    } finally {
      await host.close();
      await guest.close();
    }
  }
});
