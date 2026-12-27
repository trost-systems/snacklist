begin;
select no_plan();
create function pg_temp.login(uid uuid) returns void language plpgsql as $$
begin
  perform set_config('role','authenticated',true);
  perform set_config('request.jwt.claims',json_build_object('sub',uid,'role','authenticated',
    'session_id',gen_random_uuid())::text,true);
end $$;

insert into auth.users(id,email) values
  ('00000000-0000-0000-0000-0000000000a1','alice@example.com'),
  ('00000000-0000-0000-0000-0000000000b1','bob@example.com'),
  ('00000000-0000-0000-0000-0000000000c1','guest@example.com');
create function pg_temp.alice() returns uuid language sql as $$select '00000000-0000-0000-0000-0000000000a1'::uuid$$;
create function pg_temp.bob() returns uuid language sql as $$select '00000000-0000-0000-0000-0000000000b1'::uuid$$;
create function pg_temp.guest() returns uuid language sql as $$select '00000000-0000-0000-0000-0000000000c1'::uuid$$;
select pg_temp.login(pg_temp.alice());
select is(public.my_shopping_lists(),'[]'::jsonb,'a new account can start with lists');
select set_config('request.path','/rpc/create_household',true);
select throws_ok($$ select app_api.require_app_api() $$,'42501','use_shopping_lists',
  'an old client cannot create an unconverted membership');
select set_config('request.path','/rpc/create_independent_list',true);
select lives_ok($$ select app_api.require_app_api() $$,'list creation is available to the app');
select set_config('request.path','',true);
-- Seed a pre-conversion account directly for the migration tests.
create temp table old as select id from public.create_household('Home');
select is(public.my_list_grants(),'[]'::jsonb,'unconverted groups give no assistant grants');
create temp table more as select id from public.create_list((select id from old),'Hardware',gen_random_uuid());
create temp table first_list as select public.first_list((select id from old)) as id;
insert into public.items(household_id,name,quantity) select id,'Milk','2' from old;
create temp table invite as select * from public.create_invite((select id from old));
reset role;
insert into public.item_order_memory(household_id,store_id,item_key,position,seed_position,source)
  select household_id,store_id,public.item_order_key(canonical_key,name),42,1,'learned'
  from public.items where household_id=(select id from old) and name='Milk';
insert into auth.oauth_clients(id,registration_type,redirect_uris,grant_types,client_name,client_type,token_endpoint_auth_method)
values ('00000000-0000-0000-0000-0000000000cc','dynamic','https://example.com/cb','authorization_code','List agent','public','none');
insert into auth.oauth_consents(id,user_id,client_id,scopes) values
 (gen_random_uuid(),pg_temp.alice(),'00000000-0000-0000-0000-0000000000cc','openid');
select throws_ok($$ select public.adopt_shopping_lists((select id from old)) $$,
  'P0001','split_needs_review','a live multi-list invite blocks splitting');
update public.invites set revoked_at=now() where id=(select id from invite);
select is(public.adopt_shopping_lists((select id from old)),2,'split keeps both lists');
select is(public.adopt_shopping_lists((select id from old)),0,'adoption is idempotent');
select is((select order_mode from public.households where id=(select id from old)),
  'learned','a converted list uses walking order before the app next opens');
select is((select sort_key from public.items where household_id=(select id from old) and name='Milk'),
  42::double precision,'the stored walking position is reflected in the converted row');
select is((select position from public.item_order_memory where household_id=(select id from old)),
  42::double precision,'the populated list keeps its learned order');
select is((select count(*) from public.item_order_memory where household_id=(select id from more)),
  0::bigint,'the empty second list inherits no learned shopping order');
select pg_temp.login(pg_temp.alice());
select is((select e->>'id' from jsonb_array_elements(public.my_shopping_lists()) e
  where e->>'list_id'=(select id::text from first_list)), (select id::text from old),
  'the adopted list keeps its original storage key');
select is(public.default_list((select id from old)),(select id from first_list),'default list id survives');
select is((select household_id from public.lists where id=(select id from more)),
  (select id from more),'an unused extra retains its id in a dedicated partition');
select is((select count(*) from public.items where household_id=(select id from more)),0::bigint,'empty list has no shopping history');
select is((select quantity from public.items where household_id=(select id from old)),'2','quantity survives');
select is(jsonb_array_length(public.my_shopping_lists()),2,'one row per list');
select throws_ok($$select public.create_list((select id from old),'Invisible sibling',gen_random_uuid())$$,
  '42501','independent_list','old client cannot silently share another list');
select throws_ok($$select public.adopt_shopping_lists((select id from old))$$,
  '42501','permission denied for function adopt_shopping_lists','no app-side migration');
-- An explicit offline target used to fall through to first_list if it moved.
-- Both list IDs remain authorized for this shopper, with different audiences.
select throws_ok($$ select public.put_item(gen_random_uuid(),(select id from old),
  (select id from more),'Queued for hardware') $$,
  '42501','list_destination_changed','old writes must not land on the newly shared first list');
select is((select count(*) from public.items where name='Queued for hardware'),0::bigint,
  'a stale write was not delivered to either list');
select is((select list_id from public.put_item(gen_random_uuid(),(select id from more),
  (select id from more),'Right audience')),(select id from more),'a current explicit destination works');
select is((select list_id from public.put_item(gen_random_uuid(),(select id from old),
  'Older build')),(select id from first_list),'a client predating lists can still use its single list');
reset role;
select throws_ok($$ insert into public.trip_sessions(id,household_id,list_id,started_at,ended_at,
    active_seconds,end_reason,source,currency,shopped_on)
  values(gen_random_uuid(),(select id from old),(select id from more),now(),now(),0,'user','manual','EUR',current_date) $$,
  '42501','list_destination_changed','a delayed trip cannot move to the remaining list either');
select pg_temp.login(pg_temp.alice());
create temp table gifts as select public.create_independent_list(
  '11111111-2222-4333-8444-555555555555','Gifts') as id;
select is(public.create_independent_list('11111111-2222-4333-8444-555555555555','Gifts'),
  (select id from gifts),'retry does not make another list');
create temp table cabin as select public.create_independent_list(gen_random_uuid(),'Cabin') as id;
insert into public.items(household_id,name,quantity) select id,'Surprise','7' from gifts;
update public.items set status='bought' where household_id=(select id from gifts);
insert into public.items(household_id,name) select id,'Milk' from cabin;
select is((select count(*) from public.agent_scopes('00000000-0000-0000-0000-0000000000cc')),2::bigint,'old agent keeps its two lists but gains no new one');
select throws_ok($$ select * from public.agent_list_limits $$,'42501',null,'consent boundaries are private');
select throws_ok($$ select * from public.agent_list_grants $$,'42501',null,'agent grants are private');
select public.set_capture_list((select id from gifts));
select is((select count(*) from public.agent_scopes('00000000-0000-0000-0000-0000000000cc')
  where list_id=(select id from gifts)),0::bigint,'pinning a private list does not extend an existing connection');
select public.grant_agent_list('00000000-0000-0000-0000-0000000000cc',(select id from cabin));
select is((select list_id from public.agent_scopes('00000000-0000-0000-0000-0000000000cc')),
 (select id from cabin),'explicit new consent covers only the named list');
select is((select list_name from public.my_agent_lists()),'Cabin','the owner sees only the currently approved list in Connected apps');
select is(public.export_my_data() #>> '{list_access,connected_apps,0,list}', 'Cabin',
  'an account export includes the exact list the user approved');
-- A consent version must explicitly choose a wider grant. A key, a stale
-- request or a regular app approval cannot silently acquire that permission.
select is((select list_access from public.my_agent_permissions()),'selected','old approval stays limited');
select throws_ok($$ select public.grant_agent_lists('00000000-0000-0000-0000-0000000000cc',
  array[(select id from cabin)],'all') $$,'42501','lists_unavailable','wider consent is held');
reset role;
update public.app_switches set enabled=true where key='mcp_lists_stores';
select pg_temp.login(pg_temp.alice());
select is(public.agent_creation_available('00000000-0000-0000-0000-0000000000cc'),false,
  'the compatibility management switch does not unlock list creation');
reset role;
update public.app_switches set enabled=false where key='mcp_lists_stores';
update public.app_switches set enabled=true where key='mcp_lists';
select pg_temp.login(pg_temp.alice());
select ok(public.agent_creation_available('00000000-0000-0000-0000-0000000000cc'),'eligible connection can ask to create');
select throws_ok($$select public.grant_agent_lists('00000000-0000-0000-0000-0000000000cc',
  array[(select id from cabin),gen_random_uuid()],'create')$$,'42501','not_member','one missing choice refuses the whole grant');
select public.grant_agent_lists('00000000-0000-0000-0000-0000000000cc',
  array[(select id from cabin),(select id from gifts)],'create');
select is((select count(*) from public.my_agent_lists()),2::bigint,'two choices are exact');
select is((select list_access from public.my_agent_permissions()),'create','creation permission shown in Connected apps');
select throws_ok($$select * from app_api.create_agent_list('00000000-0000-0000-0000-0000000000cc',
  'r','Trip','[]','{}')$$,'42501','creation_denied','native session cannot impersonate the assistant');
-- A write fails after the list, grant, store and first item exist, all
-- within the same transaction the checked worker uses.
select set_config('request.jwt.claims',json_build_object(
  'sub',pg_temp.alice(),'role','authenticated')::text,true);
select throws_ok($test$
  with made as materialized (
    select id from app_api.create_agent_list('00000000-0000-0000-0000-0000000000cc',
      'rollback','Unfinished','[]',array['Lidl'])
  )
  select * from made m cross join lateral app_api.add_list_items(
    m.id,m.id,'[{"name":"First"},{"name":""}]'::jsonb)
$test$,'22023','empty_item','a failed item aborts a populated creation');
select is((select count(*) from public.lists where name='Unfinished'),0::bigint,'no empty or partial list survives');
select is((select count(*) from public.my_agent_lists()),2::bigint,'no grant survives the failed creation');
select pg_temp.login(pg_temp.alice());
select public.grant_agent_lists('00000000-0000-0000-0000-0000000000cc',array[(select id from cabin)],'all');
select is((select count(*) from public.my_agent_lists()),4::bigint,'all is an explicit choice');
select public.grant_agent_list('00000000-0000-0000-0000-0000000000cc',(select id from cabin));
select is((select list_access from public.my_agent_permissions()),'selected','fresh single-list approval resets broader access');
select is((select count(*) from public.my_agent_lists()),1::bigint,'old grants are gone');
reset role;
update public.app_switches set enabled=false where key='mcp_lists';
select pg_temp.login(pg_temp.alice());
select is(jsonb_array_length(public.my_shopping_lists()),4,'the MCP switch never changes app memberships');
select is(jsonb_array_length(public.my_list_grants()),4,'consent in a different browser still sees exact choices');
select is((select list_name from public.my_agent_lists()),'Cabin','disabling MCP creation never widens the assistant connection');
reset role;
select pg_temp.login(pg_temp.alice());
select set_config('request.jwt.claims',json_build_object('sub',pg_temp.alice(),'role','authenticated',
 'client_id','00000000-0000-0000-0000-0000000000cc')::text,true);
select throws_ok($$ select app_api.require_app_api() $$,'42501','use_connected_app_endpoint','OAuth may not call app RPCs via PostgREST');
select is((select count(*) from public.items),0::bigint,'raw OAuth cannot subscribe to list data');
select is(public.my_list_grants(),'[]'::jsonb,'choosing a list requires the native session');
select throws_ok($$select public.grant_agent_list('00000000-0000-0000-0000-0000000000cc',(select id from gifts))$$,
  '42501','session_required','agent cannot widen its own grant');
select pg_temp.login(pg_temp.alice());
select lives_ok($$ select app_api.require_app_api() $$,'native app sessions continue to use RPCs');
select is((select count(*) from public.items where name='Milk'),2::bigint,'same name can coexist');
create temp table for_bob as select * from public.create_invite((select id from old));
create temp table for_guest as select * from public.create_invite((select id from cabin));
select throws_ok($$ select public.create_invite((select id from cabin),'group') $$,
  '22023','person_link_required','a legacy app cannot issue new group codes for a list');
select is(public.preview_invite_public((select code from for_guest))->>'independent','true',
  'a shared link previews one list');
select is(public.preview_invite_public((select code from for_bob))->>'household',
  (select name from public.lists where id=(select id from first_list)),
  'a migrated invite names the list rather than its old group');
select throws_ok($$select public.invite_shopping_contact((select id from cabin),pg_temp.bob())$$,
  '42501','not_available','no stranger lookup by guessed id');
select pg_temp.login(pg_temp.bob());
select is(public.accept_invite((select code from for_bob),p_mode=>'add')->>'status','joined','partner joins Groceries');
select is((select count(*) from public.lists),1::bigint,'partner cannot see Gifts or Cabin');
select is(public.my_shopping_lists()->0->>'capture_paused','true',
  'joining as first membership does not consent to voice capture');
select public.set_capture_list((select id from first_list));
insert into public.items(household_id,name,quantity) select id,'Butter','250 g' from old;
update public.items set status='bought' where household_id=(select id from old);
select is((select name from public.suggest_items((select id from old)) limit 1),'Butter','my own adds rank higher than equally recent shared items');
select is((select quantity from public.suggest_items((select id from old),'Milk')),'2','a partner sees the shared quantity');
select is((select count(*) from public.suggest_items((select id from old),'Surprise')),0::bigint,'no cross-list suggestions');
select pg_temp.login(pg_temp.alice());
select is((select name from public.suggest_items((select id from old)) limit 1),'Milk','different shoppers get a different order within one list');
select is((select quantity from public.suggest_items((select id from old),'Butter')),'250 g','shared habits remain available in either order');
select is((select count(*) from public.shopping_contacts((select id from cabin))),1::bigint,'only an existing partner is suggested');
create temp table offer as select public.invite_shopping_contact((select id from cabin),pg_temp.bob()) as id;
select is(public.invite_shopping_contact((select id from cabin),pg_temp.bob()),(select id from offer),'contact invite is idempotent');
select pg_temp.login(pg_temp.guest());
select throws_ok($$select public.answer_list_offer((select id from offer),true)$$,
  '42501','not_available','an offer is bound to the recipient');
select is(public.accept_invite((select code from for_guest),p_mode=>'add')->>'status','joined','guest joins Cabin only');
select is((select count(*) from public.lists),1::bigint,'guest sees exactly one list');
select is((select count(*) from public.items),1::bigint,'guest sees Cabin milk only');
select is((select count(*) from public.my_agent_lists()),0::bigint,'guest cannot see the owner''s agent permissions');
select throws_ok($$ select * from public.list_offers $$,'42501',null,'guest cannot enumerate offer recipients');
select is((select count(*) from public.list_access_changes),1::bigint,'only own access signals are visible');
select is(public.export_my_data() #> '{list_access,offers}', '[]'::jsonb,
  'a guest cannot export another person’s offers');
select is(public.export_my_data() #>> '{list_access,memberships,0,capture_paused}', 'true',
  'a shopper can export their own paused capture state');
select ok(public.export_my_data()::text not like '%Surprise%','a guest export cannot include the private purchase');
select is((select count(*) from public.invites),0::bigint,'guest cannot copy invite codes');
select throws_ok($$select public.rename_list((select id from cabin),'Hijacked')$$,
  '42501','not_admin','a guest cannot rename through a legacy list RPC');
select throws_ok($$select public.create_invite((select id from cabin))$$,
  '42501','not_admin','guest cannot invite others');
select throws_ok($$select public.suggest_index((select id from gifts))$$,
  '42501','not_a_member','the offline suggestion index refuses the guest');
select throws_ok($$select * from public.suggest_items((select id from gifts))$$,
  '42501','not_a_member','usuals refuse the guest');
select throws_ok($$ select public.set_capture_list((select id from gifts)) $$,
  '42501','not_member','cannot set a default outside membership');
select is((select count(*) from public.stores where household_id=(select id from gifts)),0::bigint,'guest has no private stores');
select pg_temp.login(pg_temp.bob());
select is((select count(*) from public.my_list_offers()),1::bigint,'recipient sees a pending offer');
select is(public.export_my_data() #>> '{list_access,offers,0,direction}','received',
  'account export includes only the addressed invitation metadata');
select ok((public.export_my_data() #> '{list_access,offers}')::text
  not like '%' || pg_temp.alice()::text || '%','no other account identifier is included in the exported offer');
select is((select count(*) from public.lists),1::bigint,'offer alone does not grant access');
select is(public.answer_list_offer((select id from offer),true),(select id from cabin),'accepted list opens in its own scope');
select is((select count(*) from public.lists),2::bigint,'Bob sees only his two lists');
select is((select id from public.my_households() where is_default),(select id from old),'a contact invite keeps my default');
select pg_temp.login(pg_temp.alice());
select public.set_member_role((select id from cabin),pg_temp.bob(),'admin');
create temp table still_valid as select * from public.create_invite((select id from cabin));
select pg_temp.login(pg_temp.bob());
create temp table by_admin as select * from public.create_invite((select id from cabin));
select pg_temp.login(pg_temp.alice());
select public.set_member_role((select id from cabin),pg_temp.bob(),'member');
select is(public.preview_invite_public((select code from by_admin))->>'status','invalid',
  'demoting a manager closes outstanding links from that manager');
select is(public.preview_invite_public((select code from still_valid))->>'status','ok',
  'demotion does not affect a different manager''s link');
select pg_temp.login(pg_temp.bob());
select throws_ok($$ select public.revoke_invite((select id from still_valid)) $$,
  '42501','not_admin','a member cannot revoke another manager''s link');
select throws_ok($$select public.answer_list_offer((select id from offer),true)$$,
  '42501','not_available','accepted offer cannot be replayed');
select public.set_capture_list((select id from cabin));
select pg_temp.login(pg_temp.alice());
select public.remove_member((select id from cabin),pg_temp.bob());
select pg_temp.login(pg_temp.bob());
select is((select count(*) from public.lists),1::bigint,'removal keeps Groceries');
select is(public.my_shopping_lists()->0->>'capture_paused','true','display fallback is never an implicit capture target');
select throws_ok($$insert into public.items(household_id,name) select id,'late' from cabin$$,
  '42501',null,'an offline write after revocation is refused');
select public.set_capture_list((select id from first_list));
select is(public.my_shopping_lists()->0->>'capture_paused','false','deliberate pick restores capture');
select pg_temp.login(pg_temp.alice());
select throws_ok($$ select public.leave_shopping_list((select id from cabin),true) $$,
  '40001','list_members_changed','stale delete confirmation cannot transfer ownership');
select is(public.leave_shopping_list((select id from cabin),false)->>'deleted','false','owner leaving keeps shared list');
select is(public.preview_invite_public((select code from still_valid))->>'status','invalid',
  'the former owner has no live invitations');
select is((select count(*) from public.agent_scopes('00000000-0000-0000-0000-0000000000cc')),0::bigint,'leaving removes agent permission');
select is((select count(*) from public.my_agent_lists() where list_name is null),1::bigint,
  'Connected apps can explain a grant which has lost its last list');
select pg_temp.login(pg_temp.guest());
select is((select role from public.household_members_of((select id from cabin)) where user_id=auth.uid()),'owner','last member takes ownership');
select throws_ok($$ select public.leave_shopping_list((select id from cabin),false) $$,
  '40001','list_members_changed','stale leave confirmation cannot delete a list');
reset role;
insert into public.join_requests(household_id,user_id,decision,decided_at)
  select id,pg_temp.alice(),'declined',now() from cabin;
select pg_temp.login(pg_temp.guest());
select public.rename_list((select id from cabin),'Secret plans');
select pg_temp.login(pg_temp.bob());
select is((select household_name from public.my_household_removals() where household_id=(select id from cabin)),
  'Cabin','the removal notice does not reveal the new list title');
select pg_temp.login(pg_temp.alice());
select ok(public.export_my_data()::text not like '%Secret plans%',
  'a creator who left cannot use an account export to discover a later title');
select is((select household_name from public.my_join_requests() where household_id=(select id from cabin)),
  'Cabin','a past join request never follows private renames');
select pg_temp.login(pg_temp.guest());
select is(public.leave_shopping_list((select id from cabin),true)->>'deleted','true','last leave deletes only that list');
select is(public.my_list_grants(),'[]'::jsonb,'losing the final list never restores broad consent');
select is(public.my_shopping_lists(),'[]'::jsonb,'the returning shopper can start a private list');
select pg_temp.login(pg_temp.alice());
create temp table legacy_link as select * from public.create_invite((select id from more));
select pg_temp.login(pg_temp.bob());
select is(public.accept_invite((select code from legacy_link),false)->>'status','joined',
  'a legacy link adds a grant rather than replacing a list');
select is((select count(*) from public.lists),2::bigint,'legacy join retains the old list');
select is(public.my_shopping_lists()->0->>'capture_paused','false','legacy join retains explicit capture');
select is((select id from public.my_households() where is_default),(select id from old),'legacy join does not move capture');
reset role;
set constraints all immediate;
select is((select count(*) from public.lists where id=(select id from gifts)),1::bigint,'private list survives');
select pg_temp.login(pg_temp.alice());
create temp table late_group as select id from public.create_household(gen_random_uuid(),'Old app');
select is((select count(*) from public.agent_scopes('00000000-0000-0000-0000-0000000000cc')),0::bigint,
  'an old app creating a new group cannot reopen a list-scoped consent after the last grant disappears');
reset role;
-- Returning to a single list does not prove that the entire history belongs to it.
insert into public.items(household_id,name) select id,'Older entry' from late_group;
update public.item_events set list_id=gen_random_uuid() where household_id=(select id from late_group);
select throws_ok($$select public.adopt_shopping_lists((select id from late_group))$$,
  'P0001','history_needs_review','a deleted sibling cannot donate unassigned history to a new audience');
update public.item_events set list_id=public.first_list(household_id) where household_id=(select id from late_group);
select public.adopt_shopping_lists((select id from late_group));
select pg_temp.login(pg_temp.alice());
select is((select count(*) from public.agent_scopes('00000000-0000-0000-0000-0000000000cc')),0::bigint,
  'a later conversion cannot extend that consent either');
reset role;
create temporary table archived_fixture as
  with inserted as (
    insert into public.households(name,created_by,archived_at,archived_by)
      values('Archived',pg_temp.alice(),now(),pg_temp.alice()) returning id
  ) select id from inserted;
grant select on archived_fixture to authenticated;
select pg_temp.login(pg_temp.alice());
select is(public.unarchive_household((select id from archived_fixture),false)->>'previous','none',
  'a legacy restore cannot replace a private list');
select is((select count(*) from public.items where household_id=(select id from gifts)),1::bigint,
  'the original items survive a legacy archive restore');
select is((select id from public.my_households() where is_default),(select id from gifts),
  'the archive restore cannot move the pinned capture target');
reset role;
insert into auth.users(id,email) values ('00000000-0000-0000-0000-0000000000d1','mixed@example.com');
create function pg_temp.mixed() returns uuid language sql as $$select '00000000-0000-0000-0000-0000000000d1'::uuid$$;
-- A mixed-version guest can lose their legacy default before their other
-- memberships have been converted. Being next in line never opts them in.
select pg_temp.login(pg_temp.mixed());
create temp table old_default as select id from public.create_household(gen_random_uuid(),'Old default');
reset role;
insert into auth.oauth_consents(id,user_id,client_id,scopes) values
 (gen_random_uuid(),pg_temp.mixed(),'00000000-0000-0000-0000-0000000000cc','openid');
select pg_temp.login(pg_temp.alice());
create temp table another_link as select * from public.create_invite((select id from more));
select pg_temp.login(pg_temp.mixed());
select is(public.accept_invite((select code from another_link),p_mode=>'add')->>'status','joined',
  'an older client can add a shared list');
select is(public.my_shopping_lists(),null::jsonb,'a partial membership read fails closed');
select is((select id from public.agent_scopes('00000000-0000-0000-0000-0000000000cc')),
  (select id from old_default),'an existing connection keeps its legacy grant when the shopper accepts a new list');
create temp table extra_old as select id from public.create_household(gen_random_uuid(),'Other private group');
select is((select id from public.agent_scopes('00000000-0000-0000-0000-0000000000cc')),
  (select id from old_default),'a new legacy group during the rollout cannot widen that grant');
select public.leave_household((select id from extra_old),false);
insert into public.items(household_id,name) select id,'Private old item' from old_default;
select set_config('request.jwt.claims',json_build_object('sub',pg_temp.mixed(),'role','authenticated',
 'client_id','00000000-0000-0000-0000-0000000000cc')::text,true);
select is((select count(*) from public.items),0::bigint,
  'a connected app cannot subscribe directly to legacy data on a mixed account');
select pg_temp.login(pg_temp.mixed());
select is((select count(*) from public.items where household_id=(select id from old_default)),1::bigint,
  'the mixed account still receives its private rows in the native app');
select is((select e->>'sharing_name' from jsonb_array_elements(public.my_households(true)) e
  where e->>'id'=(select id::text from more)),(select name from public.lists where id=(select id from more)),
  'the rollback picker can name the list in its sharing warning');
select public.leave_household((select id from old_default),false);
select is((select count(*) from public.agent_scopes('00000000-0000-0000-0000-0000000000cc')),0::bigint,
  'leaving the original group ends the legacy approval without redirecting it to the invitation');
select is(public.my_shopping_lists()->0->>'capture_paused','true',
  'losing a legacy default does not direct purchases into the new shared list');
select is(public.my_households(true)->0->>'capture_paused','true',
  'a device without the pilot flag also stops suggesting names for Siri');
reset role;
insert into public.push_tokens(user_id,token,platform) values(pg_temp.mixed(),'test-list-reminder','ios');
insert into public.shopping_reminders(user_id,shopping_weekday,offset_days,local_time,time_zone,locale)
  values(pg_temp.mixed(),1,0,'12:00','UTC','en');
select is((select count(*) from public.shopping_day_due('2031-02-03 12:05+00')
  where user_id=pg_temp.mixed()),0::bigint,'reminders do not silently switch to a guest list');
select pg_temp.login(pg_temp.mixed());
select public.set_capture_list((select id from more));
select is(public.my_shopping_lists()->0->>'capture_paused','false','a deliberate voice choice unpauses the list');
reset role;
select is((select list_id from public.shopping_day_due('2031-02-03 12:05+00')
  where user_id=pg_temp.mixed()),(select id from more),'a personal choice resumes reminders on only that list');
select * from finish();
rollback;
