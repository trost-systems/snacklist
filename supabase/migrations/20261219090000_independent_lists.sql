-- A list owns its sharing boundary. Reuse the existing RLS, catalog, learning, queue
-- and subscription keys during mixed-version operation. An adopted key is sealed to
-- exactly one list for its lifetime. New lists use their own UUID for both keys.
-- An old client, cached flag, legacy invite or direct RPC cannot add a sibling.
-- Installing this migration opts nobody in. See docs/INDEPENDENT_LISTS.md.
insert into public.app_switches (key, enabled) values ('independent_lists', false);

alter table public.households add column independent_list_id uuid;
-- squawk-ignore require-concurrent-index-creation -- the column is new and null for all existing rows
create unique index households_independent_list on public.households(independent_list_id)
  where independent_list_id is not null;
alter table public.households add constraint households_one_list
  foreign key (independent_list_id, id) references public.lists(id, household_id)
  deferrable initially deferred not valid;
alter table public.households validate constraint households_one_list;

-- Each membership is one grant. The list is explicit even while clients using the old API
-- continue to address the grant by household_id. The old default_list_id is pinned to it.
alter table public.household_members add column list_id uuid;
alter table public.household_members add constraint members_list_fkey
  foreign key (list_id, household_id) references public.lists(id, household_id)
  not valid;
alter table public.household_members validate constraint members_list_fkey;
-- squawk-ignore require-concurrent-index-creation -- new column, empty partial index
create unique index members_one_grant on public.household_members(list_id, user_id)
  where list_id is not null;
alter table public.household_members add constraint members_list_pinned
  check (list_id is null or default_list_id is not distinct from list_id) not valid;
alter table public.household_members validate constraint members_list_pinned;

-- Losing the chosen list can switch what an old app displays. It must not redirect
-- an unnamed voice command or assistant to someone else. A deliberate pick clears this.
alter table public.household_members add column capture_paused boolean not null default false;

create function public.pin_list_grant() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  select h.independent_list_id into new.list_id from public.households h
  where h.id = new.household_id for key share;
  if new.list_id is not null then
    if tg_op='INSERT' then
      perform public.remember_agent_scopes(new.user_id);
    end if;
    new.default_list_id := new.list_id;
    -- The first list a guest accepts is for viewing. Sending purchases into
    -- someone else's list still requires an explicit capture choice.
    if tg_op='INSERT' and new.is_default and new.role<>'owner' then
      new.capture_paused := true;
    end if;
  end if;
  return new;
end $$;
revoke execute on function public.pin_list_grant() from public, anon, authenticated;
create trigger pin_list_grant before insert or update of household_id, list_id
  on public.household_members for each row execute function public.pin_list_grant();

-- Legacy creation keeps seeding Einkaufsliste. Independent creation (and splitting
-- an unused secondary list) supplies the sole list in the same transaction.
create or replace function public.households_first_list() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.independent_list_id is null then
    insert into public.lists (household_id, name, seed_key, position, created_at, created_by)
    values (new.id, 'Einkaufsliste', 'main', 0, new.created_at, new.created_by);
  end if;
  return null;
end $$;

create function public.check_list_partition() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_only uuid;
begin
  select h.independent_list_id into v_only from public.households h
  where h.id = new.household_id for key share;
  if v_only is not null and v_only <> new.id then
    raise exception 'independent_list' using errcode = '42501';
  end if;
  return new;
end $$;
revoke execute on function public.check_list_partition() from public, anon, authenticated;
create trigger check_list_partition before insert or update of id, household_id
  on public.lists for each row execute function public.check_list_partition();

-- Keep the compatibility name in sync so a link and an older build identify the same list.
create function public.sync_list_title() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_table_name = 'lists' then
    if auth.uid() is not null and exists (
      select from public.households h where h.independent_list_id=new.id
        and not public.is_household_admin(h.id)
    ) then raise exception 'not_admin' using errcode='42501'; end if;
    update public.households h set name = new.name
    where h.independent_list_id = new.id and h.name <> new.name;
    -- The open list streams its own title, the picker also needs other titles.
    perform public.notify_list_access(m.user_id) from public.household_members m
    where m.list_id=new.id order by m.user_id;
  elsif new.independent_list_id is not null then
    if auth.uid() is not null and not public.is_household_admin(new.id) then
      raise exception 'not_admin' using errcode='42501';
    end if;
    update public.lists l set name = public.list_name(new.name)
    where l.id = new.independent_list_id and l.name <> new.name;
  end if;
  return null;
end $$;
revoke execute on function public.sync_list_title() from public, anon, authenticated;
create trigger sync_list_title after update of name on public.lists
  for each row when (new.name is distinct from old.name) execute function public.sync_list_title();
create trigger sync_legacy_title after update of name on public.households
  for each row when (new.name is distinct from old.name) execute function public.sync_list_title();

-- Only the compatibility UI uses automatic promotion. Service-side capture checks
-- capture_paused separately. The explicit choice is one operation across devices.
create or replace function public.household_members_promote_default() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if old.is_default then
    perform public.lock_memberships(old.user_id);
    update public.household_members set is_default = true,
      -- The lost default may still have been a legacy group. Never turn a
      -- guest list or another automatic promotion into a capture choice.
      capture_paused = old.list_id is not null or list_id is not null or old.capture_paused
        or exists(select from public.list_access_changes a where a.user_id=old.user_id)
    where (household_id, user_id) = (
      select m.household_id, m.user_id from public.household_members m
      where m.user_id = old.user_id order by m.joined_at, m.household_id
      limit 1 for update
    );
  end if;
  return null;
end $$;

create or replace function public.make_default_household(p_user uuid, p_household uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform public.lock_memberships(p_user);
  if not exists (
    select from public.household_members m where m.user_id = p_user and m.household_id = p_household
  ) then
    raise exception 'not_member' using errcode = '42501';
  end if;
  update public.household_members set is_default = false
  where user_id = p_user and is_default and household_id <> p_household;
  update public.household_members set is_default = true, capture_paused = false
  where user_id = p_user and household_id = p_household and (not is_default or capture_paused);
end $$;

create function public.set_capture_list(p_list uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_scope uuid;
begin
  if auth.uid() is null or auth.jwt()->>'client_id' is not null then
    raise exception 'session_required' using errcode = '42501';
  end if;
  select m.household_id into v_scope from public.household_members m
  where m.user_id = auth.uid() and m.list_id = p_list;
  if v_scope is null then
    raise exception 'not_member' using errcode = '42501';
  end if;
  perform public.make_default_household(auth.uid(), v_scope);
end $$;
revoke execute on function public.set_capture_list(uuid) from public, anon;
grant execute on function public.set_capture_list(uuid) to authenticated;

-- Minimal revocation signal for a removed member, who can no longer see list events.
-- No title, household or membership data is broadcast. Fetch authoritative grants again.
create table public.list_access_changes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users(id) on delete cascade,
  changed_at timestamptz not null default clock_timestamp()
);
alter table public.list_access_changes enable row level security;
revoke all on public.list_access_changes from public, anon, authenticated;
grant select on public.list_access_changes to authenticated;
create policy my_list_changes on public.list_access_changes for select to authenticated
  using (user_id=(select auth.uid()));
alter publication supabase_realtime add table public.list_access_changes;

create function public.notify_list_access(p_user uuid) returns void
language sql security definer set search_path = '' as $$
  insert into public.list_access_changes(user_id)
  select id from auth.users where id=p_user
  on conflict(user_id) do update set changed_at=clock_timestamp()
$$;
revoke execute on function public.notify_list_access(uuid) from public, anon, authenticated;

-- OAuth approvals have a fixed audience. A legacy approval snapshots its existing
-- lists once, inside adoption. Creating, joining or pinning another list never grants it.
-- Keep this boundary when the *last* grant goes away. Otherwise joining
-- an old group, even after leaving all approved lists, could reopen access.
create table public.agent_list_limits (
  consent_id uuid primary key references auth.oauth_consents(id) on delete cascade,
  consented_at timestamptz not null,
  legacy_scopes uuid[] not null default '{}'
);
alter table public.agent_list_limits enable row level security;
revoke all on public.agent_list_limits from public, anon, authenticated;

create table public.agent_list_grants (
  list_id uuid not null references public.lists(id) on delete cascade,
  consent_id uuid not null references auth.oauth_consents(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  consented_at timestamptz not null,
  primary key (consent_id,list_id)
);
alter table public.agent_list_grants enable row level security;
revoke all on public.agent_list_grants from public, anon, authenticated;
create index agent_lists_member on public.agent_list_grants(list_id,user_id);

-- Freeze the existing audience on the first independent membership. Auth
-- persists its consent before the app can persist a list choice. A connection
-- interrupted between those writes must never inherit an older group. Keep
-- outstanding group approvals only until those groups have been converted.
create function public.remember_agent_scopes(p_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if exists(select from public.list_access_changes a where a.user_id=p_user) then return; end if;
  insert into public.agent_list_limits(consent_id,consented_at,legacy_scopes)
    select c.id,c.granted_at,array(
      select m.household_id from public.household_members m
      where m.user_id=c.user_id and m.list_id is null
        and (m.is_default or c.client_id not in (select public.alexa_client_ids()))
      order by m.household_id
    ) from auth.oauth_consents c where c.user_id=p_user and c.revoked_at is null
    on conflict do nothing;
end $$;
revoke execute on function public.remember_agent_scopes(uuid) from public, anon, authenticated;

-- Split children use the original scope's approval. Alexa only covered the
-- default destination. Convert the original last, retiring its group grant.
create function public.adopt_agent_access(p_scope uuid,p_source uuid default null) returns void
language sql security definer set search_path = '' as $$
  insert into public.agent_list_grants(list_id,consent_id,user_id,consented_at)
    select m.list_id,c.id,c.user_id,c.granted_at
    from public.household_members m join auth.oauth_consents c on c.user_id=m.user_id
    join public.agent_list_limits r on r.consent_id=c.id and r.consented_at=c.granted_at
    where m.household_id=p_scope and m.list_id is not null and c.revoked_at is null
      and coalesce(p_source,p_scope)=any(r.legacy_scopes)
      and (p_source is null or c.client_id not in (select public.alexa_client_ids()))
    on conflict do nothing;
  update public.agent_list_limits r set legacy_scopes=array_remove(r.legacy_scopes,p_scope)
    where p_source is null and p_scope=any(r.legacy_scopes)
$$;
revoke execute on function public.adopt_agent_access(uuid,uuid) from public, anon, authenticated;

create function public.end_agent_access() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if old.list_id is null then
    update public.agent_list_limits r set legacy_scopes=array_remove(r.legacy_scopes,old.household_id)
      from auth.oauth_consents c where c.id=r.consent_id and c.user_id=old.user_id
        and old.household_id=any(r.legacy_scopes);
  else
    delete from public.agent_list_grants g where g.list_id=old.list_id and g.user_id=old.user_id;
  end if;
  return null;
end $$;
revoke execute on function public.end_agent_access() from public, anon, authenticated;
create trigger end_agent_access after delete on public.household_members
  for each row execute function public.end_agent_access();

create function public.grant_agent_list(p_client uuid, p_list uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_consent auth.oauth_consents;
begin
  if auth.uid() is null or auth.jwt()->>'client_id' is not null
     or nullif(auth.jwt()->>'session_id','') is null then
    raise exception 'session_required' using errcode='42501';
  end if;
  perform public.lock_memberships(auth.uid());
  if not exists(select from public.household_members m where m.user_id=auth.uid() and m.list_id=p_list)
  then raise exception 'not_member' using errcode='42501'; end if;
  select * into strict v_consent from auth.oauth_consents c
    where c.user_id=auth.uid() and c.client_id=p_client and c.revoked_at is null for update;
  insert into public.agent_list_limits(consent_id,consented_at)
    values (v_consent.id,v_consent.granted_at)
    on conflict(consent_id) do update set consented_at=excluded.consented_at, legacy_scopes='{}';
  delete from public.agent_list_grants g where g.consent_id=v_consent.id;
  insert into public.agent_list_grants(list_id,consent_id,user_id,consented_at)
    values(p_list,v_consent.id,auth.uid(),v_consent.granted_at);
end $$;
revoke execute on function public.grant_agent_list(uuid,uuid) from public, anon;
grant execute on function public.grant_agent_list(uuid,uuid) to authenticated;

-- Called as the user from the MCP function, after checking the token and session.
-- Legacy groups continue to use their existing consent. The fixed scope of a
-- personal key is filtered separately by the endpoint.
create function public.agent_scopes(p_client text) returns table(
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
    )) or exists(
      select from public.agent_list_grants g
      where g.list_id=m.list_id and g.user_id=m.user_id and g.consent_id=c.id and g.consented_at=c.granted_at
    ))
  order by m.position nulls last,m.joined_at,m.household_id
$$;
revoke execute on function public.agent_scopes(text) from public, anon;
grant execute on function public.agent_scopes(text) to authenticated;

-- Consent can open on a different device, with no analytics consent or
-- with the old picker. Null means the original household-only experience.
-- An empty array means no list can be granted, even on a legacy screen.
create function public.my_list_grants() returns jsonb
language sql stable security definer set search_path = '' as $$
  select case when exists(select from public.list_access_changes a where a.user_id=auth.uid())
    or exists(select from public.household_members m where m.user_id=auth.uid() and m.list_id is not null)
  then coalesce((
    select jsonb_agg(to_jsonb(h) || jsonb_build_object(
      'list_id', m.list_id, 'list_name', l.name, 'seed_key', l.seed_key,
      'capture_paused', m.capture_paused) order by m.position nulls last, m.joined_at, h.id)
    from public.my_households() h
    join public.household_members m on m.household_id=h.id and m.user_id=auth.uid()
    join public.lists l on l.id=m.list_id
    where auth.jwt()->>'client_id' is null
  ), '[]'::jsonb) end
$$;
revoke execute on function public.my_list_grants() from public, anon;
grant execute on function public.my_list_grants() to authenticated;

-- The old picker is still needed on a mixed account or during rollback.
-- Include the minimum safety information in the same round trip. Older
-- clients keep the existing no-argument contract.
create function public.my_households(p_list_signals boolean) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(to_jsonb(h) ||
    case when p_list_signals and (m.list_id is not null or m.capture_paused)
      then jsonb_build_object('sharing_name',l.name,'capture_paused',m.capture_paused)
      else '{}'::jsonb end
    order by m.position nulls last,m.joined_at,h.id), '[]'::jsonb)
  from public.my_households() h
  join public.household_members m on m.household_id=h.id and m.user_id=auth.uid()
  left join public.lists l on l.id=m.list_id
  where auth.jwt()->>'client_id' is null
$$;
revoke execute on function public.my_households(boolean) from public, anon;
grant execute on function public.my_households(boolean) to authenticated;

-- A user with even one outstanding legacy group keeps the old
-- switcher until the group can be converted without guessing.
create function public.my_shopping_lists() returns jsonb
language sql stable security definer set search_path = '' as $$
  select case when auth.uid() is not null and auth.jwt()->>'client_id' is null
    and public.app_switch('independent_lists')
    and not exists(select from public.household_members m
      where m.user_id=auth.uid() and m.list_id is null)
  then coalesce(public.my_list_grants(),'[]'::jsonb) end
$$;
revoke execute on function public.my_shopping_lists() from public, anon;
grant execute on function public.my_shopping_lists() to authenticated;

create function public.create_independent_list(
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
  if not public.app_switch('independent_lists') or exists(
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
revoke execute on function public.create_independent_list(uuid,text,text[]) from public, anon;
grant execute on function public.create_independent_list(uuid,text,text[]) to authenticated;

-- A past removal or join decision must not turn into a live title feed.
-- Retain the already visible name for the lifetime of the existing notice.
alter table public.household_removals add column notice_name text;
alter table public.join_requests add column notice_name text;
create function public.remember_list_notice() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  -- Do not take a stronger lock when the old household has no independent list.
  select l.name into new.notice_name
  from public.households h join public.lists l on l.id=h.independent_list_id
  where h.id=new.household_id for share of h;
  return new;
end $$;
revoke execute on function public.remember_list_notice() from public, anon, authenticated;
create trigger remember_removal_title before insert or update of removed_at on public.household_removals
  for each row execute function public.remember_list_notice();
create trigger remember_request_title before insert on public.join_requests
  for each row execute function public.remember_list_notice();

create or replace function public.my_household_removals()
returns table(household_id uuid,household_name text,removed_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select r.household_id,coalesce(r.notice_name,h.name),r.removed_at
  from public.household_removals r join public.households h on h.id=r.household_id
  where r.user_id=auth.uid() and r.removed_at>=now()-interval '30 days'
  order by r.removed_at,r.household_id
$$;
create or replace function public.my_join_requests()
returns table(id uuid,household_id uuid,household_name text,decision text,created_at timestamptz,decided_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select r.id,r.household_id,coalesce(r.notice_name,h.name),r.decision,r.created_at,r.decided_at
  from public.join_requests r join public.households h on h.id=r.household_id
  where r.user_id=auth.uid() and (r.decision is null or r.decided_at>now()-interval '7 days')
  order by r.created_at desc,r.id
$$;

-- Service-only conversion, one old partition per transaction. Keep the populated list
-- in place with its catalog, history, claims, keys, old links, queue IDs and purchases.
-- A genuinely unused extra list can move with its ID. Never derive attribution from
-- a name or silently change the scope of a live link, delegated key or grant.
create function public.adopt_shopping_lists(p_household uuid) returns integer
language plpgsql security definer set search_path = '' as $$
declare
  v_home public.households;
  v_main uuid;
  v_list public.lists;
  v_count int := 1;
  v_user uuid;
begin
  for v_user in select m.user_id from public.household_members m
    where m.household_id=p_household order by m.user_id
  loop
    perform public.lock_memberships(v_user);
    perform public.remember_agent_scopes(v_user);
  end loop;
  perform public.lock_household_lists(p_household);
  select * into strict v_home from public.households where id=p_household for update;
  if v_home.independent_list_id is not null then return 0; end if;
  if v_home.archived_at is not null or not exists(
    select from public.household_members m where m.household_id=p_household and m.role='owner'
  ) then raise exception 'missing_owner'; end if;
  perform from public.lists where household_id=p_household for update;
  v_main := public.first_list(p_household);
  if v_main is null then raise exception 'missing_list'; end if;
  -- A single list today may have had a sibling before. Neither event history
  -- nor old offline trips use a list foreign key. Undo can restore a merge
  -- snapshot even after the list it named has disappeared.
  if exists(select from public.item_events where household_id=p_household and list_id is distinct from v_main)
    or exists(select from public.trip_sessions where household_id=p_household and list_id is distinct from v_main)
    or exists(select from public.item_merges where household_id=p_household
      and (merged_row->>'list_id') is distinct from v_main::text)
  then raise exception 'history_needs_review'; end if;
  for v_list in select * from public.lists l where l.household_id=p_household and l.id<>v_main
    order by l.position, l.created_at, l.id
  loop
    if exists(select from public.items where list_id=v_list.id)
       or exists(select from public.trips where household_id=p_household and session_id is null)
       or exists(select from public.household_members m where m.household_id=p_household
          and (m.role<>'owner' or (m.default_list_id is not null and m.default_list_id<>v_main)))
       or exists(select from public.invites where household_id=p_household and revoked_at is null
          and expires_at>now() and use_count<max_uses)
       or exists(select from public.join_requests where household_id=p_household and decided_at is null)
       or exists(select from public.personal_access_tokens where household_id=p_household
          and kind<>'siri' and revoked_at is null)
       or exists(select from public.entitlements where household_id=p_household)
       or exists(select from public.purchases where bound_household=p_household)
    then raise exception 'split_needs_review'; end if;
    insert into public.households(id,name,created_by,created_at,currency,independent_list_id)
      values(v_list.id,v_list.name,v_list.created_by,v_list.created_at,v_home.currency,v_list.id);
    update public.lists set household_id=v_list.id, position=0 where id=v_list.id;
    insert into public.household_members(household_id,user_id,role,joined_at)
      select v_list.id,m.user_id,m.role,m.joined_at from public.household_members m
      where m.household_id=p_household;
    perform public.seed_household(v_list.id,false);
    perform public.adopt_agent_access(v_list.id,p_household);
    v_count := v_count+1;
  end loop;
  -- Existing notices referred to the old household. Preserve that public title.
  update public.household_removals set notice_name=v_home.name where household_id=p_household;
  update public.join_requests set notice_name=v_home.name where household_id=p_household;
  update public.households set independent_list_id=v_main where id=p_household;
  update public.household_members set list_id=v_main where household_id=p_household;
  perform public.adopt_agent_access(p_household);
  return v_count;
end $$;
revoke execute on function public.adopt_shopping_lists(uuid) from public, anon, authenticated;
grant execute on function public.adopt_shopping_lists(uuid) to service_role;

-- New links can only be issued or revoked by a list manager. Reuse the existing
-- random code, expiry, preview throttling, join approval and removal checks.
create function public.check_list_inviter() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if exists(
    select from public.households h where h.id=new.household_id and h.independent_list_id is not null
  ) then
    if tg_op='UPDATE' then
      -- auth.users deletion may null the sender before membership cleanup.
      if new.created_by is null then new.revoked_at := coalesce(new.revoked_at,now()); end if;
      return new;
    end if;
    if auth.uid() is not null and
       (auth.jwt()->>'client_id' is not null or not exists(
         select from public.household_members m where m.household_id=new.household_id
           and m.user_id=auth.uid() and m.role in ('owner','admin') for share
       )) then
      raise exception 'not_admin' using errcode = '42501';
    end if;
    if new.kind<>'person' or new.max_uses<>1 then
      raise exception 'person_link_required' using errcode='22023';
    end if;
  end if;
  return new;
end $$;
revoke execute on function public.check_list_inviter() from public, anon, authenticated;
create trigger check_list_inviter before insert or update of created_by on public.invites
  for each row execute function public.check_list_inviter();

create function public.can_manage_links(p_household uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select public.is_household_member(p_household) and exists(
    select from public.households h where h.id=p_household and
    (h.independent_list_id is null or
      (auth.jwt()->>'client_id' is null and public.is_household_admin(h.id)))
  )
$$;
revoke execute on function public.can_manage_links(uuid) from public, anon;
grant execute on function public.can_manage_links(uuid) to authenticated;
create policy list_links_managers on public.invites as restrictive for select to authenticated
  using (public.can_manage_links(household_id));

CREATE OR REPLACE FUNCTION public.revoke_invite(p_invite uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_invite public.invites;
begin
  -- Twice: read, then locked.
  for v_round in 1 .. 2 loop
    if v_round = 1 then
      select * into v_invite from public.invites i where i.id = p_invite;
    else
      select * into v_invite from public.invites i where i.id = p_invite for update;
    end if;
    if v_invite.id is null or not public.is_household_member(v_invite.household_id) then
      raise exception 'not_a_member' using errcode = '42501';
    elsif not public.can_manage_links(v_invite.household_id)
        or (v_invite.kind = 'group' and public.my_role_in(v_invite.household_id) = 'member') then
      raise exception 'not_admin' using errcode = '42501';
    end if;
  end loop;
  update public.invites i set revoked_at = coalesce(i.revoked_at, now()) where i.id = p_invite;
end $function$;

create or replace function public.household_invites(p_household uuid)
returns table(id uuid, kind text, code text, expires_at timestamptz, max_uses int, use_count int,
              created_by uuid, created_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_household_member(p_household) then
    raise exception 'not_member' using errcode = '42501';
  end if;
  if not public.can_manage_links(p_household) then return; end if;
  return query
  select i.id, i.kind, i.code, i.expires_at, i.max_uses, i.use_count, i.created_by, i.created_at
  from public.invites i
  where i.household_id = p_household and i.revoked_at is null and i.expires_at > now()
    and (i.use_count < i.max_uses or i.id = (
      select g.id from public.invites g
      where g.household_id = p_household and g.kind = 'group' and g.revoked_at is null
        and g.expires_at > now()
      order by g.created_at desc, g.id
      limit 1
    ))
  order by i.created_at desc, i.id;
end $$;

create function public.list_access_changed() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_member public.household_members;
  v_user uuid;
begin
  v_member := case when tg_op='DELETE' then old else new end;
  if v_member.list_id is not null then
    -- Everyone needs a fresh count and roles on a join or removal. A default
    -- choice is private. Lock the signals in a consistent order.
    for v_user in
      select v_member.user_id
      union select m.user_id from public.household_members m
        where m.household_id=v_member.household_id
          and (tg_op<>'UPDATE' or old.role is distinct from new.role)
      order by 1
    loop
      perform public.notify_list_access(v_user);
    end loop;
  end if;
  return null;
end $$;
revoke execute on function public.list_access_changed() from public, anon, authenticated;
create trigger list_access_changed after insert or update of list_id,role,is_default,capture_paused or delete
  on public.household_members for each row execute function public.list_access_changed();

-- The confirmation reflects what will happen. If another member leaves or
-- joins while it is open, ask again before deleting or transferring a list.
create function public.leave_shopping_list(p_list uuid, p_delete boolean) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_scope uuid;
  v_last boolean;
begin
  if auth.uid() is null or auth.jwt()->>'client_id' is not null then
    raise exception 'session_required' using errcode='42501';
  end if;
  select household_id into v_scope from public.household_members m
    where m.user_id=auth.uid() and m.list_id=p_list;
  if v_scope is null then raise exception 'not_member' using errcode='42501'; end if;
  perform public.lock_memberships(auth.uid());
  perform public.lock_trip_detection(v_scope);
  perform from public.households h where h.id=v_scope for update;
  select count(*)=1 into v_last from public.household_members where household_id=v_scope;
  if v_last is distinct from p_delete then
    raise exception 'list_members_changed' using errcode='40001';
  end if;
  return public.leave_household(v_scope,false);
end $$;
revoke execute on function public.leave_shopping_list(uuid,boolean) from public, anon;
grant execute on function public.leave_shopping_list(uuid,boolean) to authenticated;

-- The oldest clients could only replace a household. Preserve that contract
-- between two legacy groups. Once either side is a list, add access instead.
-- In particular, never delete an existing private list when opening a link.
create or replace function public.accept_invite(p_code text, p_archive boolean) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_claim record;
  v_previous text := 'none';
  v_add boolean;
begin
  select * into v_claim from public.claim_invite(p_code, false);
  if v_claim.status <> 'ok' then
    return jsonb_build_object('status',v_claim.status,'household_id',v_claim.household_id);
  end if;
  v_add := exists(select from public.households h where h.id=v_claim.household_id
      and h.independent_list_id is not null)
    or exists(select from public.household_members m where m.user_id=auth.uid() and m.list_id is not null);
  if not v_add then
    v_previous := public.leave_current_household(p_archive);
  end if;
  insert into public.household_members (household_id,user_id,role)
    values (v_claim.household_id,auth.uid(),'member');
  if not v_add then
    perform public.make_default_household(auth.uid(),v_claim.household_id);
  end if;
  return jsonb_build_object('status','joined','household_id',v_claim.household_id,'previous',v_previous);
end $$;

-- The old restore form also used to replace the current household.
-- Restoring an archive must not delete a list or change its capture target.
CREATE OR REPLACE FUNCTION public.unarchive_household(p_household uuid, p_archive boolean)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_previous text;
begin
  perform from public.households h
  where h.id = p_household and h.archived_by = auth.uid() and h.archived_at is not null
  for update;
  if not found then
    return jsonb_build_object('status', 'not_found');
  end if;
  if exists(select from public.household_members m
       where m.user_id=auth.uid() and m.list_id is not null)
    or exists(select from public.households h where h.id=p_household and h.independent_list_id is not null)
  then return public.unarchive_household_add(p_household); end if;
  v_previous := public.leave_current_household(p_archive);
  update public.households set archived_at = null, archived_by = null where id = p_household;
  insert into public.household_members (household_id, user_id, role)
  values (p_household, auth.uid(), 'owner');
  perform public.make_default_household(auth.uid(), p_household);
  return jsonb_build_object('status', 'unarchived', 'previous', v_previous);
end $function$;
