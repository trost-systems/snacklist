-- The list-only MCP catalog and its list creation stay off until privacy
-- section 7 is cleared. This switch is separate from mcp_lists_stores, which
-- still gates the compatibility catalog's list and store tools.
insert into public.app_switches (key, enabled) values ('mcp_lists', false);

comment on table public.app_switches is
  'Job 47: server-side switches, set by the service role only (NEEDS_LEAD "Job 47", "Job 49", "Job 50"). household_archive: archiving a household on the last leave is allowed. premium_offer (job 49): the app may offer Snacklist Premium for sale. integration_lock (job 50): MCP and the API (job 73) need the caller''s own Snacklist Premium (job 419); Siri (job 184) and Alexa (job 72) stay free. NEVER switch integration_lock on before the public launch and a lead decision: only after the Lifetime grant script ran (scripts/iap/beta-lifetime.ts) and the users accepted the new Terms in the app (Legal must-fix 7 and 17, docs/PAYWALL_RELEASE.md 6.4). public_api (job 75): the public API is served and API keys can be made. claude_listing (PR857-S1): Mehr › Integrationen & Zugänge names Claude. Seeded off. Never turn it on while docs/store/BRAND_LIVE.md marks Claude Live no. The app reads claude_listing() and shows nothing when that read fails. mcp_lists: converted accounts see the list-only MCP catalog, including creating lists, managing stores and future-list access. Seeded off. Separate from mcp_lists_stores, which still gates the compatibility catalog''s list and store tools.';

create function public.mcp_lists() returns boolean
language sql stable security definer set search_path = '' as $$
  select public.app_switch('mcp_lists')
$$;
revoke execute on function public.mcp_lists() from public, anon;
grant execute on function public.mcp_lists() to authenticated;

-- An existing approval stays restricted, including on an older app's reapproval.
alter table public.agent_list_limits add column list_access text not null default 'selected'
  check (list_access in ('selected','create','all'));

-- Do not offer a permission this client or an account mid-conversion cannot use.
create function public.agent_creation_available(p_client uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select auth.uid() is not null and auth.jwt()->>'client_id' is null
    and public.app_switch('mcp_lists') and public.app_switch('independent_lists')
    and p_client not in (select public.alexa_client_ids())
    and not exists(select from public.household_members m where m.user_id=auth.uid() and m.list_id is null)
$$;
revoke execute on function public.agent_creation_available(uuid) from public,anon;
grant execute on function public.agent_creation_available(uuid) to authenticated;

create function public.grant_agent_lists(p_client uuid, p_lists uuid[], p_access text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_consent auth.oauth_consents;
begin
  if auth.uid() is null or auth.jwt()->>'client_id' is not null
     or nullif(auth.jwt()->>'session_id','') is null then
    raise exception 'session_required' using errcode='42501';
  end if;
  if p_access is null or p_access not in ('selected','create','all')
     or coalesce(cardinality(p_lists),0) not between 1 and 20 then
    raise exception 'invalid_choice' using errcode='22023';
  end if;
  perform public.lock_memberships(auth.uid());
  if p_access <> 'selected' and public.agent_creation_available(p_client) is not true then
    raise exception 'lists_unavailable' using errcode='42501';
  end if;
  if exists(select from unnest(p_lists) as x(id) where not exists(
    select from public.household_members m where m.user_id=auth.uid() and m.list_id=x.id
  )) then raise exception 'not_member' using errcode='42501'; end if;
  select * into strict v_consent from auth.oauth_consents c
    where c.user_id=auth.uid() and c.client_id=p_client and c.revoked_at is null for update;
  insert into public.agent_list_limits(consent_id,consented_at,list_access)
    values (v_consent.id,v_consent.granted_at,p_access)
    on conflict(consent_id) do update set consented_at=excluded.consented_at,
      legacy_scopes='{}',list_access=excluded.list_access;
  delete from public.agent_list_grants g where g.consent_id=v_consent.id;
  insert into public.agent_list_grants(list_id,consent_id,user_id,consented_at)
    select distinct x.id,v_consent.id,auth.uid(),v_consent.granted_at from unnest(p_lists) x(id);
end $$;
revoke execute on function public.grant_agent_lists(uuid,uuid[],text) from public, anon;
grant execute on function public.grant_agent_lists(uuid,uuid[],text) to authenticated;

create or replace function public.grant_agent_list(p_client uuid, p_list uuid) returns void
language sql set search_path = '' as $$
  select public.grant_agent_lists(p_client,array[p_list],'selected')
$$;

-- Only the explicitly chosen "all" follows future independent memberships.
create or replace function public.agent_scopes(p_client text) returns table(
  id uuid, name text, member_count integer, list_id uuid, list_name text, capture_paused boolean
)
language sql stable security definer set search_path = '' as $$
  select h.id,h.name,h.member_count,m.list_id,l.name,m.capture_paused
  from public.my_households() h
  join public.household_members m on m.household_id=h.id and m.user_id=auth.uid()
  left join public.lists l on l.id=m.list_id
  left join auth.oauth_consents c on c.user_id=m.user_id and c.client_id::text=p_client and c.revoked_at is null
  left join public.agent_list_limits r on r.consent_id=c.id and r.consented_at=c.granted_at
  where auth.jwt()->>'client_id' is null and (
    p_client is null or
    (m.list_id is null and (
      m.household_id=any(r.legacy_scopes) or
      (r.consent_id is null and not exists(select from public.list_access_changes a where a.user_id=m.user_id))
    )) or (m.list_id is not null and r.list_access='all') or exists(
      select from public.agent_list_grants g
      where g.list_id=m.list_id and g.user_id=m.user_id and g.consent_id=c.id and g.consented_at=c.granted_at
    ))
  order by m.position nulls last,m.joined_at,m.household_id
$$;

create function public.my_agent_permissions() returns table(client_id uuid,list_access text)
language sql stable security definer set search_path = '' as $$
  select c.client_id,r.list_access from auth.oauth_consents c
  join public.agent_list_limits r on c.id=r.consent_id and c.granted_at=r.consented_at
  where c.user_id=auth.uid() and c.revoked_at is null and auth.jwt()->>'client_id' is null
$$;
revoke execute on function public.my_agent_permissions() from public, anon;
grant execute on function public.my_agent_permissions() to authenticated;

-- An opaque request key is scoped to one approval. Do not retain shopping text.
-- A retry cannot use the native app's request id to claim a private list, or
-- repopulate a list after a shopper has checked off its contents.
create table app_api.list_creations (
  consent_id uuid not null references auth.oauth_consents(id) on delete cascade,
  consented_at timestamptz not null,
  request_key bytea not null,
  payload_hash bytea not null,
  list_id uuid references public.lists(id) on delete set null,
  primary key (consent_id,consented_at,request_key)
);
alter table app_api.list_creations enable row level security;
revoke all on app_api.list_creations from public, anon, authenticated;

-- Only the MCP worker's asUser transaction supplies a verified client here.
create function app_api.create_agent_list(p_client uuid,p_request text,p_name text,p_items jsonb,p_stores text[])
returns table(id uuid,created boolean)
language plpgsql security definer set search_path = '' as $$
declare
  v_consent auth.oauth_consents;
  v_key bytea := sha256(convert_to(p_request,'UTF8'));
  v_hash bytea := sha256(convert_to(jsonb_build_array(p_name,p_items,p_stores)::text,'UTF8'));
  v_old app_api.list_creations;
  v_list uuid;
begin
  if auth.jwt()->>'session_id' is not null or public.agent_creation_available(p_client) is not true then
    raise exception 'creation_denied' using errcode='42501';
  end if;
  perform public.lock_memberships(auth.uid());
  select c.* into v_consent from auth.oauth_consents c
    join public.agent_list_limits r on r.consent_id=c.id and r.consented_at=c.granted_at
    where c.user_id=auth.uid() and c.client_id=p_client and c.revoked_at is null
      and r.list_access in ('create','all') for update of c;
  if not found then raise exception 'creation_denied' using errcode='42501'; end if;
  select * into v_old from app_api.list_creations b where b.consent_id=v_consent.id
    and b.consented_at=v_consent.granted_at and b.request_key=v_key;
  if found then
    if v_old.payload_hash <> v_hash or not exists(select from public.agent_scopes(p_client::text) s
      where s.list_id=v_old.list_id) then
      raise exception 'request_conflict' using errcode='22023';
    end if;
    return query select v_old.list_id,false;
    return;
  end if;
  v_list := public.create_independent_list(gen_random_uuid(),p_name,p_stores);
  insert into public.agent_list_grants(list_id,consent_id,user_id,consented_at)
    values(v_list,v_consent.id,auth.uid(),v_consent.granted_at);
  insert into app_api.list_creations(consent_id,consented_at,request_key,payload_hash,list_id)
    values(v_consent.id,v_consent.granted_at,v_key,v_hash,v_list);
  return query select v_list,true;
end $$;
revoke execute on function app_api.create_agent_list(uuid,text,text,jsonb,text[]) from public, anon;
grant execute on function app_api.create_agent_list(uuid,text,text,jsonb,text[]) to authenticated;

-- A new independent list starts learning immediately, even before a phone opens it.
create function app_api.start_walk_order() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op='UPDATE' then
    -- Adoption can run without a shopper's JWT. Preserve known positions.
    -- For older rows without memory, keep their current sort key as a seed.
    perform pg_advisory_xact_lock(hashtextextended('item_order:' || new.id::text,0));
    insert into public.item_order_memory(household_id,store_id,item_key,position,seed_position,source)
      select new.id,i.store_id,public.item_order_key(i.canonical_key,i.name),
        i.sort_key,i.sort_key,'learned'
      from public.items i where i.household_id=new.id
      order by i.status='active' desc,i.sort_key,i.created_at,i.id
      on conflict (household_id,store_id,item_key) do nothing;
    update public.items i set sort_key=m.position
      from public.item_order_memory m
      where i.household_id=new.id and m.household_id=new.id
        and m.store_id is not distinct from i.store_id
        and m.item_key=public.item_order_key(i.canonical_key,i.name)
        and i.sort_key is distinct from m.position;
    insert into public.trip_detection_state(household_id,detect_from) values(new.id,now())
      on conflict(household_id) do nothing;
  end if;
  new.order_mode := 'learned';
  return new;
end $$;
revoke execute on function app_api.start_walk_order() from public,anon,authenticated;
create trigger start_walk_order before insert or update of independent_list_id on public.households
  for each row when (new.independent_list_id is not null and new.order_mode <> 'learned')
  execute function app_api.start_walk_order();

-- Also initialise pilot lists that were already converted before this migration.
update public.households set independent_list_id=independent_list_id
  where independent_list_id is not null and order_mode <> 'learned';

-- Existing positions stay intact. Unfamiliar items follow the last known
-- position in input order until the shopper teaches the store their route.
create or replace function public.item_order_prior(p_household uuid,p_store uuid,p_category uuid)
returns double precision language sql stable set search_path = '' as $$
  select case when exists(select from public.households h
      where h.id=p_household and h.independent_list_id is not null) then
    (select coalesce(max(greatest(m.seed_position,m.position)),0)+1
     from public.item_order_memory m
     where m.household_id=p_household and m.store_id is not distinct from p_store)
  else (
    with b as (
      select coalesce(public.category_walk_rank(p_household,p_store,p_category),0)::double precision * 1e6 as low
    )
    select coalesce((select max(m.seed_position) from public.item_order_memory m
      where m.household_id=p_household and m.store_id is not distinct from p_store
        and m.seed_position >= b.low and m.seed_position < b.low + 1e6),b.low)+1 from b
  ) end
$$;
