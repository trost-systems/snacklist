-- Run with psql as the migration role. See docs/INDEPENDENT_LISTS.md.
-- scope_ids is a Postgres uuid[] of reviewed household IDs. A dry run is
-- the default. The applying run also requires the rehearsed grants count.
\set ON_ERROR_STOP on
\if :{?apply}
\else
  \set apply false
\endif
begin isolation level serializable;
set local lock_timeout = '2s';
set local statement_timeout = '30s';

create temp table batch (id uuid primary key) on commit drop;
insert into batch select unnest(:'scope_ids'::uuid[]);
do $$
begin
  if not exists(select from batch) or exists (
    select from batch b left join public.households h using(id) where h.id is null
  ) then raise exception 'missing_scope'; end if;
end $$;

-- Snapshot the actual grants, including inherited access on every list.
-- Which list opens on this device is unrelated to these defaults.
create temp table targets on commit drop as
  select l.id, h.independent_list_id is null as fresh
  from batch b join public.households h on h.id=b.id
  join public.lists l on l.household_id=h.id;
create temporary view live_grants as
  select l.id as list_id,m.user_id,m.role,
    m.is_default and not m.capture_paused
      and coalesce(m.default_list_id,public.first_list(m.household_id))=l.id as voice
  from targets t join public.lists l on l.id=t.id
  join public.household_members m on m.household_id=l.household_id;
create temp table expected on commit drop as table live_grants;
create temp table expected_agents on commit drop as
  select e.list_id,c.user_id,c.id as consent_id,c.granted_at
  from expected e join targets t on t.id=e.list_id and t.fresh
  join public.lists l on l.id=e.list_id
  join auth.oauth_consents c on c.user_id=e.user_id and c.revoked_at is null
  left join public.agent_list_limits r on r.consent_id=c.id and r.consented_at=c.granted_at
  where (e.voice or c.client_id not in (select public.alexa_client_ids()))
    and (l.household_id=any(r.legacy_scopes) or
      (r.consent_id is null and not exists(select from public.list_access_changes a where a.user_id=e.user_id)));
select sum(public.adopt_shopping_lists(id)) as converted from (select id from batch order by id) b;
set constraints all immediate;

-- Compare both ways. A count alone could hide one person replacing another.
do $$
begin
  if exists((table expected except all table live_grants)
      union all (table live_grants except all table expected))
  then raise exception 'changed_access_or_default'; end if;
  if exists(
    select from live_grants e
    left join public.household_members m on m.user_id=e.user_id and m.list_id=e.list_id
    left join public.households h on h.id=m.household_id and h.independent_list_id=e.list_id
    where h.id is null or m.default_list_id is distinct from e.list_id
  ) then raise exception 'missing_list_grant'; end if;
end $$;

create temp table actual_agents on commit drop as
  select g.list_id,g.user_id,g.consent_id,g.consented_at
  from public.agent_list_grants g join targets t on t.id=g.list_id and t.fresh;
do $$
begin
  if exists((table expected_agents except all table actual_agents)
     union all (table actual_agents except all table expected_agents))
  then raise exception 'changed_agent_access'; end if;
end $$;
select count(*) as grants,count(distinct user_id) as shoppers,
  count(distinct list_id) as lists,count(*) filter(where voice) as defaults,
  (select count(*) from actual_agents) as adopted_agent_grants
from live_grants;
drop view live_grants;

\if :apply
  select count(*)=:'expected_grants'::integer as matches from expected \gset
  \if :matches
    commit;
  \else
    do $$ begin raise exception 'Grant count changed. Inspect the batch and rehearse it again.'; end $$;
  \endif
\else
  rollback;
  \echo 'Rehearsal complete. No changes were saved.'
\endif
