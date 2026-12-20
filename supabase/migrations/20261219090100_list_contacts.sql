-- A previous shopping partner can be invited without an email address, slug or
-- searchable directory. The recipient sees the offer, never the contents, until
-- accepting. No reusable code is issued. An invitation is not a membership.
create table public.list_offers (
  id uuid primary key default gen_random_uuid(),
  list_id uuid not null references public.lists(id) on delete cascade,
  sender uuid not null references auth.users(id) on delete cascade,
  recipient uuid not null references auth.users(id) on delete cascade,
  expires_at timestamptz not null default (now()+interval '7 days'),
  unique(list_id,recipient),
  check (sender<>recipient)
);
create index list_offers_recipient on public.list_offers(recipient,expires_at);
create index list_offers_sender on public.list_offers(sender);
alter table public.list_offers enable row level security;
revoke all on public.list_offers from public, anon, authenticated;

create function public.shopping_partners(p_user uuid, p_other uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists(
    select from public.household_members a join public.household_members b
      on b.household_id=a.household_id and b.list_id=a.list_id
    where a.user_id=p_user and b.user_id=p_other and a.user_id<>b.user_id
  )
$$;
revoke execute on function public.shopping_partners(uuid,uuid) from public, anon, authenticated;

-- Managers see only people they already share a list with. Return no email,
-- account name derived from an email, or private details of other lists.
create function public.shopping_contacts(p_list uuid)
returns table(user_id uuid, display_name text, offer_id uuid)
language sql stable security definer set search_path = '' as $$
  select distinct b.user_id,
    case when p.display_name_chosen_at is not null then p.display_name end,
    o.id
  from public.household_members a
  join public.household_members b on b.household_id=a.household_id and b.list_id=a.list_id
  join public.profiles p on p.id=b.user_id
  left join public.list_offers o on o.recipient=b.user_id and o.list_id=p_list and o.expires_at>now()
  where a.user_id=auth.uid() and auth.jwt()->>'client_id' is null
    and public.app_switch('independent_lists')
    and exists(select from public.household_members m where m.list_id=p_list
      and m.user_id=auth.uid() and m.role in ('owner','admin'))
    and not exists(select from public.household_members m where m.list_id=p_list and m.user_id=b.user_id)
  order by 2,1
$$;
revoke execute on function public.shopping_contacts(uuid) from public, anon;
grant execute on function public.shopping_contacts(uuid) to authenticated;

create function public.invite_shopping_contact(p_list uuid,p_recipient uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_id uuid;
begin
  if auth.uid() is null or auth.jwt()->>'client_id' is not null or
     not public.app_switch('independent_lists') or not exists(
      select from public.shopping_contacts(p_list) c where c.user_id=p_recipient
    ) or not exists(
      select from public.household_members m where m.list_id=p_list
        and m.user_id=auth.uid() and m.role in ('owner','admin') for share
    ) then raise exception 'not_available' using errcode='42501'; end if;
  insert into public.list_offers(list_id,sender,recipient)
    values(p_list,auth.uid(),p_recipient)
    on conflict(list_id,recipient) do update set sender=excluded.sender,
      id=excluded.id,expires_at=excluded.expires_at
      where public.list_offers.expires_at<=now()
    returning id into v_id;
  if v_id is null then
    select id into v_id from public.list_offers where list_id=p_list and recipient=p_recipient;
  else
    perform public.notify_list_access(p_recipient);
  end if;
  return v_id;
end $$;
revoke execute on function public.invite_shopping_contact(uuid,uuid) from public, anon;
grant execute on function public.invite_shopping_contact(uuid,uuid) to authenticated;

create function public.my_list_offers() returns table(
  id uuid, list_name text, inviter text, expires_at timestamptz
)
language sql stable security definer set search_path = '' as $$
  select o.id,l.name,case when p.display_name_chosen_at is not null then p.display_name end,o.expires_at
  from public.list_offers o join public.lists l on l.id=o.list_id
  join public.profiles p on p.id=o.sender
  join public.household_members m on m.list_id=l.id and m.user_id=o.sender
  where o.recipient=auth.uid() and auth.jwt()->>'client_id' is null
    and m.role in ('owner','admin') and o.expires_at>now()
    and public.shopping_partners(o.sender,o.recipient)
    and not public.is_household_member(l.household_id)
  order by o.expires_at,o.id
$$;
revoke execute on function public.my_list_offers() from public, anon;
grant execute on function public.my_list_offers() to authenticated;

-- A deliberate invite from a manager is the approval. Only the addressed
-- account can accept, even with a copied offer UUID. A manager can withdraw.
create function public.answer_list_offer(p_offer uuid,p_accept boolean) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_offer public.list_offers;
  v_scope uuid;
  v_user uuid := auth.uid();
begin
  if v_user is null or auth.jwt()->>'client_id' is not null or p_accept is null then
    raise exception 'not_available' using errcode='42501';
  end if;
  perform public.lock_memberships(v_user);
  -- An unrelated account must not even acquire a lock by guessing the offer ID.
  select o.* into v_offer from public.list_offers o
    join public.households h on h.independent_list_id=o.list_id
    where o.id=p_offer and (o.recipient=v_user or (not p_accept and public.is_household_admin(h.id)))
    for update of o;
  if not found then raise exception 'not_available' using errcode='42501'; end if;
  select h.id into v_scope from public.households h where h.independent_list_id=v_offer.list_id;
  if p_accept then
    -- Lock the list against last-member deletion while accepting.
    perform from public.households h where h.id=v_scope and h.archived_at is null for share;
    if not found or v_offer.expires_at<=now() or not public.shopping_partners(v_offer.sender,v_user)
      or not exists(select from public.household_members m where m.household_id=v_scope
        and m.user_id=v_offer.sender and m.role in ('owner','admin') for share)
    then raise exception 'not_available' using errcode='42501'; end if;
    -- This fresh, addressed invitation supersedes any older removal notice
    -- and pending link request for the same recipient.
    delete from public.household_removals r where r.household_id=v_scope and r.user_id=v_user;
    delete from public.join_requests r where r.household_id=v_scope and r.user_id=v_user and r.decision is null;
    insert into public.household_members(household_id,user_id,role)
      values(v_scope,v_user,'member') on conflict(household_id,user_id) do nothing;
  end if;
  delete from public.list_offers where id=p_offer;
  return case when p_accept then v_scope end;
end $$;
revoke execute on function public.answer_list_offer(uuid,boolean) from public, anon;
grant execute on function public.answer_list_offer(uuid,boolean) to authenticated;

-- Update open pickers on withdrawal as well as a new offer. Expired offers
-- are invisible at read time and are deleted by the existing daily cleanup.
create function public.list_offer_ended() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform public.notify_list_access(old.recipient);
  return null;
end $$;
revoke execute on function public.list_offer_ended() from public, anon, authenticated;
create trigger list_offer_ended after delete on public.list_offers
  for each row execute function public.list_offer_ended();

create or replace function public.purge_join_requests() returns integer
language plpgsql security definer set search_path = '' as $$
declare
  v_count integer;
begin
  delete from public.list_offers where expires_at<=now();
  delete from public.join_requests r where r.decided_at < now() - interval '7 days';
  get diagnostics v_count = row_count;
  return v_count;
end $$;

-- Never revive an old offer by rejoining a list. A person already admitted via
-- a link has no outstanding offer left. A manager leaving loses pending offers.
create function public.end_list_offers() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op='INSERT' then
    delete from public.list_offers o where o.list_id=new.list_id and o.recipient=new.user_id;
  elsif tg_op='DELETE' or (old.role<>'member' and new.role='member') then
    -- Open bearer invitations end with the sender's authority too.
    update public.invites set revoked_at=now() where household_id=old.household_id
      and created_by=old.user_id and revoked_at is null and expires_at>now() and use_count<max_uses;
    delete from public.list_offers o where o.list_id=old.list_id
      and (o.sender=old.user_id or o.recipient=old.user_id);
    delete from public.list_offers o where (o.sender=old.user_id or o.recipient=old.user_id)
      and not public.shopping_partners(o.sender,o.recipient);
  end if;
  return null;
end $$;
revoke execute on function public.end_list_offers() from public, anon, authenticated;
create trigger end_list_offers_on_leave after delete or update of role on public.household_members
  for each row when (old.list_id is not null) execute function public.end_list_offers();
create trigger end_list_offers_on_join after insert on public.household_members
  for each row when (new.list_id is not null) execute function public.end_list_offers();

-- A link identifies only its list. Keep the legacy payload for unconverted groups.
CREATE OR REPLACE FUNCTION public.preview_invite(p_code text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_check record;
  v_user uuid := auth.uid();
  v_current uuid;
begin
  select * into v_check from public.check_invite(p_code);
  if v_check.status not in ('ok', 'member') then
    return jsonb_build_object('status', v_check.status, 'name', null);
  end if;
  v_current := public.default_household_of(v_user);
  return jsonb_build_object(
    'status', v_check.status,
    'name', (select coalesce(l.name,h.name) from public.households h
      left join public.lists l on l.id=h.independent_list_id where h.id = v_check.household_id),
    'unlocked', public.household_has_premium(v_check.household_id)
  ) || case when exists(select from public.households h
      where h.id=v_check.household_id and h.independent_list_id is not null)
    then '{"independent":true}'::jsonb else '{}'::jsonb end
    || case when v_check.status = 'ok' then jsonb_build_object(
    'leaves_unlocked', v_current is not null
      and not exists (
        select from public.household_members m where m.household_id = v_current and m.user_id <> v_user
      )
      and public.household_has_premium(v_current),
    'recent_purchase', exists (
      select from public.purchases p
      where p.user_id = v_user and p.revoked_at is null
        and p.purchased_at > now() - interval '30 days'
    )
  ) else '{}'::jsonb end;
end $function$;

CREATE OR REPLACE FUNCTION public.preview_invite_public(p_code text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_code text := upper(regexp_replace(left(coalesce(p_code, ''), 64), '[^A-Za-z0-9]', '', 'g'));
  v_client text := coalesce(
    nullif(current_setting('request.headers', true), '')::jsonb ->> 'x-real-ip', '');
  v_invite public.invites;
  v_household public.households;
  v_status text;
begin
  delete from public.invite_preview_rate r where r.window_start < date_trunc('hour', now());
  if public.invite_preview_hit('client:' || v_client, 30) then
    v_status := 'rate_limited';
  elsif public.invite_preview_hit('code:' || v_code, 60) then
    v_status := 'rate_limited';
  else
    select * into v_invite from public.invites i where i.code = v_code;
    select * into v_household from public.households h where h.id = v_invite.household_id;
    if v_household.id is null or v_household.archived_at is not null
       or v_invite.revoked_at is not null or v_invite.expires_at <= now() then
      v_status := 'invalid';
    elsif v_invite.use_count >= v_invite.max_uses then
      v_status := case v_invite.kind when 'group' then 'full' else 'invalid' end;
    else
      v_status := 'ok';
    end if;
  end if;

  if v_status <> 'ok' then
    return jsonb_build_object(
      'status', v_status, 'household', null, 'inviter', null, 'members', null,
      'open_items', null, 'premium', null, 'invite_kind', null
    );
  end if;
  update public.invites i set preview_count = i.preview_count + 1 where i.id = v_invite.id;
  return jsonb_build_object(
    'status', 'ok',
    'household', coalesce((select name from public.lists where id=v_household.independent_list_id),v_household.name),
    -- A profile's name starts as the email's local part (handle_new_user): that one is not shown.
    'inviter', (
      select nullif(split_part(btrim(p.display_name), ' ', 1), '')
      from public.profiles p join auth.users u on u.id = p.id
      where p.id = v_invite.created_by
        and p.display_name is distinct from left(split_part(u.email, '@', 1), 80)
    ),
    'members', (
      select count(*)::int from public.household_members m where m.household_id = v_household.id
    ),
    'open_items', (
      select count(*)::int from public.items i
      where i.household_id = v_household.id and i.status = 'active'
    ),
    'premium', public.household_has_premium(v_household.id),
    'invite_kind', v_invite.kind
  ) || case when v_household.independent_list_id is not null
    then '{"independent":true}'::jsonb else '{}'::jsonb end;
end $function$;
