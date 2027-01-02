-- One operator switch for the app and every writer. Leave off until Legal GO.
alter table public.app_switches add column sharing_cutoff timestamptz;
insert into public.app_switches(key, enabled) values ('paid_live_sharing', false);

create function public.paid_live_sharing() returns boolean
language sql stable security definer set search_path = '' as $$
  -- A missing cutoff leaves sharing free even if enabled by mistake.
  -- This is the caller's requirement, independent of their entitlement.
  select exists (
    select 1 from public.app_switches s
    join auth.users u on u.id = auth.uid()
    where s.key = 'paid_live_sharing' and s.enabled
      and u.created_at >= s.sharing_cutoff
  )
$$;
revoke all on function public.paid_live_sharing() from public;
grant execute on function public.paid_live_sharing() to anon, authenticated;

-- Check actual writes. Replays of unexpired offers, accepting an invitation,
-- revoking it and ordinary membership/item edits do not create a share.
create function public.require_sharing_premium() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if not public.paid_live_sharing() then return new; end if;
  if tg_table_name = 'households' then
    -- Independent lists always start private.
    if new.independent_list_id is not null then return new; end if;
  elsif tg_table_name = 'lists' then
    -- Only a legacy sibling inherits an audience. The initial list is
    -- seeded before the owner joins.
    if not exists (select from public.household_members m
                   where m.household_id = new.household_id) then return new; end if;
  end if;
  if public.user_has_premium(auth.uid()) then return new; end if;
  raise exception 'sharing_premium_required' using errcode='42501';
end $$;
revoke all on function public.require_sharing_premium() from public, anon, authenticated;
create trigger sharing_household before insert on public.households
  for each row execute function public.require_sharing_premium();
create trigger sharing_list before insert on public.lists
  for each row execute function public.require_sharing_premium();
create trigger sharing_invite before insert on public.invites
  for each row execute function public.require_sharing_premium();
create trigger sharing_offer after insert or update of expires_at on public.list_offers
  for each row execute function public.require_sharing_premium();
