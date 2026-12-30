-- A subscription may keep its original transaction through renewals and product changes.
-- purchased_at stays the original purchase date (purchase_claim checks membership then).
-- A refund can identify a charge before its renewal arrives. A later cancellation, billing
-- issue or expiration can also have advanced state_at when the renewal reaches us.
alter table public.purchases
  add column period_started_at timestamptz,
  add column period_event_at timestamptz;

-- Older rows only have the original purchase date and the last applied event.
update public.purchases
set period_started_at = purchased_at, period_event_at = state_at
where plan = 'yearly';

-- Both record paths below hold the purchase row lock. Return the revocation that still
-- applies after recording this charge. Only the original owner can lift a refund.
create function public.purchase_period_apply(
  p_row public.purchases,
  p_same_owner boolean,
  p_latest_transaction text,
  p_product text,
  p_purchased_at timestamptz,
  p_price numeric,
  p_currency text,
  p_country text,
  p_event_at timestamptz,
  p_expires_at timestamptz,
  p_auto_renew boolean,
  p_billing_issue boolean
) returns timestamptz
language plpgsql security definer set search_path = '' as $$
declare
  v_revoked_at timestamptz := p_row.revoked_at;
  v_period_start timestamptz := coalesce(p_row.period_started_at, p_row.purchased_at);
begin
  if p_event_at < p_row.period_event_at or p_purchased_at < v_period_start then
    return v_revoked_at;
  end if;
  if v_revoked_at is not null then
    if p_same_owner is not true then
      return v_revoked_at;
    end if;
    -- A later charge can predate the refund of the previous one.
    if p_purchased_at > v_period_start
       and (p_latest_transaction is distinct from p_row.latest_transaction_id
            or p_product <> p_row.product_id) then
      v_revoked_at := null;
    -- A reused original id can rely on event time unless this period's refund arrived first.
    elsif p_event_at > v_revoked_at and p_row.latest_transaction_id = p_row.transaction_id
          and (p_row.period_event_at is not null or p_purchased_at > v_period_start) then
      v_revoked_at := null;
    -- Only fill in a missing renewal for the refunded charge itself. Its sale
    -- and expiry matter for REFUND_REVERSED, but sync must leave access off.
    elsif p_row.period_event_at is not null or p_product <> p_row.product_id
          or p_purchased_at is distinct from v_period_start
          or (p_row.latest_transaction_id is not null
              and p_latest_transaction is distinct from p_row.latest_transaction_id) then
      return v_revoked_at;
    end if;
  end if;

  update public.purchases p
  set period_started_at = p_purchased_at, period_event_at = p_event_at,
      latest_transaction_id = p_latest_transaction, product_id = p_product,
      price = p_price, currency = p_currency, country = p_country, revoked_at = v_revoked_at
  where p.id = p_row.id;
  if not public.purchase_state_apply(p_row.id, p_event_at, p_expires_at,
                                     coalesce(p_auto_renew, true), coalesce(p_billing_issue, false)) then
    -- The lifecycle event already set the end and renewal status. Sync just the new product.
    perform public.purchase_entitlement_sync(p_row.id);
  end if;
  return v_revoked_at;
end $$;

revoke execute on function public.purchase_period_apply(public.purchases, boolean, text, text, timestamptz, numeric,
  text, text, timestamptz, timestamptz, boolean, boolean) from public, anon, authenticated;

-- The two record functions from 20261113155327_revenuecat_known_customers.sql.
-- Initialize the period on insert and apply subsequent charges at the original owner.
create or replace function public.purchase_record(
  p_store text,
  p_transaction text,
  p_latest_transaction text,
  p_transaction_hmac text,
  p_product text,
  p_kind text,
  p_plan text,
  p_environment text,
  p_purchased_at timestamptz,
  p_price numeric,
  p_currency text,
  p_country text,
  p_household uuid,
  p_event_at timestamptz default now(),
  p_expires_at timestamptz default null,
  p_auto_renew boolean default null,
  p_billing_issue boolean default null
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_row public.purchases;
  v_new boolean;
  v_already boolean;
  v_second_yearly boolean := false;
  v_internal boolean;
  v_send boolean := false;
  v_claim public.purchase_claims;
begin
  if exists (select from public.purchase_tombstones t where t.transaction_hmac = p_transaction_hmac) then
    return jsonb_build_object('outcome', 'tombstoned');
  end if;
  select * into v_row from public.purchases p where p.store = p_store and p.transaction_id = p_transaction;
  if v_row.id is null and not exists (select from public.households h where h.id = p_household) then
    return jsonb_build_object('outcome', 'no_household');
  end if;
  -- Two purchases landing in one household at once (two phones, Ask to Buy): the second sees the
  -- first's unlock, so exactly one of them is already_unlocked.
  perform from public.households h where h.id = p_household for no key update;
  if found then
    perform public.note_revenuecat_household(p_household);
  end if;
  v_already := public.household_has_premium(p_household);
  v_second_yearly := p_plan = 'yearly' and exists (
    select from public.entitlements e
    where e.household_id = p_household and e.premium_source = 'yearly' and e.expires_at > now()
  );

  insert into public.purchases as p (store, transaction_id, latest_transaction_id, transaction_hmac,
                                     product_id, kind, plan, environment, purchased_at, price,
                                     currency, country, bound_household, expires_at, auto_renew,
                                     billing_issue, state_at, period_started_at, period_event_at)
  values (p_store, p_transaction, p_latest_transaction, p_transaction_hmac, p_product, p_kind,
          p_plan, p_environment, p_purchased_at, p_price, p_currency, p_country, p_household,
          case when p_plan = 'yearly' then p_expires_at end,
          case when p_plan = 'yearly' then coalesce(p_auto_renew, true) end,
          p_plan = 'yearly' and coalesce(p_billing_issue, false), p_event_at,
          case when p_plan = 'yearly' then p_purchased_at end,
          case when p_plan = 'yearly' then p_event_at end)
  on conflict (store, transaction_id) do nothing
  returning * into v_row;
  v_new := v_row.id is not null;
  select * into v_row from public.purchases p
  where p.store = p_store and p.transaction_id = p_transaction for update;

  v_internal := public.household_internal(p_household);
  if v_row.revoked_at is null and v_row.bound_household is null and v_row.bound_user is null then
    -- Recorded as refunded before it was ever granted (purchase_revoke); the first grant binds it.
    update public.purchases set bound_household = p_household where id = v_row.id;
    v_row.bound_household := p_household;
  end if;
  if not v_new and v_row.plan = 'yearly' and p_plan = 'yearly' and public.purchase_owner_exists(v_row) then
    v_row.revoked_at := public.purchase_period_apply(v_row, v_row.bound_household = p_household,
      p_latest_transaction, p_product, p_purchased_at, p_price, p_currency, p_country,
      p_event_at, p_expires_at, p_auto_renew, p_billing_issue);
  end if;
  if v_row.revoked_at is not null then
    return jsonb_build_object('outcome', 'revoked', 'internal', v_internal);
  end if;
  if v_row.bound_household is distinct from p_household then
    return jsonb_build_object('outcome', 'used_elsewhere', 'internal', v_internal, 'already_unlocked', false,
      'household_gone', not public.purchase_owner_exists(v_row));
  end if;
  if not exists (select from public.households h where h.id = p_household) then
    return jsonb_build_object('outcome', 'used_elsewhere', 'household_gone', true, 'internal', v_internal,
      'already_unlocked', false);
  end if;
  update public.purchases p
  set transaction_hmac = coalesce(p.transaction_hmac, p_transaction_hmac)
  where p.id = v_row.id;
  if v_row.plan = 'lifetime' and not v_new then
    update public.purchases p
    set latest_transaction_id = coalesce(p_latest_transaction, p.latest_transaction_id),
        price = coalesce(p.price, p_price),
        currency = coalesce(p.currency, p_currency),
        country = coalesce(p.country, p_country)
    where p.id = v_row.id;
  end if;

  -- The buyer's claim may have come first (the first one, if the app claimed both ids).
  if v_row.user_id is null then
    select * into v_claim from public.purchase_claims c
    where c.store = p_store and c.claimed_for = p_household
      and c.transaction_id in (p_transaction, p_latest_transaction)
    order by c.claimed_at limit 1;
    delete from public.purchase_claims c
    where c.store = p_store and c.transaction_id in (p_transaction, p_latest_transaction);
    if v_claim.user_id is not null then
      update public.purchases set user_id = v_claim.user_id where id = v_row.id;
      v_row.user_id := v_claim.user_id;
    end if;
  end if;
  if v_row.user_id is not null and v_row.completed_sent_at is null then
    update public.purchases set completed_sent_at = now() where id = v_row.id;
    v_send := true;
  end if;

  perform public.purchase_entitlement_sync(v_row.id);
  return jsonb_build_object('outcome', case when v_new then 'granted' else 'restored' end,
    'already_unlocked', v_new and v_already, 'second_yearly', v_new and v_second_yearly,
    'household_gone', false,
    'internal', v_internal,
    'buyer', v_row.user_id, 'send_completed', v_send, 'plan', v_row.plan);
end $$;

create or replace function public.purchase_record_user(
  p_store text,
  p_transaction text,
  p_latest_transaction text,
  p_transaction_hmac text,
  p_product text,
  p_kind text,
  p_plan text,
  p_environment text,
  p_purchased_at timestamptz,
  p_price numeric,
  p_currency text,
  p_country text,
  p_user uuid,
  p_event_at timestamptz default now(),
  p_expires_at timestamptz default null,
  p_auto_renew boolean default null,
  p_billing_issue boolean default null
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_row public.purchases;
  v_new boolean;
  v_already boolean;
  v_second_yearly boolean := false;
  v_internal boolean;
  v_send boolean := false;
begin
  if exists (select from public.purchase_tombstones t where t.transaction_hmac = p_transaction_hmac) then
    return jsonb_build_object('outcome', 'tombstoned');
  end if;
  select * into v_row from public.purchases p where p.store = p_store and p.transaction_id = p_transaction;
  if v_row.id is null and not exists (select from auth.users u where u.id = p_user) then
    return jsonb_build_object('outcome', 'no_user');
  end if;
  perform public.purchase_user_lock(p_user);
  if not public.revenuecat_account_hold(p_user) and v_row.id is null then
    return jsonb_build_object('outcome', 'no_user');
  end if;
  insert into public.revenuecat_customers (user_id)
  select p_user where exists (select from auth.users u where u.id = p_user)
  on conflict (user_id) do nothing;
  v_already := public.user_has_premium(p_user);
  v_second_yearly := p_plan = 'yearly' and exists (
    select from public.user_entitlements e
    where e.user_id = p_user and e.premium_source = 'yearly' and e.expires_at > now()
  );

  insert into public.purchases as p (store, transaction_id, latest_transaction_id, transaction_hmac,
                                     product_id, kind, plan, environment, purchased_at, price,
                                     currency, country, bound_user, user_id, expires_at, auto_renew,
                                     billing_issue, state_at, period_started_at, period_event_at)
  values (p_store, p_transaction, p_latest_transaction, p_transaction_hmac, p_product, p_kind,
          p_plan, p_environment, p_purchased_at, p_price, p_currency, p_country, p_user, p_user,
          case when p_plan = 'yearly' then p_expires_at end,
          case when p_plan = 'yearly' then coalesce(p_auto_renew, true) end,
          p_plan = 'yearly' and coalesce(p_billing_issue, false), p_event_at,
          case when p_plan = 'yearly' then p_purchased_at end,
          case when p_plan = 'yearly' then p_event_at end)
  on conflict (store, transaction_id) do nothing
  returning * into v_row;
  v_new := v_row.id is not null;
  select * into v_row from public.purchases p
  where p.store = p_store and p.transaction_id = p_transaction for update;

  v_internal := public.user_internal(p_user);
  if v_row.revoked_at is null and v_row.bound_household is null and v_row.bound_user is null then
    update public.purchases set bound_user = p_user where id = v_row.id;
    v_row.bound_user := p_user;
  end if;
  if not v_new and v_row.plan = 'yearly' and p_plan = 'yearly' and public.purchase_owner_exists(v_row) then
    v_row.revoked_at := public.purchase_period_apply(v_row, v_row.bound_user = p_user,
      p_latest_transaction, p_product, p_purchased_at, p_price, p_currency, p_country,
      p_event_at, p_expires_at, p_auto_renew, p_billing_issue);
  end if;
  if v_row.revoked_at is not null then
    return jsonb_build_object('outcome', 'revoked', 'internal', v_internal);
  end if;
  if v_row.bound_user is distinct from p_user then
    return jsonb_build_object('outcome', 'used_elsewhere', 'internal', v_internal, 'already_unlocked', false,
      'household_gone', not public.purchase_owner_exists(v_row));
  end if;
  if not exists (select from auth.users u where u.id = p_user) then
    return jsonb_build_object('outcome', 'used_elsewhere', 'household_gone', true, 'internal', v_internal,
      'already_unlocked', false);
  end if;
  update public.purchases p
  set transaction_hmac = coalesce(p.transaction_hmac, p_transaction_hmac), user_id = p_user
  where p.id = v_row.id;
  if v_row.plan = 'lifetime' and not v_new then
    update public.purchases p
    set latest_transaction_id = coalesce(p_latest_transaction, p.latest_transaction_id),
        price = coalesce(p.price, p_price),
        currency = coalesce(p.currency, p_currency),
        country = coalesce(p.country, p_country)
    where p.id = v_row.id;
  end if;
  if v_row.completed_sent_at is null then
    update public.purchases set completed_sent_at = now() where id = v_row.id;
    v_send := true;
  end if;

  perform public.purchase_entitlement_sync(v_row.id);
  return jsonb_build_object('outcome', case when v_new then 'granted' else 'restored' end,
    'already_unlocked', v_new and v_already, 'second_yearly', v_new and v_second_yearly,
    'household_gone', false,
    'internal', v_internal,
    'buyer', p_user, 'send_completed', v_send, 'plan', v_row.plan);
end $$;

-- As in 20261112232617_per_user_premium.sql, with the charge id from the refund.
create function public.purchase_revoke(
  p_store text,
  p_transaction text,
  p_revoked_at timestamptz,
  p_product text,
  p_plan text,
  p_environment text,
  p_purchased_at timestamptz,
  p_period_transaction text
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_row public.purchases;
  v_household uuid;
  v_at timestamptz := coalesce(p_revoked_at, now());
begin
  -- Waits for a concurrent first record of the same transaction, then finds its row below.
  insert into public.purchases (store, transaction_id, product_id, plan, environment, purchased_at, revoked_at)
  values (p_store, p_transaction, p_product, p_plan, p_environment, coalesce(p_purchased_at, v_at), v_at)
  on conflict (store, transaction_id) do nothing;
  if found then
    return null;
  end if;

  -- Compare against the same locked period as a concurrent renewal. A refund
  -- issued today can still be for a charge that has already been superseded.
  select * into v_row from public.purchases p
  where p.store = p_store and p.transaction_id = p_transaction for update;
  if v_row.id is null or v_row.plan <> p_plan then
    return null;
  end if;
  if p_plan = 'yearly' and (v_at < v_row.period_event_at
      or p_purchased_at < coalesce(v_row.period_started_at, v_row.purchased_at)) then
    return null;
  end if;
  if p_plan = 'yearly'
     and p_purchased_at > coalesce(v_row.period_started_at, v_row.purchased_at)
     and (p_period_transaction is distinct from v_row.latest_transaction_id
          or p_product <> v_row.product_id) then
    -- This charge's refund arrived first. Remember its identity, never the
    -- previous charge's price. Its renewal will supply the remaining facts.
    update public.purchases set revoked_at = v_at, period_started_at = p_purchased_at,
      period_event_at = null, latest_transaction_id = p_period_transaction, product_id = p_product,
      price = null, currency = null, country = null
    where id = v_row.id returning * into v_row;
  elsif v_row.revoked_at is null and v_row.product_id = p_product
        and (p_plan = 'lifetime' or p_period_transaction is null or v_row.latest_transaction_id is null
             or p_period_transaction = v_row.latest_transaction_id) then
    update public.purchases set revoked_at = v_at where id = v_row.id returning * into v_row;
  else
    return null;
  end if;
  delete from public.user_entitlements e where e.purchase_id = v_row.id;
  delete from public.entitlements e where e.purchase_id = v_row.id
  returning e.household_id into v_household;
  v_household := coalesce(v_household, v_row.bound_household);
  return jsonb_build_object(
    'user_id', v_row.user_id,
    'household_id', v_household,
    'product_id', v_row.product_id,
    'plan', v_row.plan,
    'environment', v_row.environment,
    'price', v_row.price,
    'currency', v_row.currency,
    'country', v_row.country,
    'internal', case when v_row.bound_user is not null then public.user_internal(v_row.bound_user)
                     else public.household_internal(v_household) end
  );
end $$;

revoke execute on function public.purchase_revoke(text, text, timestamptz, text, text, text,
  timestamptz, text) from public, anon, authenticated;

-- Keep the existing signature for callers without an individual charge id.
create or replace function public.purchase_revoke(
  p_store text,
  p_transaction text,
  p_revoked_at timestamptz,
  p_product text,
  p_plan text,
  p_environment text,
  p_purchased_at timestamptz
) returns jsonb
language sql security definer set search_path = '' as $$
  select public.purchase_revoke(p_store, p_transaction, p_revoked_at, p_product, p_plan,
                                 p_environment, p_purchased_at, null)
$$;
