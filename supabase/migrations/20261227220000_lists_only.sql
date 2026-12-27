-- No implicit conversion, data loss or rollback to the old picker. Refuse
-- deployment if a shopper still needs the operator-reviewed adoption step.
do $$
begin
  if exists (select from public.household_members where list_id is null) then
    raise exception 'unconverted_list_memberships: review scripts/lists/inventory.sql before deployment';
  end if;
end $$;

-- Project grants directly from the pinned membership. The partition ID
-- still keys offline operations and may differ from the visible list ID.
-- An account with no grants never inherits broad assistant access.
create or replace function public.my_list_grants() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', m.household_id, 'list_id', l.id, 'name', l.name, 'list_name', l.name,
    'seed_key', l.seed_key, 'role', m.role, 'is_default', m.is_default,
    'capture_paused', m.capture_paused, 'joined_at', m.joined_at,
    'join_approval', h.join_approval, 'premium', public.household_has_premium(m.household_id),
    'member_count', (select count(*) from public.household_members o where o.list_id=l.id),
    'open_count', (select count(*) from public.items i
      where i.household_id=m.household_id and i.status='active')
  ) order by m.position nulls last, m.joined_at, m.household_id), '[]'::jsonb)
  from public.household_members m
  join public.households h on h.id=m.household_id and h.independent_list_id=m.list_id
  join public.lists l on l.household_id=m.household_id and l.id=m.list_id
  where m.user_id=auth.uid() and auth.jwt()->>'client_id' is null
$$;

-- The client no longer has a household picker. Refuse an incomplete account
-- rather than returning a partial membership snapshot (which evicts offline data).
-- Keep the partition keys and list IDs of adopted lists intact.
create or replace function public.my_shopping_lists() returns jsonb
language sql stable security definer set search_path = '' as $$
  select case when auth.uid() is not null and auth.jwt()->>'client_id' is null
    and not exists(
      select from public.household_members m
      join public.households h on h.id=m.household_id
      where m.user_id=auth.uid() and (m.list_id is null or m.list_id is distinct from h.independent_list_id)
    )
  then public.my_list_grants() end
$$;

create or replace function public.create_independent_list(
  p_request_id uuid, p_name text, p_stores text[] default '{}'
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := auth.uid();
  v_title text := public.list_name(p_name);
  v_id uuid;
  v_store text;
begin
  if v_user is null or auth.jwt()->>'client_id' is not null then
    raise exception 'session_required' using errcode = '42501';
  end if;
  if p_request_id is null then
    raise exception 'request_id_required' using errcode = '22023';
  end if;
  perform public.lock_memberships(v_user);
  select h.independent_list_id into v_id from public.households h
  where h.created_by = v_user and h.request_id = p_request_id;
  if found then
    if v_id is null or not public.is_household_member(v_id) then
      raise exception 'request_conflict' using errcode = '22023';
    end if;
    return v_id;
  end if;
  if exists(
    select from public.household_members m where m.user_id=v_user and m.list_id is null
  ) then
    raise exception 'lists_unavailable' using errcode = '42501';
  end if;
  v_id := gen_random_uuid();
  insert into public.households(id, name, created_by, request_id, independent_list_id)
    values (v_id, v_title, v_user, p_request_id, v_id);
  insert into public.lists(id, household_id, name, created_by)
    values (v_id, v_id, v_title, v_user);
  insert into public.household_members(household_id, user_id, role)
    values (v_id, v_user, 'owner');
  perform public.seed_household(v_id, false);
  foreach v_store in array coalesce(p_stores,'{}'::text[]) loop
    perform public.add_store(v_id, v_store);
  end loop;
  return v_id;
end $$;

create or replace function public.shopping_contacts(p_list uuid)
returns table(user_id uuid, display_name text, offer_id uuid)
language sql stable security definer set search_path = '' as $$
  select distinct b.user_id,
    case when p.display_name_chosen_at is not null then p.display_name end,
    o.id
  from public.household_members a
  join public.household_members b on b.household_id=a.household_id and b.list_id=a.list_id
  join public.profiles p on p.id=b.user_id
  left join public.list_offers o on o.recipient=b.user_id and o.list_id=p_list and o.expires_at>now()
  where a.user_id=auth.uid() and auth.jwt()->>'client_id' is null
    and exists(select from public.household_members m where m.list_id=p_list
      and m.user_id=auth.uid() and m.role in ('owner','admin'))
    and not exists(select from public.household_members m where m.list_id=p_list and m.user_id=b.user_id)
  order by 2,1
$$;

create or replace function public.invite_shopping_contact(p_list uuid,p_recipient uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_id uuid;
begin
  if auth.uid() is null or auth.jwt()->>'client_id' is not null or
     not exists(
      select from public.shopping_contacts(p_list) c where c.user_id=p_recipient
    ) or not exists(
      select from public.household_members m where m.list_id=p_list
        and m.user_id=auth.uid() and m.role in ('owner','admin') for share
    ) then raise exception 'not_available' using errcode='42501'; end if;
  insert into public.list_offers(list_id,sender,recipient)
    values(p_list,auth.uid(),p_recipient)
    on conflict(list_id,recipient) do update set sender=excluded.sender,
      id=excluded.id,expires_at=excluded.expires_at
      where public.list_offers.expires_at<=now()
    returning id into v_id;
  if v_id is null then
    select id into v_id from public.list_offers where list_id=p_list and recipient=p_recipient;
  else
    perform public.notify_list_access(p_recipient);
  end if;
  return v_id;
end $$;

create or replace function public.agent_creation_available(p_client uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select auth.uid() is not null and auth.jwt()->>'client_id' is null
    and public.app_switch('mcp_lists')
    and p_client not in (select public.alexa_client_ids())
    and not exists(select from public.household_members m where m.user_id=auth.uid() and m.list_id is null)
$$;

-- Keep the connected-app check on every route. Retire the household
-- mutation endpoints at the API boundary. The owner-only migration tools
-- still need the old schema, and leave_shopping_list calls leave_household
-- internally after checking the exact list and last-member confirmation.
create or replace function app_api.require_app_api() returns void
language plpgsql stable set search_path = '' as $$
begin
  if auth.jwt()->>'client_id' is not null then
    raise exception 'use_connected_app_endpoint' using errcode='42501';
  end if;
  if current_setting('request.path', true) ~
    '(^|/)rpc/(create_household|join_household|leave_household|leave_current_household|archive_household|unarchive_household|rename_household)/?$' then
    raise exception 'use_shopping_lists' using errcode='42501';
  end if;
end $$;

delete from public.app_switches where key='independent_lists';
