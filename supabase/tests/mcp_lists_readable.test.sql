-- The app reads app_switches.mcp_lists through public.mcp_lists(), the same
-- switch the mcp function reads for the list-only catalog. mcp_lists_stores
-- stays a separate compatibility switch.
begin;
select plan(6);

insert into auth.users (id, email) values ('00000000-0000-0000-0000-000000421a01', 'mira@example.com');

select is((select enabled from public.app_switches where key = 'mcp_lists'), false,
  'the switch is seeded off');
select is((select enabled from public.app_switches where key = 'mcp_lists_stores'), false,
  'the compatibility management switch stays off');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000421a01","role":"authenticated"}', true);
select is(public.mcp_lists(), false, 'a member reads it as off');

reset role;
update public.app_switches set enabled = true where key = 'mcp_lists';
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000421a01","role":"authenticated"}', true);
select is(public.mcp_lists(), true, 'a member reads it as on');
select is(public.mcp_lists_stores(), false, 'turning mcp_lists on leaves mcp_lists_stores off');

reset role;
set local role anon;
select throws_ok($$ select public.mcp_lists() $$, '42501', null, 'anonymous callers cannot read it');

select * from finish();
rollback;
