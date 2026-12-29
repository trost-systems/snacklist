// Compatibility catalog reads and rejected management calls through the SDK's HTTP handler
// against the local stack (FG_DB_TEST=1 and SUPABASE_DB_URL).
import { assert, assertEquals, assertExists, assertStringIncludes } from '@std/assert';
import { createMcpHandler } from '@modelcontextprotocol/server';
import postgres from 'postgres';
import type { Auth } from '../_shared/auth.ts';
import { asUser, databaseUrl } from '../_shared/db.ts';
import type { Access } from '../_shared/premium.ts';
import { readSwitches } from './handler.ts';
import { buildServer } from './tools.ts';

const enabled = Deno.env.get('FG_DB_TEST') === '1';

type Item = { id: string; name: string; listId: string; tickedAt?: string };
type Result = { isError?: boolean; content: { text: string }[] };

async function call(
  auth: Auth,
  name: string,
  args: Record<string, unknown>,
): Promise<{ result?: Result; error?: { message: string } }> {
  const switches = await readSwitches(auth);
  const res = await createMcpHandler(() =>
    buildServer(
      auth,
      () => Promise.resolve<Access>('open'),
      () => Promise.resolve(),
      'de',
      switches,
    )
  ).fetch(
    new Request('http://edge/mcp', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        accept: 'application/json, text/event-stream',
        'mcp-protocol-version': '2025-11-25',
      },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 1,
        method: 'tools/call',
        params: { name, arguments: args },
      }),
    }),
  );
  assertEquals(res.status, 200);
  const text = await res.text();
  const data = text.split('\n').find((l) => l.startsWith('data: '));
  return JSON.parse(data ? data.slice(6) : text);
}

/** The answer of a call that must succeed. */
async function ok<T>(auth: Auth, name: string, args: Record<string, unknown>): Promise<T> {
  const { result } = await call(auth, name, args);
  assertExists(result, name);
  assertEquals(result.isError, undefined, `${name}: ${result.content[0]?.text}`);
  return JSON.parse(result.content[0]?.text ?? 'null') as T;
}

/** The text of a call that must fail as a tool error. */
async function refused(auth: Auth, name: string, args: Record<string, unknown>): Promise<string> {
  const { result } = await call(auth, name, args);
  assertEquals(result?.isError, true, `${name} ${JSON.stringify(args)} must fail`);
  return result?.content[0]?.text ?? '';
}

type Member = { auth: Auth; householdId: string };

/** Two users, each with a fresh household with dm, Lidl and Edeka, removed afterwards. */
async function withTwo(
  work: (sql: postgres.Sql, mine: Member, theirs: Member) => Promise<void>,
) {
  const sql = postgres(databaseUrl(), { max: 1, prepare: false, onnotice: () => {} });
  const users = [crypto.randomUUID(), crypto.randomUUID()];
  const log = console.log;
  console.log = () => {};
  try {
    const members = [];
    for (const userId of users) {
      await sql`insert into auth.users (id, email) values (${userId}, ${`${userId}@fg-test.invalid`})`;
      const householdId = await asUser(userId, async (tx) => {
        const [row] = await tx<{ id: string }[]>`
          select id from public.create_household(p_name => '345', p_default_stores => true)`;
        assertExists(row);
        return row.id;
      });
      members.push({
        auth: { userId, householdId, via: 'pat', scopes: ['read', 'write'] as const } as Auth,
        householdId,
      });
    }
    const [mine, theirs] = members;
    assertExists(mine);
    assertExists(theirs);
    await work(sql, mine, theirs);
  } finally {
    console.log = log;
    for (const userId of users) {
      await sql`delete from public.households where id in (
        select household_id from public.household_members where user_id = ${userId})`;
      await sql`delete from auth.users where id = ${userId}`;
    }
    await sql.end();
  }
}

const test = (name: string, fn: () => Promise<void>) =>
  Deno.test({ name, ignore: !enabled, sanitizeResources: false, sanitizeOps: false, fn });

test('list_recent shows the ticked things once, newest first; suggest_items the usuals', () =>
  withTwo(async (_sql, { auth }, theirs) => {
    const { added } = await ok<{ added: Item[] }>(auth, 'add_items', {
      items: [{ name: 'Milch' }, { name: 'Brot' }, { name: 'Brötchen' }],
    });
    await ok(auth, 'tick_items', { items: ['Milch'] });
    await ok(auth, 'tick_items', { items: ['Brot'] });
    await ok(auth, 'tick_items', { items: ['Brötchen'] });
    await ok(auth, 'add_items', { items: [{ name: 'Brötchen' }] });

    const recent = await ok<{ list: string; items: Item[] }>(auth, 'list_recent', {});
    assertEquals(recent.list, 'Einkaufsliste');
    assertEquals(recent.items.map((i) => i.name), ['Brot', 'Milch'], 'Brötchen is open again');
    assert(recent.items.every((i) => typeof i.tickedAt === 'string'));
    assertEquals(
      recent.items.map((i) => i.id).sort(),
      added.filter((i) => i.name !== 'Brötchen').map((i) => i.id).sort(),
      'the ticked rows, by id, for untick_items',
    );
    assertEquals((await ok<{ items: Item[] }>(auth, 'list_recent', { limit: 1 })).items.length, 1);
    assertEquals((await ok<{ items: Item[] }>(theirs.auth, 'list_recent', {})).items, []);

    const usuals = await ok<{ name: string; due: boolean; uses: number }[]>(
      auth,
      'suggest_items',
      { prefix: 'br' },
    );
    assertEquals(usuals.map((u) => u.name), ['Brot'], 'Brötchen is open, Milch has no br');
    assertEquals((await ok<unknown[]>(theirs.auth, 'suggest_items', {})).length, 0);
  }));

test("suggest_items due: true is the app's due set, not the due ones among the first limit", () =>
  withTwo(async (sql, { auth, householdId }) => {
    const daily = Array.from({ length: 12 }, (_, i) => `Tagesding${i}`);
    const due = ['Käse', 'Milch', 'Joghurt'];
    const { added } = await ok<{ added: Item[] }>(auth, 'add_items', {
      items: [...daily, ...due].map((name) => ({ name })),
    });
    // Twelve daily usuals outrank three due ones (gap 10 days, last bought 10 days ago).
    for (const item of added) {
      const days = daily.includes(item.name) ? [0, 1, 2, 3, 4] : [20, 10];
      await sql`update public.items set status = 'bought', bought_at = now() where id = ${item.id}`;
      await sql`delete from public.item_events where item_id = ${item.id} and action = 'bought'`;
      for (const d of days) {
        await sql`insert into public.item_events (household_id, item_id, action, item_name, created_at)
          values (${householdId}, ${item.id}, 'bought', ${item.name},
                  now() - ${d} * interval '1 day' - interval '1 minute')`;
      }
    }
    const usuals = (args: Record<string, unknown>) =>
      ok<{ name: string; due: boolean }[]>(auth, 'suggest_items', args);
    const top = await usuals({});
    assert(!due.every((n) => top.some((u) => u.name === n && u.due)), 'the first 10 miss some');
    const dueOnly = await usuals({ due: true });
    assertEquals(dueOnly.map((u) => u.name).sort(), [...due].sort());
    assert(dueOnly.every((u) => u.due));
    assertEquals((await usuals({ due: true, limit: 2 })).length, 2);
  }));

test('list_categories reads the store layout within one household', () =>
  withTwo(async (sql, { auth }, theirs) => {
    const read = await ok<{ name: string; hidden: boolean }[]>(auth, 'list_categories', {
      store: 'dm',
    });
    assertEquals(read[0]?.name, '👶 Drogerie');
    assertEquals(read.find((c) => c.name === 'Kühlregal')?.hidden, true);

    const [their] = await sql<{ id: string }[]>`
      select id from public.stores where household_id = ${theirs.householdId} and name = 'dm'`;
    assertExists(their);
    assertStringIncludes(
      await refused(auth, 'list_categories', { store: their.id }),
      'nicht gefunden',
    );
  }));

test('compatibility catalog rejects list and store management without changing data', () =>
  withTwo(async (_sql, { auth }) => {
    const snapshot = async () => ({
      lists: await ok(auth, 'list_lists', {}),
      stores: await ok(auth, 'list_stores', {}),
      layout: await ok(auth, 'list_categories', { store: 'dm' }),
    });
    const before = await snapshot();
    for (
      const [tool, args] of [
        ['create_list', { name: 'Baumarkt' }],
        ['rename_list', { list: 'Einkaufsliste', name: 'Woche' }],
        ['add_store', { name: 'Rewe' }],
        ['rename_store', { store: 'dm', name: 'dm Markt' }],
        ['set_store_layout', { store: 'dm', categories: ['Kühlregal'] }],
      ] as const
    ) {
      const { result, error } = await call(auth, tool, args);
      const text = JSON.stringify(result ?? error);
      assert(/not found|unknown/i.test(text), `${tool}: ${text}`);
    }
    assertEquals(await snapshot(), before);
  }));

test('review 0: a member of two households acts in the one a call names, else its default', () =>
  withTwo(async (sql, mine, theirs) => {
    // RLS lets this member see both households: only the household filters keep a call in one.
    await sql`insert into public.household_members (household_id, user_id, role)
              values (${theirs.householdId}, ${mine.auth.userId}, 'member')`;
    const auth: Auth = {
      userId: mine.auth.userId,
      householdId: mine.auth.householdId,
      via: 'oauth',
      clientId: crypto.randomUUID(),
      sessionId: crypto.randomUUID(),
    };
    const there = { household: theirs.householdId };
    await ok(theirs.auth, 'add_items', { items: [{ name: 'Fremdbrot' }] });
    await ok(theirs.auth, 'tick_items', { items: ['Fremdbrot'] });
    await ok(auth, 'add_items', { items: [{ name: 'Eigenmilch' }] });
    await ok(auth, 'tick_items', { items: ['Eigenmilch'] });

    const recent = async (args: Record<string, unknown>) =>
      (await ok<{ items: Item[] }>(auth, 'list_recent', args)).items.map((i) => i.name);
    assertEquals(await recent({}), ['Eigenmilch'], 'list_recent: the default household');
    assertEquals(await recent(there), ['Fremdbrot'], 'list_recent: the household named');
    const usual = async (args: Record<string, unknown>) =>
      (await ok<{ name: string }[]>(auth, 'suggest_items', args)).map((u) => u.name);
    assertEquals(await usual({}), ['Eigenmilch']);
    assertEquals(await usual(there), ['Fremdbrot']);

    const [theirStore] = await sql<{ id: string }[]>`
      select id from public.stores where household_id = ${theirs.householdId} and name = 'dm'`;
    assertExists(theirStore);
    assertStringIncludes(
      await refused(auth, 'list_categories', { store: theirStore.id }),
      'nicht gefunden',
      'list_categories by id, no household',
    );
    await ok(auth, 'list_categories', { store: theirStore.id, ...there });
  }));
