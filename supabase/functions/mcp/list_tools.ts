// Independent lists use a separate catalog. Old installations continue to
// understand the previous wire format until their storage has been converted.
import type { CallToolResult, McpServer, ToolAnnotations } from '@modelcontextprotocol/server';
import { z } from 'zod';
import type { Tx } from '../_shared/db.ts';
import type { McpTool } from '../_shared/telemetry.ts';
import {
  addStore,
  anchorOf,
  changeList,
  listOf,
  mergeItems,
  placeItem,
  recentItems,
  renameStore,
  resolve,
  setStoreOrder,
  STORE_ORDER_MAX,
  stores,
  ToolError,
  usuals,
} from '../_shared/list.ts';
import {
  addBatch,
  additions,
  changeStatus,
  createBatch,
  editBatch,
  edits,
  initialItems,
  ref,
  storeRef,
} from './batches.ts';

export const listInstructions =
  'Use list names or IDs. Omit list for the approved default. If missing or ambiguous, ask. Use plain item names or IDs. Batch up to 100. Never merge without asking.';
type Body = (tx: Tx, h: string) => Promise<unknown>;
type Call = (tool: McpTool, list: string | undefined, body: Body) => Promise<CallToolResult>;
const list = ref.max(60).optional();
const store = storeRef.optional();
const refs = z.array(ref).min(1).max(100);
const details = z.boolean().optional();

/** Keep legacy help and long lists of unrelated products out of failed calls. */
export function listError(e: ToolError): string {
  const subject = e.subject === 'anchor' ? 'item' : e.subject;
  switch (e.reason) {
    case 'not_found':
    case 'ambiguous':
    case 'not_in_store':
      return JSON.stringify({
        error: e.reason,
        subject,
        query: e.query,
        check: subject === 'list'
          ? 'list_lists'
          : subject === 'store'
          ? 'list_stores'
          : 'list_items with details',
      });
    case 'anchor_in_other_store':
      return 'Different stores. Move with update_items first.';
    case 'order_mode':
      return 'Store order unavailable.';
    case 'limit':
      return subject === 'list' ? 'List limit reached.' : 'Store limit reached.';
    default:
      return e.message;
  }
}

async function read(
  tx: Tx,
  h: string,
  id: string,
  shop: string | undefined,
  full: boolean | undefined,
) {
  const filter = shop ? resolve(await stores(tx, h), shop, 'store').id : null;
  type Row = {
    id: string;
    name: string;
    brand: string | null;
    properties: string | null;
    quantity: string | null;
    store: string | null;
  };
  const rows = await tx<Row[]>`
    select i.id,i.name,i.quantity,i.brand,i.properties,s.name as store from public.items i
    left join public.stores s on s.id=i.store_id
    where i.household_id=${h} and i.list_id=${id} and i.status='active'
    and (${filter}::uuid is null or i.store_id=${filter} or i.store_id is null)
    order by s.id is null,s.sort_order,s.name,s.id,i.sort_key,i.created_at,i.id`;
  const sections = new Map<string | null, (string | object)[]>();
  for (const { store, ...item } of rows) {
    const group = sections.get(store) ?? [];
    group.push(
      full
        ? Object.fromEntries(Object.entries(item).filter(([, v]) => v !== null))
        : [item.quantity, item.name, item.brand, item.properties].filter(Boolean).join(' '),
    );
    sections.set(store, group);
  }
  return {
    open: rows.length,
    sections: [...sections].map(([store, items]) => ({ store, count: items.length, items })),
  };
}

export function registerListTools(
  server: McpServer,
  call: Call,
  annotations: Record<McpTool, ToolAnnotations & { title: string }>,
  visible: Body,
  manage: boolean,
  client?: string,
): void {
  const meta = (name: McpTool, description: string) => ({
    title: annotations[name].title,
    annotations: name === 'create_list'
      ? { ...annotations[name], idempotentHint: true }
      : annotations[name],
    description,
  });
  const onList = (
    tool: McpTool,
    target: string | undefined,
    body: (tx: Tx, h: string, id: string) => Promise<unknown>,
  ) => call(tool, target, async (tx, h) => body(tx, h, (await listOf(tx, h, target)).id));
  server.registerTool('list_lists', {
    ...meta('list_lists', 'Approved lists and default.'),
    inputSchema: z.strictObject({}),
  }, () => call('list_lists', undefined, visible));
  server.registerTool('list_items', {
    ...meta(
      'list_items',
      'Open items in walking order. Store includes unassigned. Details include IDs.',
    ),
    inputSchema: z.strictObject({ list, store, details }),
  }, (a) => onList('list_items', a.list, (tx, h, id) => read(tx, h, id, a.store, a.details)));
  server.registerTool('add_items', {
    ...meta(
      'add_items',
      'Add once. Quantities like “2 kg apples” work. Store applies unless overridden. Similar pairs stay separate.',
    ),
    inputSchema: z.strictObject({ list, store, items: additions }),
  }, (a) => onList('add_items', a.list, (tx, h, id) => addBatch(tx, h, id, a.items, a.store)));
  server.registerTool('update_items', {
    ...meta('update_items', 'Edit together. Strings apply the shared store. Null clears a field.'),
    inputSchema: z.strictObject({ list, store: storeRef.nullish(), items: edits }),
  }, (a) => onList('update_items', a.list, (tx, h, id) => editBatch(tx, h, id, a.items, a.store)));
  server.registerTool(
    'tick_items',
    {
      ...meta('tick_items', 'Check off, or restore with undo.'),
      inputSchema: z.strictObject({ list, items: refs, undo: z.boolean().optional() }),
    },
    (a) =>
      onList(
        'tick_items',
        a.list,
        (tx, h, id) => changeStatus(tx, h, id, a.items, a.undo ? 'restored' : 'ticked'),
      ),
  );
  server.registerTool(
    'remove_items',
    {
      ...meta('remove_items', 'Delete open items.'),
      inputSchema: z.strictObject({ list, items: refs }),
    },
    (a) =>
      onList('remove_items', a.list, (tx, h, id) => changeStatus(tx, h, id, a.items, 'removed')),
  );
  server.registerTool(
    'list_stores',
    { ...meta('list_stores', 'Available stores.'), inputSchema: z.strictObject({ list }) },
    (a) => onList('list_stores', a.list, async (tx, h) => (await stores(tx, h)).map((s) => s.name)),
  );
  server.registerTool('suggest_items', {
    ...meta('suggest_items', 'Frequent purchases, due items or recently checked items.'),
    inputSchema: z.strictObject({
      list,
      prefix: ref.max(60).optional(),
      due: z.boolean().optional(),
      recent: z.boolean().optional(),
      limit: z.number().int().min(1).max(50).optional(),
    }),
  }, (a) =>
    onList('suggest_items', a.list, async (tx, h, id) => {
      const limit = a.limit ?? 10;
      if (a.recent) {
        return (await recentItems(tx, h, id, limit)).map((i) => ({
          id: i.id,
          name: i.name,
          ...(i.quantity ? { quantity: i.quantity } : {}),
        }));
      }
      return (await usuals(tx, h, a.prefix ?? '', limit, a.due)).map((i) =>
        [i.quantity, i.name].filter(Boolean).join(' ')
      );
    }));
  server.registerTool(
    'merge_items',
    {
      ...meta('merge_items', 'Combine two open items after confirmation.'),
      inputSchema: z.strictObject({ list, keep: ref, merge: ref }),
    },
    (a) =>
      onList(
        'merge_items',
        a.list,
        async (tx, h, id) => ({ kept: (await mergeItems(tx, h, { ...a, list: id })).kept.name }),
      ),
  );
  server.registerTool('place_item', {
    ...meta('place_item', 'Move before or after one item in the same store.'),
    inputSchema: z.strictObject({ list, item: ref, before: ref.optional(), after: ref.optional() }),
  }, (a) =>
    onList('place_item', a.list, async (tx, h, id) => {
      const anchor = anchorOf(a);
      if (!anchor) throw new ToolError('Choose before or after.', 'invalid', 'item');
      return { placed: (await placeItem(tx, h, { list: id, item: a.item, ...anchor })).name };
    }));
  server.registerTool('set_store_order', {
    ...meta('set_store_order', 'Put these items first on the walking route.'),
    inputSchema: z.strictObject({
      list,
      store: storeRef,
      items: z.array(ref).min(1).max(STORE_ORDER_MAX),
    }),
  }, (a) =>
    onList('set_store_order', a.list, async (tx, h, id) => {
      await setStoreOrder(tx, h, { ...a, list: id });
      return { ordered: a.items.length };
    }));
  if (!manage) return;
  if (client) {
    server.registerTool(
      'create_list',
      {
        ...meta(
          'create_list',
          'Create a private list on request. Supply a unique requestId and reuse it for retries.',
        ),
        inputSchema: z.strictObject({
          name: ref.max(60),
          requestId: ref.max(64),
          store: storeRef.max(40).optional(),
          items: initialItems.optional(),
        }),
      },
      (a) =>
        call(
          'create_list',
          undefined,
          (tx) => createBatch(tx, client, a.requestId, a.name, a.items ?? [], a.store),
        ),
    );
  }
  server.registerTool(
    'rename_list',
    {
      ...meta('rename_list', 'Rename a list.'),
      inputSchema: z.strictObject({ list: ref.max(60), name: ref.max(60) }),
    },
    (a) =>
      onList(
        'rename_list',
        a.list,
        async (tx, h, id) => ({ name: (await changeList(tx, h, id, { name: a.name })).name }),
      ),
  );
  server.registerTool(
    'add_store',
    {
      ...meta('add_store', 'Add a store if missing.'),
      inputSchema: z.strictObject({ list, name: ref.max(40) }),
    },
    (a) =>
      onList(
        'add_store',
        a.list,
        async (tx, h) => ({ created: (await addStore(tx, h, a.name)).created }),
      ),
  );
  server.registerTool(
    'rename_store',
    {
      ...meta('rename_store', 'Rename a store.'),
      inputSchema: z.strictObject({ list, store: storeRef, name: ref.max(40) }),
    },
    (a) =>
      onList(
        'rename_store',
        a.list,
        async (tx, h) => ({ name: (await renameStore(tx, h, a.store, a.name)).name }),
      ),
  );
}
