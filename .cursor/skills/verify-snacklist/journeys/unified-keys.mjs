// Feature ai-assistants, sub-feature ai-unified-keys (job 397, AU1; the page's layout since job 500):
// one personal key works on MCP and the API, but Integrationen & Zugänge keeps two sections. Plain
// launch (the flag is full since 2026-11-23). It turns integration_lock off for the run (what a member
// with Premium of their own gets; the seeded members have none). With the server switch
// app_switches.unified_keys off and on alike the page shows „MCP-Server“ (the household line, the
// MCP URL, the MCP tokens, „Zugriffsschlüssel erstellen“) and „API“ (the household line, the API URL,
// the API keys with their scopes, „API-Schlüssel erstellen“); an MCP token made before stays under
// MCP without a scope label, a new read-only API key shows under API. Over HTTP with the switch on:
// the read-only key reads on MCP and gets a tool error saying it can only read on a write; the old
// MCP token reads and writes on the API. At 20 active keys (MCP and API together) both create
// buttons answer „Höchstens 20 aktive Zugriffsschlüssel. Widerrufe erst einen.“ Leaves the
// switches as it found them.
//
//   node journeys/unified-keys.mjs <evidence dir> [--lang de|en]
import process from 'node:process';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { apiAs, capture, flagOn, instance, logger, member, openApp, openTab, repo, reveal, signIn, typeInto } from '../helpers/lib.mjs';

const [dir, ...rest] = process.argv.slice(2);
const lang = rest.includes('--lang') ? rest[rest.indexOf('--lang') + 1] : 'de';
if (!dir) throw new Error('usage: unified-keys.mjs <evidence dir> [--lang de|en]');
if (!flagOn('unified-keys')) throw new Error('launch with VH_DEFINES="FLAGS_ON=unified-keys"');

const log = logger(dir);
const inst = instance();
const user = member(inst);
const project = /^project_id = "(.*)"$/m.exec(readFileSync(join(repo, 'supabase/config.toml'), 'utf8'))[1];
const sql = (query) =>
  execFileSync('docker', ['exec', '-i', `supabase_db_${project}`, 'psql', '-U', 'postgres', '-v', 'ON_ERROR_STOP=1', '-tA'], {
    input: query,
    encoding: 'utf8',
  }).trim();
const switches = sql(`select string_agg(key || '=' || enabled, ',') from public.app_switches where key in ('unified_keys', 'public_api', 'integration_lock')`);
const setSwitch = (key, on) => sql(`update public.app_switches set enabled = ${on} where key = '${key}'`);
const household = sql(`select name from public.households where id = '${user.householdId}'`);
const FILLER = 'cap-filler';

async function mcp(token, name, args) {
  const res = await fetch(`${inst.apiUrl}/functions/v1/mcp`, {
    method: 'POST',
    headers: {
      authorization: `Bearer ${token}`,
      'content-type': 'application/json',
      accept: 'application/json, text/event-stream',
      'mcp-protocol-version': '2025-11-25',
      'accept-language': lang,
    },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } }),
  });
  const text = await res.text();
  const data = text.split('\n').find((l) => l.startsWith('data: '));
  return { status: res.status, body: JSON.parse(data ? data.slice(6) : text) };
}

// A ListTile merges its title and subtitle into one label on web.
const shown = (page, re) => page.getByLabel(re).or(page.getByText(re)).first();
const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const apiCall = async (token, method, body) => {
  const res = await fetch(`${inst.apiUrl}/functions/v1/api/v1/items`, {
    method,
    headers: { authorization: `Bearer ${token}`, ...(body ? { 'content-type': 'application/json' } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: res.status, body: await res.json().catch(() => null) };
};

setSwitch('public_api', true);
setSwitch('integration_lock', false);
setSwitch('unified_keys', false);
const api = await apiAs(inst, user);
const made = await api.rpc('create_personal_access_token', { p_name: 'Claude', p_household: user.householdId });
if (made.error) throw new Error(`create_personal_access_token: ${made.error.message}`);
const oldToken = made.data[0].token;
const oldId = made.data[0].id;
log('an MCP token „Claude“ made as an older app build does (create_personal_access_token)');

const { browser, page, L, errors } = await openApp(inst, { lang, videoDir: dir });
let failed = null;
let newId = null;
const openAccess = async () => {
  await openTab(page, L, 'tabMore');
  await page.getByRole('button', { name: new RegExp(`^${escape(L('accessTitle'))}`) }).first().click();
};
const top = async (locator) => (await locator.boundingBox())?.y ?? Number.NaN;
// The two sections and their parts, in this order on the page; the old token under MCP.
const twoSections = async (state) => {
  const mcpCreate = page.getByRole('button', { name: L('createToken'), exact: true });
  const apiCreate = page.getByRole('button', { name: L('createApiKey'), exact: true });
  await mcpCreate.waitFor({ timeout: 15_000 });
  await apiCreate.waitFor();
  const households = await page.getByText(L('accessHousehold', { household }), { exact: true }).count();
  if (households !== 2) throw new Error(`${state}: ${households} household lines „${L('accessHousehold', { household })}“, not 2`);
  await shown(page, new RegExp(escape(L('accessKeysMcpBody')))).waitFor();
  await shown(page, new RegExp(escape(L('accessKeysApiBody')))).waitFor();
  const mcpHeader = page.getByText(L('mcpServer'), { exact: true }).first();
  const apiHeader = page.getByText(L('apiHeader'), { exact: true }).first();
  const claude = page.getByRole('button', { name: L('revokeToken', { name: 'Claude' }) });
  const [m, c, mc, a, ac] = [await top(mcpHeader), await top(claude), await top(mcpCreate), await top(apiHeader), await top(apiCreate)];
  if (!(m < c && c < mc && mc < a && a < ac)) {
    throw new Error(`${state}: order MCP header ${m}, Claude ${c}, MCP create ${mc}, API header ${a}, API create ${ac}`);
  }
  if ((await shown(page, new RegExp(`· ${escape(L('apiScopeReadWrite'))} ·`)).count()) > 0) {
    throw new Error(`${state}: the MCP token shows a scope label`);
  }
  log(`${state}: „${L('mcpServer')}“ with „${L('accessHousehold', { household })}“, „Claude“ and „${L('createToken')}“, then „${L('apiHeader')}“ with its household line and „${L('createApiKey')}“`);
};

try {
  await signIn(page, L, user);
  await openAccess();
  await twoSections('switch off');
  await capture(page, dir, '01-switch-off-two-sections');

  setSwitch('unified_keys', true);
  await page.reload();
  await openAccess();
  await twoSections('switch on');
  await capture(page, dir, '02-switch-on-two-sections');

  const create = page.getByRole('button', { name: L('createApiKey'), exact: true });
  await reveal(page, create);
  await create.click();
  await typeInto(page.getByRole('textbox', { name: L('tokenName') }), 'Home Assistant');
  await page.getByRole('radio', { name: new RegExp(`^${escape(L('apiScopeRead'))}`) }).click();
  await capture(page, dir, '03-create-dialog');
  await page.getByRole('button', { name: L('create'), exact: true }).click();
  await page.getByText(L('apiKeyCreated')).waitFor({ timeout: 15_000 });
  const secret = (await page.getByText(/^fgp_[A-Za-z0-9_-]{43}$/).textContent()).trim();
  log(`„${L('apiKeyCreated')}“ shows the key once`);
  await page.getByRole('button', { name: L('done') }).click();
  await page.getByText(/^fgp_/).waitFor({ state: 'detached' });
  await shown(page, new RegExp(`· ${escape(L('apiScopeRead'))} ·`)).waitFor();
  const homeAssistant = page.getByRole('button', { name: L('revokeToken', { name: 'Home Assistant' }) });
  const apiTop = await top(page.getByText(L('apiHeader'), { exact: true }).first());
  if (!(apiTop < (await top(homeAssistant)))) throw new Error('the new API key is not listed under „API“');
  log(`the read-only key „Home Assistant“ listed under „${L('apiHeader')}“ as „${L('apiScopeRead')}“`);
  await capture(page, dir, '04-keys-in-their-sections');
  const rows = await api.from('personal_access_tokens').select('id, name, kind, scopes').is('revoked_at', null);
  log(`rows: ${JSON.stringify(rows.data.map(({ name, kind, scopes }) => ({ name, kind, scopes })))}`);
  newId = rows.data.find((r) => r.name === 'Home Assistant')?.id ?? null;

  const read = await mcp(secret, 'list_items', {});
  if (read.body.result?.isError) throw new Error(`read-only key on MCP list_items: ${JSON.stringify(read.body)}`);
  log(`MCP list_items with the read-only key: HTTP ${read.status}, a result`);
  const write = await mcp(secret, 'add_items', { items: [{ name: 'Kefir' }] });
  const refusal = write.body.result;
  if (!refusal?.isError || refusal.structuredContent?.error !== 'insufficient_scope') {
    throw new Error(`read-only key on MCP add_items: ${JSON.stringify(write.body)}`);
  }
  log(`MCP add_items with the read-only key: HTTP ${write.status}, tool error „${refusal.content[0].text}“, ${JSON.stringify(refusal.structuredContent)}`);
  const oldRead = await apiCall(oldToken, 'GET');
  const oldWrite = await apiCall(oldToken, 'POST', { items: [{ name: 'Kefir' }] });
  const newWrite = await apiCall(secret, 'POST', { items: [{ name: 'Kefir' }] });
  log(`API with the old MCP token: GET ${oldRead.status}, POST ${oldWrite.status}; with the read-only key: POST ${newWrite.status} ${newWrite.body?.error?.code}`);
  if (oldRead.status !== 200 || oldWrite.status !== 201 || newWrite.status !== 403) throw new Error('API answers differ');

  // Job 500 S1: „Zugriffsschlüssel erstellen“ asks too, „Nur lesen“ first. Read only is an api key
  // with {read} (the server makes every pat read-and-write), listed under „API“, refused writes on MCP;
  // read and write is a pat, listed under „MCP-Server“, and writes.
  const viaMcp = async (name, write) => {
    const button = page.getByRole('button', { name: L('createToken'), exact: true });
    await reveal(page, button);
    await button.click();
    const readRadio = page.getByRole('radio', { name: new RegExp(`^${escape(L('apiScopeRead'))}`) });
    if (!(await readRadio.isChecked())) throw new Error(`„${L('createToken')}“: „${L('apiScopeRead')}“ is not preselected`);
    await typeInto(page.getByRole('textbox', { name: L('tokenName') }), name);
    if (write) await page.getByRole('radio', { name: new RegExp(`^${escape(L('apiScopeReadWrite'))}`) }).click();
    await page.getByRole('button', { name: L('create'), exact: true }).click();
    await page.getByText(L('tokenCreated')).waitFor({ timeout: 15_000 });
    const key = (await page.getByText(/^fgp_[A-Za-z0-9_-]{43}$/).textContent()).trim();
    await page.getByRole('button', { name: L('done') }).click();
    await page.getByText(/^fgp_/).waitFor({ state: 'detached' });
    const row = (await api.from('personal_access_tokens').select('kind, scopes').eq('name', name).is('revoked_at', null)).data?.[0];
    const tile = page.getByRole('button', { name: L('revokeToken', { name }) });
    await reveal(page, tile);
    const under = (await top(tile)) > (await top(page.getByText(L('apiHeader'), { exact: true }).first())) ? 'API' : 'MCP-Server';
    const added = await mcp(key, 'add_items', { items: [{ name: 'Kefir' }] });
    log(`„${L('createToken')}“ with ${write ? `„${L('apiScopeReadWrite')}“` : `the preselected „${L('apiScopeRead')}“`}: row ${JSON.stringify(row)}, listed under ${under}; MCP add_items: ${added.body.result?.isError ? JSON.stringify(added.body.result.structuredContent) : 'added'}`);
    return { row, under, refused: added.body.result?.structuredContent?.error === 'insufficient_scope', ok: added.status === 200 && !added.body.result?.isError };
  };
  const readOnly = await viaMcp('MCP lesen', false);
  if (readOnly.row?.kind !== 'api' || readOnly.row?.scopes?.join() !== 'read' || readOnly.under !== 'API' || !readOnly.refused) {
    throw new Error(`read-only MCP key: ${JSON.stringify(readOnly)}`);
  }
  await capture(page, dir, '04b-mcp-read-only-under-api');
  const readWrite = await viaMcp('MCP schreiben', true);
  if (readWrite.row?.kind !== 'pat' || readWrite.under !== 'MCP-Server' || !readWrite.ok) {
    throw new Error(`read-and-write MCP key: ${JSON.stringify(readWrite)}`);
  }
  sql(`update public.personal_access_tokens set revoked_at = now() where user_id = '${user.id}' and name in ('MCP lesen', 'MCP schreiben') and revoked_at is null`);
  await page.reload();
  await openAccess();

  // The shared cap: Claude (pat) and Home Assistant (api) plus 18 fillers, half of each kind.
  sql(`
    insert into public.personal_access_tokens (household_id, user_id, name, token_hash, token_hint, kind, scopes)
    select '${user.householdId}', '${user.id}', '${FILLER}', encode(extensions.digest(gen_random_uuid()::text, 'sha256'), 'hex'), 'fill',
      case when n % 2 = 0 then 'pat' else 'api' end, '{read,write}'
    from generate_series(1, 18) n;
  `);
  await page.reload();
  await openAccess();
  // With 20 keys the lazy list builds the API section's button only once it scrolls near: wait for the
  // MCP heading, which is always built, then reveal the button.
  await page.getByText(L('mcpServer'), { exact: true }).first().waitFor({ timeout: 15_000 });
  for (const [button, dialogRadio] of [[L('createToken'), false], [L('createApiKey'), true]]) {
    const target = page.getByRole('button', { name: button, exact: true });
    await reveal(page, target);
    await target.click();
    await typeInto(page.getByRole('textbox', { name: L('tokenName') }), 'Zu viel');
    if (dialogRadio) await page.getByRole('radio', { name: new RegExp(`^${escape(L('apiScopeRead'))}`) }).click();
    await page.getByRole('button', { name: L('create'), exact: true }).click();
    await shown(page, new RegExp(`^${escape(L('tooManyAccessKeys'))}`)).waitFor({ timeout: 15_000 });
    log(`20 active keys: „${button}“ answers „${L('tooManyAccessKeys')}“`);
    await capture(page, dir, dialogRadio ? '05b-cap-api' : '05a-cap-mcp');
    await page.getByText(new RegExp(`^${escape(L('tooManyAccessKeys'))}`)).first().waitFor({ state: 'detached', timeout: 15_000 }).catch(() => {});
  }
  const extra = sql(`select count(*) from public.personal_access_tokens where user_id = '${user.id}' and name = 'Zu viel'`);
  if (extra !== '0') throw new Error(`the cap let ${extra} more keys through`);
  sql(`update public.personal_access_tokens set revoked_at = now() where user_id = '${user.id}' and name = '${FILLER}' and revoked_at is null`);
  await page.reload();
  await openAccess();

  await reveal(page, homeAssistant);
  await homeAssistant.click();
  await page.getByText(L('revokeApiKeyTitle')).waitFor();
  await capture(page, dir, '06-revoke');
  // Probe only after the server answered the revoke: the row's button leaves the semantics tree as
  // soon as the dialog covers the page, before the PATCH lands (review 1: a false "still works").
  const revoked = page.waitForResponse((r) => r.url().includes('/rest/v1/personal_access_tokens') && r.request().method() === 'PATCH', { timeout: 15_000 });
  await page.getByRole('button', { name: L('revoke'), exact: true }).click();
  const answer = await revoked;
  log(`the revoke's PATCH answered ${answer.status()}`);
  if (!answer.ok()) throw new Error(`the revoke failed: HTTP ${answer.status()}`);
  await homeAssistant.waitFor({ state: 'detached' });
  const after = await mcp(secret, 'list_items', {});
  log(`after the revoke the key gets HTTP ${after.status} on MCP`);
  if (after.status !== 401) throw new Error('a revoked key still works');
  if (errors.length) throw new Error(`page errors: ${errors.join('; ')}`);
} catch (error) {
  failed = error;
  await capture(page, dir, '99-failure').catch(() => {});
} finally {
  await page.context().close();
  await browser.close();
  sql(`delete from public.items where name = 'Kefir' and household_id = '${user.householdId}'`);
  sql(`update public.personal_access_tokens set revoked_at = now() where user_id = '${user.id}' and revoked_at is null and (id in ('${oldId}'${newId ? `, '${newId}'` : ''}) or name in ('${FILLER}', 'Zu viel', 'MCP lesen', 'MCP schreiben'))`);
  for (const pair of switches.split(',')) {
    const [key, on] = pair.split('=');
    setSwitch(key, on === 'true');
  }
}
if (failed) {
  log(`FAIL: ${failed.message}`);
  process.exit(1);
}
log('PASS');
