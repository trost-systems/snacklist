// What the voice paths read (read.ts) is what _shared/list.ts reads: the lists and the default list
// as listCatalog has them and the order mode as orderMode has it, and a read-back that says what
// MCP's list_items lists, item for item and in its order, by categories and by learned places,
// nothing of another list or a ticked item, also when the caller's default is another list.
// Local stack, FG_DB_TEST=1.
import { assertEquals, assertExists, assertNotEquals } from '@std/assert';
import postgres from 'postgres';
import { asUser, databaseUrl } from '../_shared/db.ts';
import { listCatalog, listItems, orderMode } from '../_shared/list.ts';
import { telemetryFor } from '../_shared/telemetry.ts';
import { productionDeps } from './deps.ts';
import { createHandler } from './handler.ts';
import { householdLists, itemsToSay } from './read.ts';

const enabled = Deno.env.get('FG_DB_TEST') === '1';

const names = [
  'Milch',
  '2 l Apfelsaft',
  'Windeln Pampers Größe 3',
  'Butter Weihenstephan',
  'Tomaten Bio',
  'Klopapier',
  'Brot',
  'Kaffee',
  'Zahnpasta',
  'Bananen',
];

Deno.test({
  name: 'the read-back lists what list_items lists, in both orders',
  ignore: !enabled,
  sanitizeResources: false,
  sanitizeOps: false,
  fn: async () => {
    const sql = postgres(databaseUrl(), { max: 1, prepare: false, onnotice: () => {} });
    const user = crypto.randomUUID();
    try {
      await sql`insert into auth.users (id, email) values (${user}, ${`${user}@fg-test.invalid`})`;
      const { household, other } = await asUser(user, async (tx) => {
        const [h] = await tx<{ id: string }[]>`select id from public.create_household('read')`;
        assertExists(h);
        const [list] = await tx<{ id: string }[]>`select public.default_list(${h.id}) as id`;
        const [other] = await tx<{ id: string }[]>`
          select id from public.create_list(${h.id}, 'Apotheke', ${crypto.randomUUID()})`;
        assertExists(list);
        assertExists(other);
        for (const name of names) {
          await tx`select from public.add_list_item(${h.id}, ${list.id}, ${name})`;
        }
        await tx`select from public.add_list_item(${h.id}, ${other.id}, 'Pflaster')`;
        await tx`update public.items set status = 'bought', bought_at = now()
                 where household_id = ${h.id} and name = 'Brot'`;
        // Two items at a store: walked store by store, they come first.
        const [store] = await tx<{ id: string }[]>`select public.add_store(${h.id}, 'Laden') as id`;
        assertExists(store);
        await tx`update public.items set store_id = ${store.id}
                 where household_id = ${h.id} and name in ('Klopapier', 'Kaffee')`;
        return { household: h.id, other: other.id };
      });
      const expected = async () =>
        (await asUser(user, (tx) => listItems(tx, household, {}))).items.map(
          ({ name, quantity, brand, properties }) => ({ name, quantity, brand, properties }),
        );
      const said = () => asUser(user, (tx) => itemsToSay(tx, household));
      const sameAsList = async () => {
        const [read, catalog, mode] = await asUser(user, (tx) =>
          Promise.all([
            householdLists(tx, household),
            listCatalog(tx, household),
            orderMode(tx, household),
          ]));
        // listCatalog's lists are postgres.js's Result, an Array.
        assertEquals(read, { catalog: { ...catalog, lists: [...catalog.lists] }, mode });
      };
      await sameAsList();

      const byCategory = await said();
      assertEquals(byCategory.length, names.length - 1, 'the open items of the default list');
      assertEquals(byCategory, await expected());

      await asUser(user, (tx) => tx`select public.set_order_mode(${household}, 'learned')`);
      const walked = await said();
      assertEquals(walked, await expected());
      assertNotEquals(walked, byCategory, 'the two orders differ for this list');
      await sameAsList();

      await asUser(user, (tx) => tx`select public.set_default_list(${other})`);
      await sameAsList();
      assertEquals(await said(), [
        { name: 'Pflaster', quantity: null, brand: null, properties: null },
      ]);
      assertEquals(await said(), await expected());
    } finally {
      await sql`delete from public.households where id in (
        select household_id from public.household_members where user_id = ${user})`;
      await sql`delete from auth.users where id = ${user}`;
      await sql.end();
    }
  },
});

Deno.test({
  name:
    'the real voice writer changes list and partition together, and never expands a personal key',
  ignore: !enabled,
  sanitizeResources: false,
  sanitizeOps: false,
  fn: async () => {
    const sql = postgres(databaseUrl(), { max: 1, prepare: false, onnotice: () => {} });
    const user = crypto.randomUUID();
    try {
      await sql`insert into auth.users(id,email) values(${user},${user + '@fg-test.invalid'})`;
      const create = async (name: string, adopt = true) => {
        const id = await asUser(user, async (tx) => {
          const [row] = await tx<
            { id: string }[]
          >`select id from public.create_household(${crypto.randomUUID()}::uuid,${name})`;
          assertExists(row);
          return row.id;
        });
        await sql`update public.lists set name=${name} where household_id=${id}`;
        if (adopt) await sql`select public.adopt_shopping_lists(${id})`;
        return id;
      };
      const groceries = await create('Groceries');
      const gifts = await create('Gifts');
      const send = async (text: string, personal = true, scope = groceries) => {
        const handle = createHandler(
          productionDeps(
            telemetryFor('voice', { get: () => undefined }),
            () =>
              Promise.resolve(
                personal ? { userId: user, householdId: scope, via: 'siri' as const } : {
                  userId: user,
                  householdId: scope,
                  via: 'pat' as const,
                  scopes: ['read', 'write'] as const,
                },
              ),
          ),
        );
        const res = await handle(
          new Request('http://local/voice', {
            method: 'POST',
            headers: { authorization: 'Bearer fgp_test', 'content-type': 'application/json' },
            body: JSON.stringify({ lang: 'en', text }),
          }),
        );
        assertEquals(res.status, 200);
        return (await res.json() as { outcome: string }).outcome;
      };
      // In-app dictation is a parser. Older apps enqueue every item in
      // "items" on the open list, even if a different one was requested.
      const phone = createHandler(
        productionDeps(
          telemetryFor('voice', { get: () => undefined }),
          () =>
            Promise.resolve({
              userId: user,
              householdId: groceries,
              via: 'session' as const,
              sessionId: crypto.randomUUID(),
            }),
        ),
      );
      const dictate = async (text: string) => {
        const response = await phone(
          new Request('http://local/voice', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({
              text,
              lang: 'en',
              household: groceries,
              mode: 'parse',
              split: true,
            }),
          }),
        );
        assertEquals(response.status, 200);
        return await response.json() as {
          outcome: string;
          items: { name: string }[];
          destination?: { scope: string; id: string; items: { name: string }[] };
        };
      };
      const directed = await dictate('Add perfume to Gifts');
      assertEquals(directed.items, []);
      assertEquals(directed.destination?.scope, gifts);
      assertEquals(directed.destination?.items.map((i) => i.name.toLowerCase()), ['perfume']);
      const missing = await dictate('Add blush to Gift');
      assertEquals(missing.outcome, 'needs_list');
      assertEquals(missing.items, []);
      assertEquals(missing.destination, undefined);
      assertEquals((await dictate('Add oats')).items.map((i) => i.name.toLowerCase()), ['oats']);
      await send('Add milk to Groceries');
      await send('Add lipstick to Gifts');
      assertEquals(await send('Add blush to Gifts', false), 'needs_list');
      assertEquals(await send('Add blush to Gift'), 'needs_list');
      await sql`update public.household_members set capture_paused=true where household_id=${groceries}`;
      assertEquals(await send('Add wine'), 'needs_list');
      await send('Add bread to Groceries');
      const items = await sql<{ household_id: string; name: string }[]>`
        select household_id,lower(name) as name from public.items where household_id in (${groceries},${gifts}) order by name`;
      assertEquals([...items], [
        { household_id: groceries, name: 'bread' },
        { household_id: gifts, name: 'lipstick' },
        { household_id: groceries, name: 'milk' },
      ]);

      // A person who joins an independent list from an old household is
      // already at risk of crossing audiences, even with the legacy picker.
      const legacy = await create('Family', false);
      await sql`select public.make_default_household(${user},${legacy})`;
      assertEquals(await send('Add cake to Gifts', true, legacy), 'added');
      assertEquals(await send('Add candle to Gifts', false, legacy), 'needs_list');
      assertEquals(await send('Add candle to Gift', true, legacy), 'needs_list');
      await asUser(user, (tx) => tx`select public.leave_household(${gifts},false)`);
      await asUser(user, (tx) => tx`select public.leave_household(${groceries},false)`);
      assertEquals(await send('Add lipstick to Gifts', true, legacy), 'needs_list');
      assertEquals((await sql`select from public.items where household_id=${legacy}`).length, 0);
    } finally {
      await sql`delete from public.households where created_by=${user}`;
      await sql`delete from auth.users where id=${user}`;
      await sql.end();
    }
  },
});
