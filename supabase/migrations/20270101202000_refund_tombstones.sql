-- Keep the seven-argument function callable by older workers during rollout.
create function public.purchase_revoke(
  p_store text,
  p_transaction text,
  p_revoked_at timestamptz,
  p_product text,
  p_plan text,
  p_environment text,
  p_purchased_at timestamptz,
  p_transaction_hmac text
) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  -- purge_purchases deletes the row in the same transaction that writes its
  -- tombstone. Hold the row through revoke, or, if DELETE won, read the
  -- committed tombstone in a separate statement after waiting for it.
  perform from public.purchases p
  where p.store = p_store and p.transaction_id = p_transaction for update;
  if exists (select from public.purchase_tombstones t where t.transaction_hmac = p_transaction_hmac) then
    return null;
  end if;
  return public.purchase_revoke(p_store, p_transaction, p_revoked_at, p_product,
                                p_plan, p_environment, p_purchased_at);
end $$;

revoke execute on function public.purchase_revoke(text, text, timestamptz, text, text, text, timestamptz, text)
  from public, anon, authenticated;
