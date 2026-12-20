-- Connected applications use the checked MCP / Alexa endpoints. An OAuth JWT
-- has role authenticated too. Do not let it bypass the endpoint by calling a
-- SECURITY DEFINER RPC via PostgREST or by subscribing to list changes directly.
-- App sessions, service traffic, and the endpoints' own asUser() transactions
-- do not have a client_id claim.
create schema if not exists app_api;
revoke all on schema app_api from public;
grant usage on schema app_api to anon, authenticated, service_role;
create function app_api.require_app_api() returns void
language plpgsql stable set search_path = '' as $$
begin
  if auth.jwt()->>'client_id' is not null then
    raise exception 'use_connected_app_endpoint' using errcode='42501';
  end if;
end $$;
grant execute on function app_api.require_app_api() to anon, authenticated, service_role;
do $$
begin
  if exists (
    select from (
      select unnest(rolconfig) as cfg from pg_roles where rolname='authenticator'
      union all
      select unnest(setconfig) from pg_db_role_setting
        where setrole in (0,(select oid from pg_roles where rolname='authenticator'))
    ) s where cfg like 'pgrst.db_pre_request=%' and cfg <> 'pgrst.db_pre_request=app_api.require_app_api'
  ) then raise exception 'existing_postgrest_hook'; end if;
end $$;
alter role authenticator set pgrst.db_pre_request = 'app_api.require_app_api';
notify pgrst, 'reload config';

create or replace function public.is_household_member(p_household uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  -- PostgREST's hook does not run for Realtime. Once a user starts
  -- sharing lists, protect any remaining older groups as well, even after
  -- leaving their final independent list. Preserve the legacy SQL behaviour
  -- for a household-only account (including agent attribution on a tick).
  select exists (
    select 1 from public.household_members m
    where m.household_id = p_household and m.user_id = auth.uid()
      and (auth.jwt()->>'client_id' is null or (m.list_id is null and not exists(
        select from public.list_access_changes a where a.user_id=m.user_id
      )))
  )
$$;
create policy requests_app_only on public.join_requests as restrictive for select to authenticated
  using ((select auth.jwt()->>'client_id') is null);
create policy entitlements_app_only on public.user_entitlements as restrictive for select to authenticated
  using ((select auth.jwt()->>'client_id') is null);
create policy list_changes_app_only on public.list_access_changes as restrictive for select to authenticated
  using ((select auth.jwt()->>'client_id') is null);

-- Show the exact live lists in Connected apps, including older approvals
-- that were converted with more than one list. Never return another user's grants.
create function public.my_agent_lists()
returns table(client_id uuid,list_name text)
language sql stable security definer set search_path = '' as $$
  -- A null name marks a connection with no live list, even after rollback.
  -- No rows for a legacy-only account keep its existing explanation.
  select c.client_id,l.name
  from auth.oauth_consents c
  left join lateral public.agent_scopes(c.client_id::text) s on true
  left join public.lists l on l.household_id=s.id
  where c.user_id=auth.uid() and auth.jwt()->>'client_id' is null and c.revoked_at is null
    and (exists(select from public.list_access_changes a where a.user_id=c.user_id)
      or exists(select from public.household_members m where m.user_id=c.user_id and m.list_id is not null)
      or exists(select from public.agent_list_limits r where r.consent_id=c.id and r.consented_at=c.granted_at))
  order by c.client_id,l.name,l.id
$$;
revoke execute on function public.my_agent_lists() from public, anon;
grant execute on function public.my_agent_lists() to authenticated;
