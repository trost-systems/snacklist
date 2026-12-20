-- Shared scores, usual quantities, and due dates are calculated inside the list.
-- For otherwise similar habits a day on which I added the item myself gets
-- 50% more weight. A second add on that day cannot amplify the effect.
-- Do not send actor IDs or a breakdown of anyone's habits to the client.
CREATE OR REPLACE FUNCTION public.suggest_items(p_household uuid, p_prefix text DEFAULT ''::text, p_limit integer DEFAULT 5, p_now timestamp with time zone DEFAULT now())
 RETURNS TABLE(name text, quantity text, uses integer, last_used timestamp with time zone, due boolean)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
#variable_conflict use_column
declare
  v_person uuid;
  v_list uuid;
  v_now timestamptz := case when current_setting('role', true) in ('authenticated', 'anon') then now()
                            else coalesce(p_now, now()) end;
begin
  if not public.is_household_member(p_household) then
    raise exception 'not_a_member' using errcode = '42501';
  end if;
  select h.independent_list_id into v_list from public.households h where h.id=p_household;
  if v_list is not null then v_person := auth.uid(); end if;
  return query
  with events as materialized (
    select e.id, e.item_id, e.action, e.item_name, e.created_at, e.actor
    from public.item_events e
    where e.household_id = p_household and (v_list is null or e.list_id=v_list)
      -- 'restored' is read only to drop ticks undone within 10 minutes.
      and e.action in ('added', 'bought', 'restored')
      and e.created_at <= v_now
      and e.created_at > v_now - interval '1 year'
  ),
  item_rows as materialized (
    select i.id, i.status, i.quantity, coalesce(i.bought_at, i.updated_at) as at, i.name
    from public.items i
    where i.household_id = p_household
      and (i.status = 'active' or i.updated_at > v_now - interval '1 year')
  ),
  names as materialized (
    select n.name, public.item_name_key(n.name) as key
    from (select ev.item_name as name from events ev union select r.name from item_rows r) n
  ),
  history as (
    select ev.*, n.key from events ev join names n on n.name = ev.item_name
  ),
  rows as materialized (
    select r.id, r.status, r.quantity, r.at, n.key from item_rows r join names n on n.name = r.name
  ),
  -- A restore within 10 minutes of the tick is the snackbar's undo, not a purchase.
  -- After a tick, an item's next added/bought/restored event is its restore, if any.
  purchases as (
    select t.id, t.item_id
    from (
      select h.id, h.item_id, h.action, h.created_at,
        lead(h.action) over w as next_action,
        lead(h.created_at) over w as next_at
      from history h
      window w as (partition by h.item_id order by h.created_at, h.id)
    ) t
    where t.action = 'bought'
      and not coalesce(t.next_action = 'restored' and t.next_at <= t.created_at + interval '10 minutes', false)
  ),
  -- An item added and deleted without ever being bought was a typo, not a use.
  counted as materialized (
    select h.id, h.action, h.item_name, h.created_at, h.key, h.actor
    from history h
    where h.key <> ''
      and ((h.action = 'bought' and h.id in (select p.id from purchases p))
        or (h.action = 'added' and (
              h.item_id in (select r.id from rows r)
              or h.item_id in (select p.item_id from purchases p))))
  ),
  days as (
    select
      c.key,
      (c.created_at at time zone 'Europe/Berlin')::date as day,
      max(c.created_at) as last_at,
      bool_or(c.action='added' and c.actor=v_person) as added_here,
      max(c.created_at) filter (where c.action = 'bought') as bought_at
    from counted c
    group by 1, 2
  ),
  keys as (
    select
      d.key,
      count(*)::int as uses,
      max(d.last_at) as last_used,
      sum(power(0.5, extract(epoch from v_now - d.last_at) / 86400 / 30)
        * case when d.added_here then 1.5 else 1 end) as score,
      count(d.bought_at) as purchases,
      max(d.bought_at) as last_bought_at,
      greatest(
        (max(d.day) filter (where d.bought_at is not null) - min(d.day) filter (where d.bought_at is not null))::numeric
          / nullif(count(d.bought_at) - 1, 0),
        1
      ) as gap_days
    from days d
    group by d.key
  ),
  -- The prefix is matched here, once per name, not once per join pair.
  latest_name as materialized (
    select n.key, n.name,
      case
        when btrim(coalesce(p_prefix, '')) = '' then 0
        when starts_with(n.folded, public.normalize_item_name(p_prefix)) then 0
        when exists (
          select 1 from regexp_split_to_table(n.folded, '[ -]+') as w
          where starts_with(w, public.normalize_item_name(p_prefix))
        ) then 1
      end as prefix_rank
    from (
      select distinct on (c.key) c.key, c.item_name as name, public.normalize_item_name(c.item_name) as folded
      from counted c
      order by c.key, c.created_at desc, c.id desc
    ) n
  ),
  latest_quantity as (
    select distinct on (r.key) r.key, r.quantity
    from rows r
    order by r.key, r.at desc
  ),
  ranked as (
    select k.*, n.name, n.prefix_rank, q.quantity
    from keys k
    join latest_name n using (key)
    left join latest_quantity q using (key)
    where n.prefix_rank is not null
      and k.key not in (select r.key from rows r where r.status = 'active')
  )
  select
    r.name,
    r.quantity,
    r.uses,
    date_trunc('day', r.last_used, 'Europe/Berlin'),
    r.purchases >= 2
      and extract(epoch from v_now - r.last_bought_at) / 86400 between r.gap_days and 4 * r.gap_days
  from ranked r
  order by r.prefix_rank, r.score desc, r.last_used desc, r.name
  limit least(greatest(p_limit, 0), 200);
end $function$;
