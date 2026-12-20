// Real app, Auth, Postgres and realtime. Only this test's browser has the
// client flag. An empty account must be able to create and share its first list.
import { Client, StreamableHTTPClientTransport, UnauthorizedError } from '@modelcontextprotocol/client';
import { deadlineFetch } from './deadline';
import { expect, type Page, test } from './fixtures';
import { call, callbackParams, callExpectingError, connectWithToken, mcpUrl, openAuthorization, TestOAuthProvider, timedFetch } from './mcp-helpers';
import {
  addItem, adminClient, apiAs, fakeCollector, firstOf, invitePath, itemRow,
  must, newEmail, openMore, publishableKey, screenshot, shownInviteCodes, signUp, supabaseUrl, typeInto,
} from './helpers';

const phone = { width: 358, height: 812 };
const flags = { 'independent-lists': true, 'joiner-direct-list': true };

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

test('direct sharing gives a friend only the trip and removes its cached items after reconnect', async ({ browser, baseURL }) => {
  test.setTimeout(120_000);
  const admin = adminClient();
  const toggle = async (enabled: boolean) => {
    const { error } = await admin.from('app_switches').update({ enabled }).eq('key', 'independent_lists');
    if (error) throw error;
  };
  const host = await browser.newContext({ viewport: phone });
  const guest = await browser.newContext({ viewport: phone });
  const alice = newEmail('list-host');
  const bob = newEmail('list-friend');
  try {
    await toggle(true);
    await fakeCollector(host, { flags });
    await fakeCollector(guest, { flags });
    const owner = await host.newPage();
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
    const adopted = await admin.rpc('adopt_shopping_lists', { p_household: scope });
    expect(adopted.error).toBeNull();
    expect(adopted.data).toBe(1);
    await owner.reload();
    await owner.getByRole('button', { name: 'Geschenke' }).click();
    await owner.getByRole('button', { name: /^Hütte/ }).first().click();
    await expect(itemRow(owner, 'Grillkohle')).toBeVisible();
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
