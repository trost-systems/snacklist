-- Play review addresses and Firebase Test Lab. A household becomes play_test once a member
-- signs in with an address shaped like Play's review accounts (letters, a dot, five digits,
-- @gmail.com) and the app calls note_play_test. The flag is sticky: a real address can match,
-- so it is never cleared and nothing is deleted. The app also sets the same person property
-- for a Test Lab device. The address is never an argument and never leaves the database.

alter table public.households
  add column play_test boolean not null default false;

comment on column public.households.play_test is
  'Sticky. True once a member signed in with a Play review address (letters, a dot, five digits, @gmail.com). Never cleared, never shown in the app. A real address can match; review the flag, do not delete events.';

-- A client who can update a household still cannot turn this back off.
create function public.play_test_keep() returns trigger
language plpgsql set search_path = '' as $$
begin
  if old.play_test then
    new.play_test := true;
  end if;
  return new;
end $$;

create trigger households_play_test_keep
  before update on public.households
  for each row execute function public.play_test_keep();

revoke execute on function public.play_test_keep() from public, anon, authenticated;

-- Reads the caller's own address and marks their households. No argument, so the address
-- cannot be sent. Does nothing for any other address, and never sets the flag back to false.
create function public.note_play_test() returns void
language plpgsql security definer set search_path = '' as $$
declare
  mail text;
begin
  if (select auth.uid()) is null then
    return;
  end if;
  select lower(trim(email)) into mail
  from auth.users
  where id = (select auth.uid());
  if mail is null or mail !~ '^[a-z]+\.[0-9]{5}@gmail\.com$' then
    return;
  end if;
  update public.households h
  set play_test = true
  from public.household_members m
  where m.household_id = h.id
    and m.user_id = (select auth.uid())
    and h.play_test = false;
end $$;

revoke execute on function public.note_play_test() from public, anon;
grant execute on function public.note_play_test() to authenticated;

-- True when the caller is a member of a household that was marked. False otherwise,
-- including for a household they are not in.
create function public.household_play_test(household_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(
    (
      select h.play_test
      from public.households h
      where h.id = household_id
        and public.is_household_member(h.id)
    ),
    false
  );
$$;

revoke execute on function public.household_play_test(uuid) from public, anon;
grant execute on function public.household_play_test(uuid) to authenticated;
