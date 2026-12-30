-- Older clients can still call the retired switch's RPC.
begin;
select plan(3);

insert into auth.users (id, email) values ('00000000-0000-0000-0000-000000420a01', 'alma@example.com');

select ok(not exists (select from public.app_switches where key = 'mcp_lists_stores'),
  'the retired switch is absent');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000420a01","role":"authenticated"}', true);
select is(public.mcp_lists_stores(), false, 'a member reads it as off');

reset role;
set local role anon;
select throws_ok($$ select public.mcp_lists_stores() $$, '42501', null, 'anonymous callers cannot read it');

select * from finish();
rollback;
