-- Older devices can replay a queued add after a split. The legacy RPC
-- intentionally falls back to the first list when p_list disappeared. Once
-- sealed, the first list can have different readers. Refuse a stale target
-- as a permanent rejection, keeping the old no-list overload operational.
-- Same signature and duplicate handling as 20261126170000_catalog_languages.
create or replace function public.put_item(
  p_id uuid,
  p_household uuid,
  p_list uuid,
  p_name text,
  p_quantity text default null,
  p_brand text default null,
  p_properties text default null,
  p_category uuid default null,
  p_store uuid default null,
  p_sort_key double precision default null,
  p_status text default 'active',
  p_no_store boolean default false,
  p_category_store boolean default false,
  p_separate boolean default false,
  p_category_guess uuid default null
) returns setof public.items
language plpgsql set search_path = '' as $$
declare
  v_row public.items;
  v_added boolean;
  v_list uuid := (
    select l.id from public.lists l where l.id = p_list and l.household_id = p_household
  );
begin
  if p_list is not null and v_list is null and exists (
    select from public.households h where h.id=p_household and h.independent_list_id is not null
  ) then raise exception 'list_destination_changed' using errcode='42501'; end if;
  perform set_config('family_groceries.open_duplicate', '', true);
  perform set_config('family_groceries.category_store', case when p_category_store then 'on' else '' end, true);
  perform set_config('family_groceries.no_store', case when p_category_store and p_no_store then 'on' else '' end, true);
  perform set_config('family_groceries.separate', case when p_separate then 'on' else '' end, true);
  perform set_config('family_groceries.category_guess', coalesce(p_category_guess::text, ''), true);
  insert into public.items
    (id, household_id, list_id, name, quantity, brand, properties, category_id, store_id, sort_key,
     status)
  values
    (p_id, p_household, v_list, p_name, p_quantity, p_brand, p_properties, p_category, p_store,
     p_sort_key, p_status)
  on conflict (id) do nothing
  returning * into v_row;
  v_added := found;
  perform set_config('family_groceries.category_store', '', true);
  perform set_config('family_groceries.no_store', '', true);
  perform set_config('family_groceries.separate', '', true);
  perform set_config('family_groceries.category_guess', '', true);
  if v_added then
    if p_no_store and v_row.store_id is not null then
      update public.items set store_id = null where id = p_id returning * into v_row;
    end if;
    return next v_row;
    return;
  end if;
  return query select * from public.items where id = p_id;
  if found then
    return;
  end if;
  return query select * from public.items
    where id = nullif(current_setting('family_groceries.open_duplicate', true), '')::uuid;
end $$;

-- A delayed trip must not send a different list's lines into this history.
-- Older devices can omit the list on a trip in the open partition.
create function public.pin_trip_list() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_only uuid;
begin
  select h.independent_list_id into v_only from public.households h
    where h.id=new.household_id for key share;
  if v_only is not null then
    if new.list_id is not null and new.list_id<>v_only then
      raise exception 'list_destination_changed' using errcode='42501';
    end if;
    new.list_id := v_only;
  end if;
  return new;
end $$;
revoke execute on function public.pin_trip_list() from public, anon, authenticated;
create trigger pin_trip_list before insert or update of list_id,household_id on public.trip_sessions
  for each row execute function public.pin_trip_list();

-- Keep the personal schedule. An automatic display choice after a removal
-- must not start sending reminders for another list. Resume on explicit pin.
create or replace function public.shopping_day_due(p_now timestamptz)
returns table (reminder_id uuid, user_id uuid, household_id uuid, list_id uuid, locale text,
               offset_days smallint, fire_on date, open_items bigint)
language sql stable security definer set search_path = '' as $$
  select r.id, r.user_id, m.household_id, l.list_id, r.locale, r.offset_days, f.fire_on,
         (select count(*) from public.items i where i.list_id = l.list_id and i.status = 'active')
  from public.shopping_reminders r
  cross join lateral public.shopping_reminder_last_fire(
    r.shopping_weekday, r.offset_days, r.local_time, r.time_zone, p_now) f
  join public.household_members m on m.user_id = r.user_id and m.is_default and not m.capture_paused
  cross join lateral (
    select coalesce(m.default_list_id, public.first_list(m.household_id)) as list_id
  ) l
  where p_now < f.fire_at + interval '30 minutes'
    and (r.last_sent_on is null or r.last_sent_on < f.fire_on)
    and l.list_id is not null
    and exists (select from public.push_tokens k where k.user_id = r.user_id)
$$;
