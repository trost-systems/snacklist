-- Only run from the local db gate. Random disposable accounts, no real links.
\set ON_ERROR_STOP on
begin;
select gen_random_uuid() as review_id,gen_random_uuid() as regular_id,
  gen_random_uuid() as client_id \gset
insert into auth.users(id,email) values
  (:'review_id',:'review_id'||'@fixture.invalid'),(:'regular_id',:'regular_id'||'@fixture.invalid');
set local role authenticated;
select set_config('request.jwt.claims',json_build_object('sub',:'review_id','role','authenticated')::text,true) as claims \gset
select id as spare from public.create_household(gen_random_uuid(),'Spare') \gset
select id as keep_household from public.create_household(gen_random_uuid(),'Reviewer') \gset
select id as extra from public.create_list(:'keep_household','Extra',gen_random_uuid()) \gset
insert into public.items(household_id,list_id,name) values (:'keep_household',:'extra','Spare');
reset role;
select public.promotional_premium_sync(:'keep_household',true,null) as granted \gset
insert into public.user_entitlements(user_id,source,premium_source)
  values(:'review_id','promotional','promotional');
select array[:'spare',:'keep_household'] as scope_ids \gset
select array_agg(id) as list_ids from public.lists where household_id=any(:'scope_ids'::uuid[]) \gset
insert into auth.oauth_clients(id,registration_type,redirect_uris,grant_types,client_name,client_type,token_endpoint_auth_method)
  values (:'client_id','dynamic','https://example.com/cb','authorization_code','List fixture','public','none');
insert into auth.oauth_consents(id,user_id,client_id,scopes) values
  (gen_random_uuid(),:'regular_id',:'client_id','openid');
set local role authenticated;
select set_config('request.jwt.claims',json_build_object('sub',:'regular_id','role','authenticated')::text,true) as claims \gset
select id as solo from public.create_household(gen_random_uuid(),'Solo') \gset
select id as empty from public.create_list(:'solo','Empty',gen_random_uuid()) \gset
insert into public.items(household_id,name) values (:'solo','Keep');
reset role;
commit;

\ir prepare-review.sql
select count(*)=3 as unchanged from public.lists where household_id=any(:'scope_ids'::uuid[]) \gset
\if :unchanged
\else
  do $$begin raise exception 'review rehearsal committed changes'; end$$;
\endif
\set apply true
\ir prepare-review.sql
select array[:'keep_household',:'solo'] as scope_ids \gset
\set apply false
\ir inventory.sql
select :inventory_legacy_scopes=2 and :inventory_lists=3 and :inventory_grants=3
   and :inventory_defaults=2 and :inventory_multiple_lists=1 and :inventory_legacy_unlocks=1
   and :inventory_personal_unlocks=1 and :inventory_consents=1 and :inventory_broken_partitions=0
   as before_valid \gset
\if :before_valid
\else
  do $$begin raise exception 'unexpected inventory before rehearsal'; end$$;
\endif
\ir adopt.sql
\set expected_manifest :review_manifest
\set expected_grants :review_grants

-- Same three grants, but different capture behavior or a re-approved OAuth
-- connection. Neither change may pass the review from the first rehearsal.
update public.household_members set capture_paused=true where household_id=:'solo';
\ir adopt.sql
select :'review_manifest'<>:'expected_manifest' and :review_grants=:expected_grants as paused_detected \gset
update public.household_members set capture_paused=false where household_id=:'solo';
update auth.oauth_consents set granted_at=granted_at+interval '1 second' where client_id=:'client_id';
\ir adopt.sql
select :'review_manifest'<>:'expected_manifest' and :review_grants=:expected_grants as new_consent_detected \gset
update auth.oauth_consents set granted_at=granted_at-interval '1 second' where client_id=:'client_id';
select :'paused_detected'::boolean and :'new_consent_detected'::boolean as changes_detected \gset
\if :changes_detected
\else
  do $$begin raise exception 'stale default or OAuth review'; end$$;
\endif

-- Exchange two non-owner shoppers while preserving the number of people,
-- grants and voice defaults. Give each a first membership to exercise a
-- different user in otherwise identical tuples.
select gen_random_uuid() as first_guest,gen_random_uuid() as second_guest \gset
insert into auth.users(id,email) values
  (:'first_guest',:'first_guest'||'@fixture.invalid'),(:'second_guest',:'second_guest'||'@fixture.invalid');
insert into public.household_members(household_id,user_id) values (:'keep_household',:'first_guest');
\ir adopt.sql
\set guest_manifest :review_manifest
update public.household_members set role='admin' where user_id=:'first_guest';
\ir adopt.sql
select :'review_manifest'<>:'guest_manifest' and :review_grants=4 as role_detected \gset
delete from public.household_members where user_id=:'first_guest';
insert into public.household_members(household_id,user_id) values (:'keep_household',:'second_guest');
\ir adopt.sql
select :'review_manifest'<>:'guest_manifest' and :review_grants=4 and :'role_detected'::boolean as swap_detected \gset
\if :swap_detected
\else
  do $$begin raise exception 'stale member or role review'; end$$;
\endif
delete from public.household_members where user_id=:'second_guest';
delete from auth.users where id in (:'first_guest',:'second_guest');

-- A change to shopping content or the operator's input order does not
-- change the reviewed permissions. Preserve a new write during adoption.
insert into public.items(household_id,name) values (:'solo','Recent');
select array[:'solo',:'keep_household'] as scope_ids \gset
set timezone='Pacific/Auckland';
select bool_and(independent_list_id is null) as unadopted from public.households where id=any(:'scope_ids'::uuid[]) \gset
\if :unadopted
\else
  do $$begin raise exception 'adoption rehearsal committed changes'; end$$;
\endif
\set apply true
\ir adopt.sql
reset timezone;
-- Retry the original batch after a fresh review. The secondary moved out.
\set apply false
\ir adopt.sql
select :review_grants=2 and :'review_manifest'<>:'expected_manifest' as split_detected \gset
\if :split_detected
\else
  do $$begin raise exception 'retry missed the split'; end$$;
\endif
\set expected_grants :review_grants
\set expected_manifest :review_manifest
\set apply true
\ir adopt.sql
select array[:'keep_household',:'solo',:'empty'] as scope_ids \gset
\ir inventory.sql
select (select count(*) from public.items where household_id=:'keep_household')=3
   and (select count(*) from public.items where household_id=:'solo' and name='Keep')=1
   and (select count(*) from public.items where household_id=:'solo' and name='Recent')=1
   and :inventory_legacy_scopes=0 and :inventory_broken_partitions=0
   and :inventory_grants=3 and :inventory_lists=3 and :inventory_defaults=2
   and :inventory_list_connections=2 and :inventory_legacy_unlocks=1 and :inventory_personal_unlocks=1
   and (select count(*) from public.agent_list_grants where user_id=:'regular_id')=2
   and exists(select from public.household_members where user_id=:'review_id' and is_default and household_id=:'keep_household')
   and not exists(select from public.households where id=:'spare') as valid \gset
\if :valid
\else
  do $$begin raise exception 'list migration rehearsal failed'; end$$;
\endif
-- The same rows can grant a different permission to create new lists.
-- A stale approval must be caught even when all list IDs stay put.
\set apply false
\ir adopt.sql
\set prior_manifest :review_manifest
\set prior_count :review_grants
update public.agent_list_limits r set list_access='create'
  from auth.oauth_consents c where c.id=r.consent_id and c.client_id=:'client_id';
\ir adopt.sql
select :'review_manifest'<>:'prior_manifest' and :review_grants=:prior_count as mode_detected \gset
\if :mode_detected
\else
  do $$begin raise exception 'review missed a change of assistant permissions'; end$$;
\endif
-- Both pickers must see the same usable store-review fixture. Walk through
-- ordinary reviewer actions under the app role, rolling the entire probe back.
begin;
update public.app_switches set enabled=true where key='independent_lists';
set local role authenticated;
select set_config('request.jwt.claims',json_build_object(
  'sub',:'review_id','role','authenticated','session_id',gen_random_uuid())::text,true) as claims \gset
do $$
declare
  v_list jsonb := public.my_shopping_lists();
  v_scope uuid := (v_list->0->>'id')::uuid;
  v_added uuid;
begin
  if jsonb_array_length(v_list) is distinct from 1
     or not exists(select from public.my_households() h where h.id=v_scope and h.role='owner'
       and h.is_default and h.premium and h.open_count=3)
     or (v_list->0->>'premium')::boolean is not true
     or (v_list->0->>'capture_paused')::boolean is not false
     or (select count(*) from public.items where status='active')<>3
    then raise exception 'review_fixture_unavailable'; end if;
  insert into public.items(household_id,name) values (v_scope,'Test add') returning id into v_added;
  update public.items set status='bought' where id=v_added;
  if not exists(select from public.items where id=v_added and status='bought'
    and list_id=(v_list->0->>'list_id')::uuid)
    then raise exception 'review_tick_failed'; end if;
  perform public.create_personal_access_token('Test reconnect',v_scope);
end $$;
rollback;
delete from public.households where id in (:'keep_household',:'solo',:'empty');
delete from auth.users where id in (:'review_id',:'regular_id');
delete from auth.oauth_clients where id=:'client_id';
\echo 'Independent list migration rehearsals passed.'
