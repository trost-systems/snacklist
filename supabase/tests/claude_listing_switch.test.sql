-- PR857-S1: claude_listing() is the only client read of app_switches.claude_listing.
-- Seeded off. Members can read the boolean; they cannot read the table. Anonymous cannot.
begin;
select plan(6);

select is((select enabled from public.app_switches where key = 'claude_listing'), false,
  'claude_listing is seeded off');

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-000000857a01', 'ada857@example.com');

set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub":"00000000-0000-0000-0000-000000857a01","role":"authenticated"}', true);
select is(public.claude_listing(), false, 'a member reads it as off');
select throws_ok($$ select * from public.app_switches $$, '42501', null,
  'the switch table stays closed');

reset role;
update public.app_switches set enabled = true where key = 'claude_listing';
set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub":"00000000-0000-0000-0000-000000857a01","role":"authenticated"}', true);
select is(public.claude_listing(), true, 'a member reads it as on');

reset role;
set local role anon;
select throws_ok($$ select public.claude_listing() $$, '42501', null,
  'anonymous callers cannot read it');

reset role;
select is(public.claude_listing(), true, 'the service side reads the same switch');

select * from finish();
rollback;
