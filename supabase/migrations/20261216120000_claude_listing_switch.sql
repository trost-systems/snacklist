-- PR857-S1 (Peter, 2026-12-16): Mehr › Integrationen & Zugänge names Claude only while
-- app_switches.claude_listing is on. Seeded off, so this migration does not turn the line on.
-- The app reads it through claude_listing() on each visit. A failed read stays off (fail closed).
-- ChatGPT stays the build constant chatgptBrandLive: its unreadable default is on, which a
-- server false could not keep while the page cannot read the switch.
-- Flip and pull: docs/store/BRAND_LIVE.md, "The in-app Claude line". Do not set this on while
-- that file's Claude row says Live no.

insert into public.app_switches (key, enabled) values ('claude_listing', false);

comment on table public.app_switches is
  'Job 47: server-side switches, set by the service role only (NEEDS_LEAD "Job 47", "Job 49", "Job 50"). household_archive: archiving a household on the last leave is allowed. premium_offer (job 49): the app may offer Snacklist Premium for sale. integration_lock (job 50): MCP and the API (job 73) need the caller''s own Snacklist Premium (job 419); Siri (job 184) and Alexa (job 72) stay free. NEVER switch integration_lock on before the public launch and a lead decision: only after the Lifetime grant script ran (scripts/iap/beta-lifetime.ts) and the users accepted the new Terms in the app (Legal must-fix 7 and 17, docs/PAYWALL_RELEASE.md 6.4). public_api (job 75): the public API is served and API keys can be made. claude_listing (PR857-S1): Mehr › Integrationen & Zugänge names Claude. Seeded off. Never turn it on while docs/store/BRAND_LIVE.md marks Claude Live no. The app reads claude_listing() and shows nothing when that read fails.';

-- Signed-in clients only. The table stays closed (other switches are not for the app).
-- Anonymous gets nothing: the page is behind sign-in, and a missing session fails closed.
create function public.claude_listing() returns boolean
language sql stable security definer set search_path = '' as $$
  select public.app_switch('claude_listing')
$$;

comment on function public.claude_listing() is
  'PR857-S1: whether Mehr › Integrationen & Zugänge names Claude. app_switches.claude_listing, false when the row is missing. Granted to authenticated; the table itself is not.';

revoke execute on function public.claude_listing() from public, anon;
grant execute on function public.claude_listing() to authenticated;
