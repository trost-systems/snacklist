// What Siri and Alexa read of a household before they add or read aloud, in as few statements as
// the answer allows. Each statement the functions send costs two waits for the database: with
// `prepare: false` (_shared/db.ts) postgres.js asks for a statement's parameter types first, and
// sends nothing else on that connection meanwhile.
import type { Spoken } from '../alexa/speech.ts';
import type { Tx } from '../_shared/db.ts';
import {
  type ListCatalog,
  type ListOption,
  openItems,
  openItemsInWalk,
  type OrderMode,
  ToolError,
} from '../_shared/list.ts';

/** Display fallback after removal is not permission to read that list aloud. */
export class CapturePaused extends Error {}

/** A list of the household, or none (a household without lists), with the household's facts. */
type HouseholdRow =
  & (ListOption | { id: null; name: null; seedKey: null })
  & {
    defaultId: string | null;
    mode: OrderMode | null;
    independent: boolean;
    paused: boolean;
    scope: string;
  };

/**
 * The household's lists with the caller's default among them, as listCatalog (_shared/list.ts)
 * has them, and its order mode, as orderMode has it: one statement instead of three.
 */
export async function householdLists(
  tx: Tx,
  household: string,
  personal = false,
  clientId: string | null = null,
): Promise<{ catalog: ListCatalog; mode: OrderMode }> {
  // A phone can still have an old default while accepting its first
  // independent invite. Keep strict resolution even after the last such
  // list disappears: a stale name must never go to the legacy default.
  const rows = await tx<HouseholdRow[]>`
    with home as (
      select h.id,h.order_mode,coalesce(m.capture_paused,false) as paused,
        h.independent_list_id is not null or coalesce(m.capture_paused,false)
          or exists(select from public.list_access_changes a where a.user_id=auth.uid()) as independent
      from public.households h
      left join public.household_members m on m.household_id=h.id and m.user_id=auth.uid() and m.is_default
      where h.id=${household}
    )
    select l.id, l.name, l.seed_key as "seedKey", l.household_id as scope,
      public.default_list(h.id) as "defaultId", h.order_mode as mode,
      h.independent, h.paused and ${personal}::boolean as paused
    from home h
    join public.lists l on l.household_id=h.id or (
      ${personal}::boolean and h.independent and public.is_household_member(l.household_id)
    )
    where ${clientId}::text is null or exists(
      select from public.agent_scopes(${clientId}::text) s where s.id=l.household_id
        and (s.id=h.id or s.list_id=l.id)
    )
    order by l.position, l.created_at, l.id`;
  const [first] = rows;
  if (!first && clientId) throw new CapturePaused();
  if (!first?.mode) throw new Error('householdLists: no household');
  const lists: ListOption[] = [];
  for (const { id, name, seedKey, scope } of rows) {
    if (id !== null) lists.push({ id, name, seedKey, ...(first.independent && { scope }) });
  }
  const pinned = lists.find((o) => o.id === first.defaultId);
  // An approved list can still be addressed by name if the user's pin is
  // private. The catalog then requires an explicit target on every add.
  const defaultList = pinned ?? (clientId && first.independent ? lists[0] : undefined);
  // Every household has a list: none is visible only in a household the caller is not in.
  if (!defaultList) throw new ToolError('Keine Liste in diesem Haushalt.', 'not_found', 'list');
  return {
    catalog: {
      lists,
      defaultList,
      ...(first.independent && { independent: true }),
      ...((first.paused || !pinned) && { capturePaused: true }),
    },
    mode: first.mode,
  };
}

/**
 * The read-back: the open items of the caller's default list in the order the app and MCP's
 * list_items show them (listItems), without listItems' filters and counts, which a spoken list
 * never uses.
 */
export async function itemsToSay(
  tx: Tx,
  household: string,
  personal = false,
  clientId: string | null = null,
): Promise<Spoken[]> {
  const { catalog, mode } = await householdLists(tx, household, personal, clientId);
  if (catalog.capturePaused) throw new CapturePaused();
  const shown = { storeId: null, categoryId: null, listId: catalog.defaultList.id };
  const rows = mode === 'learned'
    ? await openItemsInWalk(tx, household, shown)
    : await openItems(tx, household, shown);
  return rows.map(({ name, quantity, brand, properties }) => ({
    name,
    quantity,
    brand,
    properties,
  }));
}
