-- Keep legacy leave and invite signatures, membership locks and ownership transfer.
-- Older archives still follow their existing export, recovery and retention rules.
create or replace function public.leave_household_as(
  p_user uuid,
  p_household uuid,
  p_archive boolean
)
returns text
language plpgsql security definer set search_path = '' as $$
declare
  v_role text;
begin
  -- No membership, no locks. The delete below asks again under them.
  if not exists (
    select from public.household_members m
    where m.user_id = p_user and m.household_id = p_household
  ) then
    return 'none';
  end if;
  perform public.lock_memberships(p_user);
  perform public.lock_trip_detection(p_household);
  perform from public.households h where h.id = p_household for update;
  delete from public.household_members m where m.user_id = p_user and m.household_id = p_household
  returning m.role into v_role;
  if not found then
    return 'none';
  end if;
  if exists (select from public.household_members where household_id = p_household) then
    if v_role = 'owner' then
      perform public.hand_over_ownership(p_household, p_user);
    end if;
    return 'left';
  end if;
  if p_archive and public.household_has_premium(p_household) then
    -- A legacy request to preserve this household must never become a deletion.
    raise exception 'archive_disabled';
  end if;
  delete from public.households where id = p_household;
  return 'deleted';
end $$;

delete from public.app_switches where key = 'household_archive';

comment on table public.app_switches is
  'Job 47: server-side switches, set by the service role only (NEEDS_LEAD "Job 47", "Job 49", "Job 50"). premium_offer (job 49): the app may offer Snacklist Premium for sale. integration_lock (job 50): MCP and the API (job 73) need the caller''s own Snacklist Premium (job 419); Siri (job 184) and Alexa (job 72) stay free. NEVER switch integration_lock on before the public launch and a lead decision: only after the Lifetime grant script ran (scripts/iap/beta-lifetime.ts) and the users accepted the new Terms in the app (Legal must-fix 7 and 17, docs/PAYWALL_RELEASE.md 6.4). public_api (job 75): the public API is served and API keys can be made. claude_listing (PR857-S1): Mehr › Integrationen & Zugänge names Claude. Seeded off. Never turn it on while docs/store/BRAND_LIVE.md marks Claude Live no. The app reads claude_listing() and shows nothing when that read fails. mcp_lists: converted accounts see the list-only MCP catalog, including creating lists, managing stores and future-list access. Seeded off. Separate from mcp_lists_stores, which still gates the compatibility catalog''s list and store tools.';
