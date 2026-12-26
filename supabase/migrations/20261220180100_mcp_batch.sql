-- Build the same name/brand/properties lookup as add_list_item once. A
-- per-item scan re-stemmed every open row twice for each new product.
-- Keep parse_item and the normal insert triggers, including the second
-- duplicate check for reordered details and the canonical route key.
create or replace function app_api.add_list_items(p_scope uuid,p_list uuid,p_items jsonb)
returns table(item_id uuid,already_open boolean)
language plpgsql set search_path = '' as $$
declare
  v_item record;
  v_parsed record;
  v_open jsonb;
  v_key text;
  v_brand text;
  v_props text;
  v_added_at timestamptz;
begin
  if jsonb_array_length(p_items) not between 1 and 100 then
    raise exception 'invalid_batch' using errcode='22023';
  end if;
  if not exists(select from public.lists l where l.id=p_list and l.household_id=p_scope)
  then raise exception 'list_not_found' using errcode='P0002'; end if;
  perform public.lock_household_items(p_scope);
  select coalesce(jsonb_object_agg(
    public.item_name_key(concat_ws(' ',i.name,i.brand,i.properties)),i.id
    order by i.created_at desc,i.id desc),'{}') into v_open
    from public.items i where i.household_id=p_scope and i.list_id=p_list and i.status='active';
  for v_item in select * from jsonb_to_recordset(p_items)
    as x(name text,store uuid,brand text,properties text,quantity text)
  loop
    select * into v_parsed from public.parse_item(p_scope,v_item.name);
    if coalesce(v_parsed.name,'')='' then raise exception 'empty_item' using errcode='22023'; end if;
    v_brand := coalesce(nullif(btrim(v_item.brand),''),v_parsed.brand);
    v_props := coalesce(nullif(btrim(v_item.properties),''),v_parsed.properties);
    v_key := public.item_name_key(concat_ws(' ',v_parsed.name,v_brand,v_props));
    item_id := (v_open->>v_key)::uuid;
    already_open := item_id is not null;
    if not already_open then
      perform set_config('family_groceries.open_duplicate','',true);
      -- Variants share a walking position. Both the app and MCP break
      -- ties by creation time, then ID. now() is identical across a batch
      -- and would shuffle variants by their random IDs.
      v_added_at := greatest(clock_timestamp(),v_added_at+interval '1 microsecond');
      insert into public.items(household_id,list_id,name,store_id,brand,properties,quantity,created_at,updated_at)
        values(p_scope,p_list,v_parsed.name,coalesce(v_item.store,v_parsed.store_id),
          v_brand,v_props,coalesce(nullif(btrim(v_item.quantity),''),v_parsed.quantity),v_added_at,v_added_at)
        returning id into item_id;
      if not found then
        item_id := nullif(current_setting('family_groceries.open_duplicate',true),'')::uuid;
        if item_id is null then raise exception 'item_changed' using errcode='P0002'; end if;
        already_open := true;
      end if;
      v_open := v_open || jsonb_build_object(v_key,item_id);
    end if;
    return next;
  end loop;
end $$;
revoke execute on function app_api.add_list_items(uuid,uuid,jsonb) from public,anon;
grant execute on function app_api.add_list_items(uuid,uuid,jsonb) to authenticated;

-- Targets were resolved together, before the first rename. Never turn a
-- missing/deleted/ticked row into a partial success.
create or replace function app_api.edit_list_items(p_scope uuid,p_list uuid,p_items jsonb)
returns void language plpgsql set search_path = '' as $$
declare
  v_edit jsonb;
  v_id uuid;
begin
  if jsonb_array_length(p_items) not between 1 and 100 then
    raise exception 'invalid_batch' using errcode='22023';
  end if;
  for v_edit in select value from jsonb_array_elements(p_items) loop
    v_id := (v_edit->>'id')::uuid;
    perform from public.items i where i.id=v_id and i.household_id=p_scope
      and i.list_id=p_list and i.status='active' for update;
    if not found then raise exception 'item_changed' using errcode='P0002'; end if;
    if v_edit ?| array['name','quantity','brand','properties'] then
      update public.items i set
        name=coalesce(v_edit->>'name',i.name),
        quantity=case when v_edit ? 'quantity' then v_edit->>'quantity' else i.quantity end,
        brand=case when v_edit ? 'brand' then v_edit->>'brand' else i.brand end,
        properties=case when v_edit ? 'properties' then v_edit->>'properties' else i.properties end
      where i.id=v_id;
    end if;
    if v_edit ? 'store' then
      perform public.move_item(v_id,(v_edit->>'store')::uuid,null);
    end if;
  end loop;
end $$;
revoke execute on function app_api.edit_list_items(uuid,uuid,jsonb) from public,anon;
grant execute on function app_api.edit_list_items(uuid,uuid,jsonb) to authenticated;

-- On a small table the planner picks a scan and re-evaluates the fuzzy
-- lookup for every remembered row. It depends only on the input name.
create or replace function public.suggest_store(p_household uuid, p_name text) returns uuid
language plpgsql stable security definer set search_path = '' as $$
declare
  v_key text := public.item_key(p_name);
  v_store uuid;
  v_canonical text;
begin
  if auth.uid() is not null and not public.is_household_member(p_household) then
    raise exception 'not_a_member' using errcode = '42501';
  end if;
  select m.store_id into v_store from public.item_store_memory m
  where m.household_id = p_household and m.item_key = v_key
  order by m.updated_at desc
  limit 1;
  if v_store is null and exists (select from public.item_store_memory m where m.household_id = p_household) then
    v_canonical := public.canonical_of_key(v_key);
    select m.store_id into v_store from public.item_store_memory m
    where m.household_id = p_household and m.canonical_key = v_canonical
    order by m.updated_at desc
    limit 1;
  end if;
  return v_store;
end $$;
