// List-only writes. Resolve each store once per call, before changing any items.
import { type Tx } from '../_shared/db.ts';
import { addBatchRows, type Named, resolve, stores, ToolError, UUID } from '../_shared/list.ts';
import { storedText } from '../_shared/stored_text.ts';
import { z } from 'zod';

export const ref = storedText.trim().min(1).max(120);
export const storeRef = storedText.trim().min(1).max(60);
const fields = {
  quantity: storedText.trim().max(40),
  brand: storedText.trim().max(60),
  properties: storedText.trim().max(120),
};
export const initialItems = z.array(z.union([
  ref,
  z.strictObject({
    name: ref,
    ...fields,
    store: storeRef.optional(),
  }).partial({ quantity: true, brand: true, properties: true }),
])).max(100);
export const additions = initialItems.min(1);
export const edits = z.array(z.union([
  ref,
  z.strictObject({
    item: ref,
    name: ref.optional(),
    store: storeRef.nullish(),
    quantity: fields.quantity.nullish(),
    brand: fields.brand.nullish(),
    properties: fields.properties.nullish(),
  }),
])).min(1).max(100);

type Add = z.infer<typeof additions>;
type Edit = z.infer<typeof edits>;
const normalize = (items: Add, store?: string) =>
  items.map((value) => {
    const item = typeof value === 'string' ? { name: value } : value;
    return { ...item, store: item.store ?? store };
  });

export async function addBatch(
  tx: Tx,
  scope: string,
  list: string,
  items: Add,
  store?: string,
): Promise<{
  added: number;
  alreadyOnList?: string[];
  duplicates?: number;
  similar?: string[][];
  moreSimilar?: boolean;
}> {
  const entries = normalize(items, store);
  const rows = await addBatchRows(tx, scope, list, entries);
  const added = rows.filter((r) => !r.already_open).map((r) => r.item_id);
  const already = entries.filter((_, index) => rows[index]?.already_open).map((i) => i.name);
  const near = added.length
    ? await tx<{ name: string; other: string }[]>`
    select i.name,o.name as other from public.items i
    join public.items o on o.household_id=i.household_id and o.list_id=i.list_id
      and o.canonical_key=i.canonical_key and o.id<>i.id
    where i.id=any(${added}::uuid[]) and i.household_id=${scope} and i.list_id=${list}
    and coalesce(i.canonical_key,'')<>'' and o.status='active'
    and not public.details_differ(i.brand,i.properties,o.brand,o.properties)
    and (not (o.id=any(${added}::uuid[])) or i.id<o.id)
    order by i.name,o.name limit 4`
    : [];
  return {
    added: added.length,
    ...(already.length > 3
      ? { duplicates: already.length }
      : already.length
      ? { alreadyOnList: already }
      : {}),
    ...(near.length ? { similar: near.slice(0, 3).map((r) => [r.name, r.other]) } : {}),
    ...(near.length > 3 ? { moreSimilar: true } : {}),
  };
}

export async function createBatch(
  tx: Tx,
  client: string,
  request: string,
  name: string,
  items: Add,
  store?: string,
): Promise<unknown> {
  const entries = normalize(items, store);
  const shops = [...new Set(entries.flatMap((i) => i.store ? [i.store] : []))];
  if (store && !shops.includes(store)) shops.push(store);
  if (shops.length > 50 || shops.some((s) => s.length > 40)) {
    throw new ToolError('Max 50 stores, 40 characters each.', 'invalid', 'store');
  }
  const [created] = await tx<{ id: string; created: boolean }[]>`
    select * from app_api.create_agent_list(${client},${request},${name},${
    JSON.stringify(entries)
  }::text::jsonb,${shops}::text[])`
    .catch((e: unknown) => {
      const message = e instanceof Error ? e.message : '';
      if (message === 'creation_denied' || message === 'lists_unavailable') {
        throw new ToolError(
          'Reconnect with permission to create lists.',
          'list_permission_denied',
          'list',
        );
      }
      if (message === 'request_conflict') {
        throw new ToolError('Request ID already used.', 'conflict', 'list');
      }
      if (message === 'too_many_households') {
        throw new ToolError('List limit reached.', 'limit', 'list');
      }
      throw e;
    });
  if (!created) throw new Error('Missing created list');
  if (!created.created) return { id: created.id, alreadyCreated: true };
  const summary = items.length ? await addBatch(tx, created.id, created.id, items, store) : {};
  return { id: created.id, list: name, ...summary };
}

// A batch must never silently change "Oat milk" for an absent "Milk".
// Keep ambiguous references short even on a list with hundreds of items.
function exactItem(candidates: Named[], ref: string): Named | undefined {
  const key = ref.toLowerCase();
  if (UUID.test(ref)) return candidates.find((i) => i.id === key);
  const [item, ...others] = candidates.filter((i) => i.name.toLowerCase() === key);
  if (others.length) {
    throw new ToolError(
      'Ambiguous item. Use list_items with details and specify IDs.',
      'ambiguous',
      'item',
      [],
      ref,
    );
  }
  return item;
}

export async function editBatch(
  tx: Tx,
  scope: string,
  list: string,
  items: Edit,
  store?: string | null,
): Promise<{ updated: number }> {
  await tx`select public.lock_household_items(${scope})`;
  const active = await tx<Named[]>`select id,name from public.items where household_id=${scope}
    and list_id=${list} and status='active' order by id for update`;
  const shops = store || items.some((i) => typeof i !== 'string' && i.store)
    ? await stores(tx, scope)
    : [];
  const seen = new Set<string>();
  const batch = items.map((value) => {
    const { item, store: target = store, ...patch } = typeof value === 'string'
      ? { item: value }
      : value;
    const match = exactItem(active, item);
    if (!match) throw new ToolError('Item not found.', 'not_found', 'item', [], item);
    const { id } = match;
    if (seen.has(id) || (!Object.keys(patch).length && target === undefined)) {
      throw new ToolError('Specify one change per item.', 'invalid', 'item');
    }
    seen.add(id);
    return { id, ...patch, store: target ? resolve(shops, target, 'store').id : target };
  });
  await tx`select app_api.edit_list_items(${scope},${list},${JSON.stringify(batch)}::text::jsonb)`
    .catch(
      (e: unknown) => {
        if (e instanceof Error && e.message === 'already_on_list') {
          throw new ToolError('Item already on the list. No changes.', 'conflict', 'item');
        }
        throw e;
      },
    );
  return { updated: batch.length };
}

// Match against a single snapshot. A repeated restore by name must never
// resurrect an older purchase. IDs can still select a specific purchase.
export async function changeStatus(
  tx: Tx,
  scope: string,
  list: string,
  refs: string[],
  action: 'ticked' | 'restored' | 'removed',
): Promise<Record<string, number | string[]>> {
  const restore = action === 'restored';
  await tx`select public.lock_household_items(${scope})`;
  // Restrict the purchase history to requested names. A list can have
  // more than 100 purchases, even though a single action is capped at 100.
  const candidates = restore
    ? await tx<Named[]>`
    with recent as (
      select distinct on (lower(name)) id,name,brand,properties
      from public.items where household_id=${scope} and list_id=${list} and status='bought'
      and lower(name)=any(${refs.map((ref) => ref.toLowerCase())}::text[])
      order by lower(name),bought_at desc nulls last,created_at desc,id
    ), open_keys as materialized (
      select lower(name) as name,public.open_item_key(name,brand,properties) as key from public.items
      where household_id=${scope} and list_id=${list} and status='active'
    )
    select r.id,r.name from recent r where not exists(
      select from open_keys o where o.name=lower(r.name)
      or o.key=public.open_item_key(r.name,r.brand,r.properties))`
    : await tx<
      Named[]
    >`select id,name from public.items where household_id=${scope} and list_id=${list} and status='active'`;
  const ids = new Set<string>();
  const missing: string[] = [];
  for (const name of refs) {
    if (restore && UUID.test(name)) {
      ids.add(name.toLowerCase());
      continue;
    }
    const item = exactItem(candidates, name);
    if (item) ids.add(item.id);
    else missing.push(name);
  }
  if (action !== 'removed') await tx`select set_config('fg.tick_source','agent',true)`;
  const where = tx`household_id=${scope} and list_id=${list} and id=any(${[...ids]}::uuid[])
    and status=${restore ? 'bought' : 'active'}`;
  const changed = action === 'removed'
    ? await tx<Named[]>`delete from public.items where ${where} returning id,name`
    : await tx<Named[]>`update public.items set status=${
      restore ? 'active' : 'bought'
    } where ${where} returning id,name`;
  for (const row of changed) ids.delete(row.id);
  missing.push(...ids);
  return {
    [action]: changed.length,
    ...(missing.length ? { notFound: missing.slice(0, 3) } : {}),
    ...(missing.length > 3 ? { moreNotFound: missing.length - 3 } : {}),
  };
}
