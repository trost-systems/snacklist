-- Older app versions still call this RPC when displaying assistant permissions.
create or replace function public.mcp_lists_stores() returns boolean
language sql stable security definer set search_path = '' as $$
  select false
$$;

delete from public.app_switches where key = 'mcp_lists_stores';

comment on table public.app_switches is
  'Job 47: server-side switches, set by the service role only (NEEDS_LEAD "Job 47", "Job 49", "Job 50"). premium_offer (job 49): the app may offer Snacklist Premium for sale. integration_lock (job 50): MCP and the API (job 73) need the caller''s own Snacklist Premium (job 419); Siri (job 184) and Alexa (job 72) stay free. NEVER switch integration_lock on before the public launch and a lead decision: only after the Lifetime grant script ran (scripts/iap/beta-lifetime.ts) and the users accepted the new Terms in the app (Legal must-fix 7 and 17, docs/PAYWALL_RELEASE.md 6.4). public_api (job 75): the public API is served and API keys can be made. claude_listing (PR857-S1): Mehr › Integrationen & Zugänge names Claude. Seeded off. Never turn it on while docs/store/BRAND_LIVE.md marks Claude Live no. The app reads claude_listing() and shows nothing when that read fails. mcp_lists: converted accounts see the list-only MCP catalog, including creating lists, managing stores and future-list access. Seeded off.';
