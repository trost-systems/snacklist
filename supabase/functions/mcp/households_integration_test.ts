// Job 169b: the MCP tools for a user in several households, through the SDK's streamable HTTP
// handler as a client sees it. list_households names them; "household" (id or name in any case) picks
// one, the default without it; a personal access token stays in its own household; the premium
// gate asks about the household a call acts in. Runs with FG_DB_TEST=1 and SUPABASE_DB_URL (db gate).
import { assert, assertEquals } from '@std/assert';
import { createMcpHandler } from '@modelcontextprotocol/server';
import postgres from 'postgres';
import type { Auth } from '../_shared/auth.ts';
import { databaseUrl } from '../_shared/db.ts';
import type { Access } from '../_shared/premium.ts';
import { readSwitches } from './handler.ts';
import { buildServer, type Gate, premiumRequired, type Switches } from './tools.ts';

const enabled = Deno.env.get('FG_DB_TEST') === '1';

type Result = { isError?: boolean; content: { text: string }[] };

async function call(
  auth: Auth,
  gate: Gate,
  name: string,
  args?: Record<string, unknown>,
  switches?: Switches,
): Promise<Result> {
  const res = await createMcpHandler(() =>
    buildServer(auth, gate, () => Promise.resolve(), 'de', switches)
  ).fetch(
    new Request('http://edge/mcp', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        accept: 'application/json, text/event-stream',
        'mcp-protocol-version': '2025-06-18',
      },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 1,
        method: 'tools/call',
        params: { name, arguments: args ?? {} },
      }),
    }),
  );
  assertEquals(res.status, 200);
  const text = await res.text();
  const data = text.split('\n').find((l) => l.startsWith('data: '));
  return JSON.parse(data ? data.slice(6) : text).result as Result;
}

const open: Gate = () => Promise.resolve<Access>('open');

/** Peter in Zuhause (default) and Sommerfest (with Lea); Lea's own household Bei Lea. */
async function withPeter(
  work: (s: { peter: string; ids: Record<string, string> }) => Promise<void>,
) {
  const sql = postgres(databaseUrl(), { max: 1, prepare: false, onnotice: () => {} });
  const peter = crypto.randomUUID();
  const lea = crypto.randomUUID();
  const ids: Record<string, string> = {};
  try {
    for (const id of [peter, lea]) {
      await sql`insert into auth.users (id, email) values (${id}, ${`${id}@fg-test.invalid`})`;
    }
    for (
      const [name, owner, others] of [
        ['Zuhause', peter, []],
        ['Sommerfest', peter, [lea]],
        ['Bei Lea', lea, []],
      ] as const
    ) {
      const [row] = await sql<{ id: string }[]>`
        insert into public.households (name, created_by) values (${name}, ${owner}) returning id`;
      const id = row?.id ?? '';
      ids[name] = id;
      await sql`insert into public.household_members (household_id, user_id, role, joined_at)
        values (${id}, ${owner}, 'owner', now() - make_interval(days => ${
        3 - Object.keys(ids).length
      }))`;
      for (const other of others) {
        await sql`insert into public.household_members (household_id, user_id) values (${id}, ${other})`;
      }
      await sql`select public.seed_household(${id}, false)`;
    }
    await sql`insert into public.items (household_id, name) values
      (${ids.Zuhause ?? ''}, 'Milch'), (${ids.Sommerfest ?? ''}, 'Bratwurst')`;
    await work({ peter, ids });
  } finally {
    await sql`delete from public.households where created_by in (${peter}, ${lea})`;
    await sql`delete from auth.users where id in (${peter}, ${lea})`;
    await sql.end();
  }
}

const oauth = (userId: string, householdId: string): Auth => ({
  userId,
  householdId,
  via: 'oauth',
  clientId: 'c',
  sessionId: crypto.randomUUID(),
});

const items = (r: Result) =>
  (JSON.parse(r.content[0]?.text ?? '{}') as { items: { name: string }[] }).items.map((i) =>
    i.name
  );

const test = (name: string, fn: () => Promise<void>) =>
  Deno.test({ name, ignore: !enabled, sanitizeResources: false, sanitizeOps: false, fn });

test('list_households names every household with members and the default', () =>
  withPeter(async ({ peter, ids }) => {
    const r = await call(oauth(peter, ids.Zuhause ?? ''), open, 'list_households');
    assertEquals(r.isError, undefined);
    assertEquals(JSON.parse(r.content[0]?.text ?? '[]'), [
      { id: ids.Zuhause, name: 'Zuhause', members: 1, default: true },
      { id: ids.Sommerfest, name: 'Sommerfest', members: 2, default: false },
    ]);
  }));

test('household picks the list by name in any case or id; without it the default', () =>
  withPeter(async ({ peter, ids }) => {
    const auth = oauth(peter, ids.Zuhause ?? '');
    assertEquals(items(await call(auth, open, 'list_items')), ['Milch']);
    assertEquals(items(await call(auth, open, 'list_items', { household: 'Sommerfest' })), [
      'Bratwurst',
    ]);
    assertEquals(items(await call(auth, open, 'list_items', { household: ids.Sommerfest })), [
      'Bratwurst',
    ]);
    for (const household of ['sommerfest', ' SOMMERFEST ']) {
      assertEquals(items(await call(auth, open, 'list_items', { household })), ['Bratwurst']);
    }
    const added = await call(auth, open, 'add_items', {
      items: [{ name: 'Senf' }],
      household: 'Sommerfest',
    });
    assertEquals(added.isError, undefined);
    assertEquals(
      items(await call(auth, open, 'list_items', { household: 'Sommerfest' })).sort(),
      ['Bratwurst', 'Senf'],
    );
    assertEquals(items(await call(auth, open, 'list_items')), ['Milch'], 'the default untouched');
  }));

test('a household the user is not in, or a loose name, is a tool error naming theirs', () =>
  withPeter(async ({ peter, ids }) => {
    const auth = oauth(peter, ids.Zuhause ?? '');
    for (const household of ['Bei Lea', ids['Bei Lea'] ?? '', 'Sommer']) {
      const r = await call(auth, open, 'list_stores', { household });
      assertEquals(r.isError, true, household);
      assertEquals(
        r.content[0]?.text,
        `Kein Haushalt "${household}". Deine Haushalte: Zuhause, Sommerfest`,
      );
    }
  }));

test('a personal access token stays in the household it was made in', () =>
  withPeter(async ({ peter, ids }) => {
    const auth: Auth = {
      userId: peter,
      householdId: ids.Sommerfest ?? '',
      via: 'pat',
      scopes: ['read', 'write'] as const,
    };
    const listed = await call(auth, open, 'list_households');
    assertEquals(JSON.parse(listed.content[0]?.text ?? '[]'), [
      { id: ids.Sommerfest, name: 'Sommerfest', members: 2, default: true },
    ]);
    assertEquals(items(await call(auth, open, 'list_items')), ['Bratwurst']);
    const r = await call(auth, open, 'list_items', { household: 'Zuhause' });
    assertEquals(r.isError, true);
    assertEquals(r.content[0]?.text, 'Dieser Zugriffstoken gilt nur für den Haushalt Sommerfest.');
  }));

test('list_households answers with a locked default, so an unlocked household can be found', () =>
  withPeter(async ({ peter, ids }) => {
    const locked: Gate = () => Promise.resolve('locked');
    const r = await call(oauth(peter, ids.Zuhause ?? ''), locked, 'list_households');
    assertEquals(r.isError, undefined);
    assertEquals(
      (JSON.parse(r.content[0]?.text ?? '[]') as { name: string }[]).map((h) => h.name),
      ['Zuhause', 'Sommerfest'],
    );
  }));

test('the premium gate asks about the household the call acts in', () =>
  withPeter(async ({ peter, ids }) => {
    const asked: string[] = [];
    const onlySommerfest: Gate = (household) => {
      asked.push(household);
      return Promise.resolve(household === ids.Sommerfest ? 'open' : 'locked');
    };
    const auth = oauth(peter, ids.Zuhause ?? '');
    const locked = await call(auth, onlySommerfest, 'list_items');
    assertEquals([locked.isError, locked.content[0]?.text], [true, premiumRequired.de]);
    const unlocked = await call(auth, onlySommerfest, 'list_items', { household: 'Sommerfest' });
    assert(!unlocked.isError);
    assertEquals(asked, [ids.Zuhause, ids.Sommerfest]);
  }));

// Job 169b W3: several lists per household.
const text = (r: Result) => JSON.parse(r.content[0]?.text ?? '{}');

test('list_lists names the lists; "list" picks one, the default list (none chosen: the first) without it', () =>
  withPeter(async ({ peter, ids }) => {
    const sql = postgres(databaseUrl(), { max: 1, prepare: false, onnotice: () => {} });
    try {
      await sql`insert into public.lists (household_id, name, position) values
        (${ids.Sommerfest ?? ''}, 'Getränke', 1), (${ids['Bei Lea'] ?? ''}, 'Leas Liste', 1)`;
    } finally {
      await sql.end();
    }
    const auth = oauth(peter, ids.Zuhause ?? '');
    const lists = await call(auth, open, 'list_lists', { household: 'Sommerfest' });
    assertEquals(
      text(lists).map((l: { name: string; default: boolean }) => [l.name, l.default]),
      [['Einkaufsliste', true], ['Getränke', false]],
    );

    const added = await call(auth, open, 'add_items', {
      household: 'Sommerfest',
      list: 'getränke',
      items: [{ name: 'Bratwurst' }, { name: 'Apfelschorle' }],
    });
    const { added: fresh, alreadyOnList } = text(added);
    assertEquals(
      fresh.map((i: { name: string }) => i.name),
      ['Bratwurst', 'Apfelschorle'],
      'Bratwurst is open on the default list, not on Getränke: added there',
    );
    assertEquals(alreadyOnList, []);
    const getraenke = text(lists).find((l: { name: string }) => l.name === 'Getränke').id;
    assert(fresh.every((i: { listId: string }) => i.listId === getraenke), 'items carry listId');

    assertEquals(items(await call(auth, open, 'list_items', { household: 'Sommerfest' })), [
      'Bratwurst',
    ]);
    const drinks = await call(auth, open, 'list_items', {
      household: 'Sommerfest',
      list: getraenke,
    });
    assertEquals(text(drinks).list, 'Getränke');
    assertEquals(items(drinks).sort(), ['Apfelschorle', 'Bratwurst']);
    assertEquals(text(drinks).counts, { open: 2, checkedLast24h: 0 }, "counts are the list's");

    const ticked = await call(auth, open, 'tick_items', {
      household: 'Sommerfest',
      list: 'Getränke',
      items: ['Bratwurst'],
    });
    assertEquals(text(ticked).ticked.map((i: { listId: string }) => i.listId), [getraenke]);
    assertEquals(
      items(await call(auth, open, 'list_items', { household: 'Sommerfest' })),
      ['Bratwurst'],
      "ticking on Getränke leaves the default list's Bratwurst open",
    );

    // An id from list_items with "list" works without it; a name means the default list.
    const schorle = text(drinks).items.find((i: { name: string }) => i.name === 'Apfelschorle').id;
    const byName = await call(auth, open, 'tick_items', {
      household: 'Sommerfest',
      items: ['Apfelschorle'],
    });
    assertEquals(text(byName).ticked, [], 'Apfelschorle is not on the default list');
    const moved = await call(auth, open, 'move_item', {
      household: 'Sommerfest',
      item: schorle,
      category: 'Getränke',
    });
    assert(!moved.isError, moved.content[0]?.text);
    assertEquals([text(moved).id, text(moved).category], [schorle, 'Getränke']);
    const byId = await call(auth, open, 'tick_items', {
      household: 'Sommerfest',
      items: [schorle],
    });
    assertEquals(text(byId).ticked.map((i: { id: string }) => i.id), [schorle]);
    assertEquals(text(byId).notFound, []);
    const sommerfestBratwurst =
      text(await call(auth, open, 'list_items', { household: 'Sommerfest' }))
        .items[0].id;
    const elsewhere = await call(auth, open, 'tick_items', {
      household: 'Zuhause',
      items: [sommerfestBratwurst],
    });
    assertEquals(text(elsewhere).ticked, [], "another household's item id is not found");

    const foreign = await call(auth, open, 'list_items', {
      household: 'Sommerfest',
      list: 'Leas Liste',
    });
    assertEquals(foreign.isError, true, "another household's list is not found");
    assert(
      foreign.content[0]?.text.includes('Einkaufsliste, Getränke'),
      'the error names the lists',
    );
  }));

test('individual lists: a new private default is invisible to an existing agent', () =>
  withPeter(async ({ peter, ids }) => {
    const sql = postgres(databaseUrl(), { max: 1, prepare: false, onnotice: () => {} });
    const clientId = crypto.randomUUID();
    const first = ids.Zuhause ?? '';
    const second = ids.Sommerfest ?? '';
    try {
      await sql`insert into auth.oauth_clients(id,registration_type,redirect_uris,grant_types,client_name,client_type,token_endpoint_auth_method)
        values (${clientId},'dynamic','https://example.com/cb','authorization_code','List agent','public','none')`;
      await sql`update public.lists set name='Groceries' where household_id=${first}`;
      await sql`update public.lists set name='Gifts' where household_id=${second}`;
      await sql`select public.adopt_shopping_lists(${second})`;
      await sql`insert into auth.oauth_consents(id,user_id,client_id,scopes) values
        (gen_random_uuid(),${peter},${clientId},'openid')`;
      const auth: Auth = {
        via: 'oauth',
        clientId,
        sessionId: crypto.randomUUID(),
        userId: peter,
        householdId: second,
      };
      // Approval has reached Auth but the shopper's choice has not reached
      // Snacklist yet. Neither the old group nor a later migration grants it.
      assertEquals(text(await call(auth, open, 'list_lists')), []);
      await sql`select public.adopt_shopping_lists(${first})`;
      assertEquals(text(await call(auth, open, 'list_lists')), []);
      await sql.begin(async (tx) => {
        await tx`select set_config('request.jwt.claims', ${
          JSON.stringify({
            sub: peter,
            role: 'authenticated',
            session_id: crypto.randomUUID(),
          })
        },true)`;
        await tx`select public.grant_agent_list(${clientId},public.first_list(${first}))`;
      });
      await sql`select public.make_default_household(${peter},${second})`;
      const listed = await call(auth, open, 'list_lists');
      const [row] = text(listed) as { id: string; name: string; default: boolean }[];
      assert(row);
      assertEquals(text(listed), [{ id: row.id, name: 'Groceries', default: false }]);
      assertEquals((await call(auth, open, 'list_items')).isError, true);
      assertEquals(
        (await call(auth, open, 'add_items', { items: [{ name: 'Gift' }] })).isError,
        true,
      );
      assertEquals((await call(auth, open, 'list_items', { list: 'Gifts' })).isError, true);
      assertEquals((await call(auth, open, 'list_items', { household: second })).isError, true);
      for (const tool of ['list_stores', 'list_categories', 'suggest_items']) {
        assertEquals((await call(auth, open, tool, { list: 'Groceries' })).isError, undefined);
        assertEquals((await call(auth, open, tool, { list: 'Gifts' })).isError, true);
        assertEquals(
          (await call(auth, open, tool, { household: first, list: 'Gifts' })).isError,
          true,
        );
      }
      assertEquals(items(await call(auth, open, 'list_items', { list: 'Groceries' })), ['Milch']);
      assertEquals(
        (await call(auth, open, 'add_items', { list: row.id, items: [{ name: 'Kaffee' }] }))
          .isError,
        undefined,
      );
      assertEquals(items(await call(auth, open, 'list_items', { list: 'Groceries' })).sort(), [
        'Kaffee',
        'Milch',
      ]);
      await sql`update auth.oauth_consents set revoked_at=now() where client_id=${clientId}`;
      assertEquals(text(await call(auth, open, 'list_lists')), []);
      assertEquals((await call(auth, open, 'list_items', { list: row.id })).isError, true);
    } finally {
      await sql`delete from auth.oauth_clients where id=${clientId}`;
      await sql.end();
    }
  }));

test('a connection partway through adoption can disambiguate both sides by list ID', () =>
  withPeter(async ({ peter, ids }) => {
    const sql = postgres(databaseUrl(), { max: 1, prepare: false, onnotice: () => {} });
    const clientId = crypto.randomUUID();
    try {
      await sql`insert into auth.oauth_clients(id,registration_type,redirect_uris,grant_types,client_name,client_type,token_endpoint_auth_method)
        values (${clientId},'dynamic','https://example.com/cb','authorization_code','List agent','public','none')`;
      await sql`insert into auth.oauth_consents(id,user_id,client_id,scopes)
        values (gen_random_uuid(),${peter},${clientId},'openid')`;
      await sql`select public.adopt_shopping_lists(${ids.Sommerfest ?? ''})`;
      const auth = {
        ...oauth(peter, ids.Zuhause ?? ''),
        via: 'oauth' as const,
        clientId,
        sessionId: crypto.randomUUID(),
      };
      const rows = text(await call(auth, open, 'list_lists')) as {
        id: string;
        name: string;
        default: boolean;
      }[];
      assertEquals(rows.length, 2);
      const old = rows.find((r) => r.default);
      const shared = rows.find((r) => !r.default);
      assert(shared && old);
      assertEquals(shared.name, old.name);
      assertEquals(
        (await call(auth, open, 'add_items', { list: old.name, items: [{ name: 'Gift' }] }))
          .isError,
        true,
      );
      assertEquals(items(await call(auth, open, 'list_items', { list: shared.id })), ['Bratwurst']);
      assertEquals(items(await call(auth, open, 'list_items', { list: old.id })), ['Milch']);
      // Leave the only approved independent list and pin an invitation.
      // The old approved list is still discoverable. Nothing becomes the default.
      const invitation = ids['Bei Lea'] ?? '';
      await sql`select public.adopt_shopping_lists(${invitation})`;
      await sql`insert into public.household_members(household_id,user_id) values(${invitation},${peter})`;
      await sql`select public.make_default_household(${peter},${invitation})`;
      await sql`select public.leave_household_as(${peter},${ids.Sommerfest ?? ''},false)`;
      const changed = { ...auth, householdId: invitation };
      assertEquals(text(await call(changed, open, 'list_lists')), [{ ...old, default: false }]);
      assertEquals((await call(changed, open, 'list_items')).isError, true);
      assertEquals(items(await call(changed, open, 'list_items', { list: old.id })), ['Milch']);
    } finally {
      await sql`delete from auth.oauth_clients where id=${clientId}`;
      await sql.end();
    }
  }));

test('a first independent invitation leaves every previously approved list reachable', () =>
  withPeter(async ({ peter, ids }) => {
    const sql = postgres(databaseUrl(), { max: 1, prepare: false, onnotice: () => {} });
    const clientId = crypto.randomUUID();
    try {
      await sql`update public.app_switches set enabled=true where key='mcp_lists'`;
      await sql`insert into auth.oauth_clients(id,registration_type,redirect_uris,grant_types,client_name,client_type,token_endpoint_auth_method)
        values (${clientId},'dynamic','https://example.com/cb','authorization_code','List agent','public','none')`;
      await sql`insert into auth.oauth_consents(id,user_id,client_id,scopes)
        values (gen_random_uuid(),${peter},${clientId},'openid')`;
      const invitation = ids['Bei Lea'] ?? '';
      await sql`select public.adopt_shopping_lists(${invitation})`;
      await sql`insert into public.household_members(household_id,user_id) values(${invitation},${peter})`;
      const auth = {
        ...oauth(peter, ids.Zuhause ?? ''),
        via: 'oauth' as const,
        clientId,
        sessionId: crypto.randomUUID(),
      };
      const switches = await readSwitches(auth);
      assert(switches.listOnly);
      const rows = text(await call(auth, open, 'list_lists', {}, switches)) as {
        id: string;
        default: boolean;
      }[];
      assertEquals(rows.length, 2);
      const second = rows.find((r) => !r.default);
      assert(second);
      const result = text(await call(auth, open, 'list_items', { list: second.id }, switches));
      assertEquals(result.sections[0].items, ['Bratwurst']);
      const [privateList] = await sql<
        { id: string }[]
      >`select public.first_list(${invitation}) as id`;
      assert(privateList);
      assertEquals(
        (await call(auth, open, 'list_items', { list: privateList.id }, switches)).isError,
        true,
      );
    } finally {
      await sql`update public.app_switches set enabled=false where key='mcp_lists'`;
      await sql`delete from auth.oauth_clients where id=${clientId}`;
      await sql.end();
    }
  }));

test('pre-conversion clients can batch 100 and existing object calls keep their item rows', () =>
  withPeter(async ({ peter, ids }) => {
    const auth = oauth(peter, ids.Zuhause ?? '');
    const items = Array.from({ length: 100 }, (_, i) => 'Müslipackung ' + (101 + i));
    const added = await call(auth, open, 'add_items', { items });
    assertEquals(text(added).added, 100);
    assertEquals(text(added).similar.length, 3);
    assertEquals(text(added).moreSimilar, true);
    const replay = await call(auth, open, 'add_items', {
      items: [{ name: items[0] }, { name: 'Milch' }],
    });
    assertEquals(text(replay).alreadyOnList.map((i: NamedItem) => i.name), [items[0], 'Milch']);
    assertEquals(text(replay).added, []);
  }));

test('list-only MCP: atomic create, add and edit 100, replay, walk order and isolation', async () => {
  const sql = postgres(databaseUrl(), { max: 1, prepare: false, onnotice: () => {} });
  const user = crypto.randomUUID();
  const client = crypto.randomUUID();
  const old = await sql<
    { key: string; enabled: boolean; cutoff: string | null }[]
  >`select key, enabled, sharing_cutoff::text as cutoff from public.app_switches where key in ('mcp_lists','paid_live_sharing')`;
  try {
    await sql`update public.app_switches set enabled=true where key = 'mcp_lists'`;
    await sql`insert into auth.users(id,email,created_at) values (${user},${
      user + '@example.invalid'
    },now())`;
    await sql`insert into auth.oauth_clients(id,registration_type,redirect_uris,grant_types,client_name,client_type,token_endpoint_auth_method)
      values (${client},'dynamic','https://example.com/cb','authorization_code','List agent','public','none')`;
    const claims = JSON.stringify({
      sub: user,
      role: 'authenticated',
      session_id: crypto.randomUUID(),
    });
    const home = await sql.begin(async (tx) => {
      await tx`select set_config('request.jwt.claims',${claims},true)`;
      const [row] = await tx<
        { id: string }[]
      >`select public.create_independent_list(gen_random_uuid(),'Home') as id`;
      await tx`select public.create_independent_list(gen_random_uuid(),'Private')`;
      return row?.id ?? '';
    });
    await sql`insert into auth.oauth_consents(id,user_id,client_id,scopes) values(gen_random_uuid(),${user},${client},'openid')`;
    const auth: Auth = {
      via: 'oauth',
      clientId: client,
      userId: user,
      householdId: home,
      sessionId: crypto.randomUUID(),
    };
    const grant = async (mode: string) =>
      await sql.begin(async (tx) => {
        await tx`select set_config('request.jwt.claims',${claims},true)`;
        await tx`select public.grant_agent_lists(${client},array[${home}::uuid],${mode})`;
      });
    await grant('selected');
    assertEquals((await readSwitches(auth)).canCreate, false);
    await grant('create');
    const switches = await readSwitches(auth);
    assertEquals(switches, { listOnly: true, mcpLists: true, canCreate: true });
    const run = async (name: string, args: Record<string, unknown> = {}) => {
      const r = await call(auth, open, name, args, switches);
      assert(!r.isError, r.content[0]?.text);
      return text(r);
    };
    const list = 'Camping';
    const items =
      'Csirkemell Lazac Túró Spenót Cukkini Uborka Dió Mandula Tonhalkonzerv Paprika Brokkoli Feta Skyr Körte Káposzta Kolbász Zeller Citrom Narancs Gomba Butter Mehl Eier Salz Zucker Tee Kaffee Wasser Reis Haferflocken Äpfel Bananen Tomaten Kartoffeln Zwiebeln Knoblauch Karotten Salat Bohnen Erbsen Mais Radieschen Rucola Mango Ananas Kirschen Trauben Pflaumen Beeren Aprikosen Joghurt Sahne Käse Quark Schinken Salami Rindfleisch Lachs Thunfisch Garnelen Forelle Kabeljau Hering Hähnchenbrust Tofu Nudeln Couscous Bulgur Quinoa Linsen Kichererbsen Walnüsse Cashews Erdnüsse Sesam Mohn Zimt Ingwer Curry Pfeffer Senf Ketchup Essig Öl Honig Marmelade Kakao Schokolade Chips Kekse Saft Limonade Bier Wein Shampoo Seife Zahnpasta Spülmittel Müllbeutel Backpapier'
        .split(' ');
    assertEquals(items.length, 100);
    const input = { name: list, requestId: 'trip-1', store: 'Lidl', items };
    const start = performance.now();
    // SP5: OAuth creation is always private, even with paid sharing enabled.
    await sql`update public.app_switches set enabled=true, sharing_cutoff='2000-01-01' where key='paid_live_sharing'`;
    const created = await run('create_list', input);
    const members =
      await sql`select user_id from public.household_members where list_id=${created.id}`;
    assertEquals(members.map((row) => row.user_id), [user]);
    console.log('create + 100 ms', Math.round(performance.now() - start));
    assertEquals(created.added, 100);
    assertEquals(await run('create_list', input), { id: created.id, alreadyCreated: true });
    assertEquals(
      (await call(auth, open, 'create_list', { ...input, name: 'Other' }, switches)).isError,
      true,
    );
    assertEquals((await run('list_lists')).length, 2);
    assertEquals((await run('list_items')).open, 0);
    assertEquals(await run('add_items', { list, items }), { added: 0, duplicates: 100 });
    assertEquals(
      (await call(auth, open, 'list_items', { list: 'Private' }, switches)).isError,
      true,
    );
    const result = await run('list_items', { list });
    assertEquals(result.sections[0].store, 'Lidl');
    assertEquals(result.sections[0].count, 100);
    assertEquals(result.sections[0].items, items);
    assert(JSON.stringify(result).length < 1600);
    const failed = await call(auth, open, 'update_items', {
      list,
      items: [{ item: 'Lazac', quantity: '3' }, { item: 'Csirke', name: 'Chicken' }],
    }, switches);
    assertEquals(failed.isError, true);
    assertEquals(text(failed).query, 'Csirke');
    assertEquals(await run('list_items', { list }), result);
    const editStart = performance.now();
    assertEquals(
      await run('update_items', { list, items: items.map((item) => ({ item, quantity: '2' })) }),
      { updated: 100 },
    );
    console.log('edit 100 ms', Math.round(performance.now() - editStart));
    const more = items.map((i) => 'Csirkemell' + i);
    const addStart = performance.now();
    assertEquals(await run('add_items', { list, store: 'Lidl', items: more }), { added: 100 });
    console.log('add 100 ms', Math.round(performance.now() - addStart));
    assertEquals(
      await run('add_items', { list, items: ['Milk', 'Milk', { name: 'Bread', quantity: '3' }] }),
      { added: 2, alreadyOnList: ['Milk'] },
    );
    assertEquals(
      (await call(auth, open, 'update_items', {
        list,
        items: [{ item: 'Milk', quantity: '7' }, { item: 'Bread', name: 'Milk' }],
      }, switches)).isError,
      true,
    );
    const full = await run('list_items', { list, details: true });
    assert(!JSON.stringify(full).includes('category'));
    assertEquals(
      full.sections.flatMap((s: { items: NamedItem[] }) => s.items).find((i: NamedItem) =>
        i.name === 'Milk'
      ).quantity,
      undefined,
    );
    assertEquals(await run('update_items', { list, items: ['Milk', 'Bread'], store: 'Lidl' }), {
      updated: 2,
    });
    await run('set_store_order', { list, store: 'Lidl', items: ['Bread', 'Milk'] });
    assertEquals((await run('list_items', { list })).sections[0].items.slice(0, 2), [
      '3 Bread',
      'Milk',
    ]);
    await run('tick_items', { list, items: ['Milk'] });
    await run('create_list', input);
    assertEquals((await run('list_items', { list })).open, 201);
    assertEquals(await run('tick_items', { list, items: more }), { ticked: 100 });
    // Milk is now older than the 100 most recent purchases.
    assertEquals(await run('tick_items', { list, items: ['Milk'], undo: true }), { restored: 1 });
    assertEquals(await run('tick_items', { list, items: ['Milk'], undo: true }), {
      restored: 0,
      notFound: ['Milk'],
    });
    await run('tick_items', { list, items: ['Milk'] });
    assertEquals(await run('tick_items', { list, items: more, undo: true }), { restored: 100 });
    assertEquals(await run('remove_items', { list, items: more }), { removed: 100 });
    assertEquals((await run('list_items', { list })).open, 101);
    const createOutside = (name: string) =>
      sql.begin(async (tx) => {
        await tx`select set_config('request.jwt.claims',${claims},true)`;
        await tx`select public.create_independent_list(gen_random_uuid(),${name})`;
      });
    await createOutside('From the app');
    assertEquals((await run('list_lists')).length, 2);
    await grant('selected');
    assertEquals(
      (await call(auth, open, 'create_list', { ...input, requestId: 'stale' }, switches)).isError,
      true,
    );
    assertEquals(
      (await call(auth, open, 'add_items', { list, items: ['Wrong'] }, switches)).isError,
      true,
    );
    assertEquals((await run('list_lists')).length, 1);
    await grant('all');
    assertEquals((await run('list_lists')).length, 4);
    await createOutside('Joined later');
    assertEquals((await run('list_lists')).length, 5);
    assertEquals((await run('list_items', { list: 'Joined later' })).open, 0);
    const empty = { name: 'Empty', requestId: 'trip-2' };
    const { id } = await run('create_list', { ...empty, items: [] });
    assertEquals(await run('create_list', empty), { id, alreadyCreated: true });
    assertEquals(await run('list_items', { list: id }), { open: 0, sections: [] });
    // A repeat shop follows the shopper's route, regardless of category or
    // input order. Even if submitted first, a new product follows known ones.
    const shop = { list: id, store: 'Lidl' };
    await run('add_store', { list: id, name: shop.store });
    const first = ['Milch', 'Salz', 'Käse'];
    const route = ['Salz', 'Milch', 'Käse'];
    await run('add_items', { ...shop, items: first });
    await run('set_store_order', { ...shop, items: route });
    await run('tick_items', { list: id, items: first });
    await run('add_items', { ...shop, items: ['Äpfel', ...first] });
    assertEquals((await run('list_items', shop)).sections[0].items, [...route, 'Äpfel']);
    const variants = Array.from({ length: 10 }, (_, n) => 'Müslipackung ' + (110 - n));
    await run('add_items', { ...shop, items: variants });
    assertEquals((await run('list_items', shop)).sections[0].items.slice(-10), variants);
    await sql`update auth.oauth_consents set revoked_at=now() where client_id=${client}`;
    assertEquals(await run('list_lists'), []);
    assertEquals((await readSwitches(auth)).canCreate, false);
    assertEquals((await call(auth, open, 'create_list', input, switches)).isError, true);
  } finally {
    await sql`delete from auth.oauth_clients where id=${client}`;
    await sql`delete from public.households where created_by=${user}`;
    await sql`delete from auth.users where id=${user}`;
    for (const row of old) {
      await sql`update public.app_switches set enabled=${row.enabled}, sharing_cutoff=${row.cutoff} where key=${row.key}`;
    }
    await sql.end();
  }
});
type NamedItem = { name: string; quantity?: string };
