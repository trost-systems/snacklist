begin;
select no_plan();
create function pg_temp.login(uid uuid) returns void language plpgsql as $$
begin
  perform set_config('role','authenticated',true);
  perform set_config('request.jwt.claims',json_build_object('sub',uid,'role','authenticated',
    'session_id',gen_random_uuid())::text,true);
end $$;
create function pg_temp.alice() returns uuid language sql as $$select '00000000-0000-0000-0000-0000000000a1'::uuid$$;
create function pg_temp.bob() returns uuid language sql as $$select '00000000-0000-0000-0000-0000000000b1'::uuid$$;
create function pg_temp.early() returns uuid language sql as $$select '00000000-0000-0000-0000-0000000000c1'::uuid$$;
insert into auth.users(id,email,created_at) values
  (pg_temp.early(),'early@example.com',now() - interval '1 day'),
  (pg_temp.alice(),'alice@example.com',now() + interval '1 second'),
  (pg_temp.bob(),'bob@example.com',now());
select pg_temp.login(pg_temp.alice());
select is(public.paid_live_sharing(),false,'off at install');
create temp table home as select public.create_independent_list(gen_random_uuid(),'Home') as id;
create temp table ticket as select * from public.create_invite((select id from home));
reset role;
update public.app_switches set enabled=true where key='paid_live_sharing';
select pg_temp.login(pg_temp.alice());
select is(public.paid_live_sharing(),false,'missing cutoff keeps sharing free');
select lives_ok($$ select public.create_invite((select id from home)) $$,'missing cutoff allows invitations');
reset role;
update public.app_switches set sharing_cutoff=now() where key='paid_live_sharing';
select pg_temp.login(pg_temp.early());
select is(public.paid_live_sharing(),false,'older account never shared');
create temp table first_home as select id from public.create_household(gen_random_uuid());
select lives_ok($$ select public.create_invite((select id from first_home)) $$,'older free account can invite');
select pg_temp.login(pg_temp.bob());
select is(public.paid_live_sharing(),true,'account at cutoff needs Premium');
select throws_ok($$ select public.create_household('Legacy') $$,'42501','sharing_premium_required','legacy creation');
select is(public.accept_invite((select code from ticket),p_mode=>'add')->>'status','joined','outstanding invite still works');
select pg_temp.login(pg_temp.alice());
select is(public.paid_live_sharing(),true,'account after cutoff needs Premium');
create temp table trip as select public.create_independent_list(gen_random_uuid(),'Trip') as id;
select throws_ok($$ select public.create_household(gen_random_uuid()) $$,'42501','sharing_premium_required','request-id creation');
select throws_ok($$ select public.create_invite((select id from trip)) $$,'42501','sharing_premium_required','private to shared');
select throws_ok($$ select public.create_invite((select id from home),'person') $$,'42501','sharing_premium_required','additional invite');
select throws_ok($$ select public.invite_shopping_contact((select id from trip),pg_temp.bob()) $$,'42501','sharing_premium_required','contact');
reset role;
insert into public.user_entitlements(user_id,source,premium_source) values (pg_temp.alice(),'promotional','promotional');
select pg_temp.login(pg_temp.alice());
select lives_ok($$ create temp table legacy as select id from public.create_household(gen_random_uuid()) $$,
  'paid legacy creation');
select lives_ok($$ select public.create_invite((select id from home)) $$,'paid invite');
create temp table offer as select public.invite_shopping_contact((select id from trip),pg_temp.bob()) as id;
select public.set_member_role((select id from home),pg_temp.bob(),'admin');
select pg_temp.login(pg_temp.bob());
select throws_ok($$ select public.create_invite((select id from home)) $$,'42501','sharing_premium_required','free admin cannot issue invites');
reset role;
delete from public.user_entitlements where user_id=pg_temp.alice();
select pg_temp.login(pg_temp.alice());
select throws_ok($$ select public.create_invite((select id from home)) $$,'42501','sharing_premium_required','lapsed');
select is(public.invite_shopping_contact((select id from trip),pg_temp.bob()),(select id from offer),'replay is not a new offer');
select pg_temp.login(pg_temp.bob());
select is(public.answer_list_offer((select id from offer),true),(select id from trip),'free acceptance after lapse');
select lives_ok($$ insert into public.items(household_id,name) select id,'Milk' from home $$,'free member adds after lapse');
update public.items set quantity='2' where household_id=(select id from home);
select is((select quantity from public.items where household_id=(select id from home)),'2','free member edits after lapse');
reset role;
update public.app_switches set enabled=false where key='paid_live_sharing';
insert into public.household_members(household_id,user_id,role)
  select id,pg_temp.bob(),'member' from legacy;
select pg_temp.login(pg_temp.bob());
select lives_ok($$ select public.create_list((select id from legacy),'Before',gen_random_uuid()) $$,
  'regular member can create a sibling with the switch off');
reset role;
update public.app_switches set enabled=true where key='paid_live_sharing';
select pg_temp.login(pg_temp.bob());
select throws_ok($$ select public.create_list((select id from legacy),'Blocked',gen_random_uuid()) $$,
  '42501','sharing_premium_required','free member cannot create a sibling');
reset role;
insert into public.user_entitlements(user_id,source,premium_source) values (pg_temp.bob(),'promotional','promotional');
select pg_temp.login(pg_temp.bob());
select lives_ok($$ select public.create_invite((select id from home)) $$,'paid admin can invite with a lapsed owner');
select lives_ok($$ select public.create_list((select id from legacy),'After',gen_random_uuid()) $$,
  'paid regular member can still create a sibling with a free owner');
select * from finish();
rollback;
