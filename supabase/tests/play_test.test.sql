-- Play review addresses set households.play_test, and it stays set.
begin;
select plan(9);

create function pg_temp.login(uid uuid) returns void language plpgsql as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config(
    'request.jwt.claims',
    json_build_object('sub', uid, 'role', 'authenticated')::text,
    true
  );
end $$;

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000b1', 'anna@gmail.com'),
  ('00000000-0000-0000-0000-0000000000b2', 'JohnSmith.12345@Gmail.COM'),
  ('00000000-0000-0000-0000-0000000000b3', 'lea@example.com'),
  ('00000000-0000-0000-0000-0000000000b4', 'ab.1234@gmail.com'),
  ('00000000-0000-0000-0000-0000000000b5', 'ab.123456@gmail.com');

do $$ begin perform pg_temp.login('00000000-0000-0000-0000-0000000000b1'); end $$;
do $$ begin perform public.create_household(p_request_id => gen_random_uuid(), p_name => 'Anna'); end $$;
select public.note_play_test();
select is(
  public.household_play_test((select id from public.households where name = 'Anna')),
  false,
  'a normal gmail address does not mark the household'
);

do $$ begin perform pg_temp.login('00000000-0000-0000-0000-0000000000b2'); end $$;
do $$ begin perform public.create_household(p_request_id => gen_random_uuid(), p_name => 'Review'); end $$;
select public.note_play_test();
select is(
  public.household_play_test((select id from public.households where name = 'Review')),
  true,
  'an uppercase Play review address marks the household'
);

create temp table review_invite as
  select * from public.create_invite((select id from public.households where name = 'Review'));
grant select on review_invite to authenticated;

do $$ begin perform pg_temp.login('00000000-0000-0000-0000-0000000000b3'); end $$;
do $$ begin perform public.create_household(p_request_id => gen_random_uuid(), p_name => 'Lea'); end $$;
do $$ begin
  perform public.accept_invite((select code from review_invite), p_mode => 'add');
end $$;
select is(
  public.household_play_test((select id from public.households where name = 'Review')),
  true,
  'another member reads the mark'
);
select public.note_play_test();
select is(
  (select play_test from public.households where name = 'Review'),
  true,
  'a member who does not match does not clear it'
);

do $$ begin perform pg_temp.login('00000000-0000-0000-0000-0000000000b4'); end $$;
do $$ begin perform public.create_household(p_request_id => gen_random_uuid(), p_name => 'Four'); end $$;
select public.note_play_test();
select is(
  public.household_play_test((select id from public.households where name = 'Four')),
  false,
  'four digits are not a Play review address'
);

do $$ begin perform pg_temp.login('00000000-0000-0000-0000-0000000000b5'); end $$;
do $$ begin perform public.create_household(p_request_id => gen_random_uuid(), p_name => 'Six'); end $$;
select public.note_play_test();
select is(
  public.household_play_test((select id from public.households where name = 'Six')),
  false,
  'six digits are not a Play review address'
);

-- Grants are column-wise (name, kind, currency). A member cannot write play_test.
do $$ begin perform pg_temp.login('00000000-0000-0000-0000-0000000000b2'); end $$;
select throws_ok(
  $$ update public.households set play_test = false where name = 'Review' $$,
  '42501',
  null,
  'a member cannot write play_test'
);
select is(
  (select play_test from public.households where name = 'Review'),
  true,
  'the flag stays set'
);
reset role;
-- reset role leaves the jwt set_config wrote, so the last member would still match.
select set_config('request.jwt.claims', '', true);

select is(
  public.household_play_test((select id from public.households where name = 'Review')),
  false,
  'signed out, the read is false'
);

select * from finish();
rollback;
