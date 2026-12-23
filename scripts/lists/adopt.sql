-- Run with psql as the migration role. See docs/INDEPENDENT_LISTS.md.
-- scope_ids is a Postgres uuid[] of reviewed household IDs. A dry run is
-- the default. Apply requires the reviewed count and access fingerprint.
\set ON_ERROR_STOP on
\if :{?apply}
\else
  \set apply false
\endif
begin isolation level serializable;
set local lock_timeout = '2s';
set local statement_timeout = '30s';
set local timezone = 'UTC';
set local datestyle = 'ISO, YMD';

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
  select l.id, h.id as original_scope, h.join_approval, h.independent_list_id is null as fresh,
    l.id=public.first_list(h.id) as retained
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
      (r.consent_id is null and not exists(select from public.list_access_changes a where a.user_id=e.user_id)))
  union all
  select g.list_id,g.user_id,g.consent_id,g.consented_at
  from public.agent_list_grants g join targets t on t.id=g.list_id and not t.fresh;

-- A first conversion also freezes a shopper's unconverted OAuth audience.
-- Include the other memberships of these shoppers, never other shoppers'
-- activity. Use stable IDs and grants only. No names, codes, tokens or items.
-- UTC and explicit ordering make repeated runs independent of session settings,
-- batch input order and query plans.
with shoppers as (select distinct user_id from expected),
review as (
  select jsonb_build_object(
    'version', 1,
    'targets', (select jsonb_agg(t order by t.id) from targets t),
    'grants', (select jsonb_agg(e order by e.list_id,e.user_id) from expected e),
    'memberships', (select jsonb_agg(jsonb_build_array(m.user_id,m.household_id,
        m.list_id,m.role,m.is_default,m.default_list_id,m.capture_paused)
        order by m.user_id,m.household_id)
      from public.household_members m join shoppers s using(user_id)),
    'consents', (select jsonb_agg(jsonb_build_array(c.id,c.user_id,c.client_id,
        c.granted_at,c.scopes, r.consented_at, r.list_access,
        array(select unnest(r.legacy_scopes) order by 1)) order by c.id)
      from auth.oauth_consents c join shoppers s using(user_id)
      left join public.agent_list_limits r on r.consent_id=c.id
      where c.revoked_at is null),
    'agents', (select jsonb_agg(a order by a.list_id,a.consent_id) from expected_agents a),
    'invites', (select jsonb_agg(jsonb_build_array(i.id,i.household_id,i.created_by,
        i.use_count,i.max_uses,i.expires_at) order by i.id)
      from public.invites i join batch b on b.id=i.household_id
      where i.revoked_at is null and i.expires_at>now() and i.use_count<i.max_uses),
    'requests', (select jsonb_agg(jsonb_build_array(j.id,j.household_id,j.user_id,j.invite_id)
        order by j.id) from public.join_requests j join batch b on b.id=j.household_id
      where j.decided_at is null),
    'keys', (select jsonb_agg(jsonb_build_array(k.id,k.user_id,k.household_id,k.kind,k.scopes)
        order by k.id) from public.personal_access_tokens k join batch b on b.id=k.household_id
      where k.revoked_at is null),
    'unlocks', (select jsonb_agg(jsonb_build_array(e.id,e.household_id,e.purchase_id,
        e.source,e.premium_source,e.granted_at,e.expires_at) order by e.id)
      from public.entitlements e join batch b on b.id=e.household_id),
    'personal', (select jsonb_agg(jsonb_build_array(u.id,u.user_id,u.purchase_id,
        u.source,u.premium_source,u.granted_at,u.expires_at) order by u.id)
      from public.user_entitlements u join shoppers s using(user_id)),
    'purchases', (select jsonb_agg(jsonb_build_array(p.id,p.bound_household)
        order by p.id) from public.purchases p join batch b on b.id=p.bound_household),
    'offers', (select jsonb_agg(jsonb_build_array(o.id,o.list_id,o.sender,o.recipient,o.expires_at)
        order by o.id) from public.list_offers o join targets t on t.id=o.list_id
      where o.expires_at>now())
  ) as manifest
)
select encode(sha256(convert_to(manifest::text,'UTF8')),'hex') as review_manifest,
  (select count(*) from expected) as review_grants from review \gset

\if :apply
  \if :{?expected_manifest}
  \else
    do $$begin raise exception 'Missing expected_manifest. Rehearse this batch first.'; end$$;
  \endif
  \if :{?expected_grants}
  \else
    do $$begin raise exception 'Missing expected_grants. Rehearse this batch first.'; end$$;
  \endif
  select :'review_manifest'=:'expected_manifest' and
    :'review_grants'::bigint=:'expected_grants'::bigint as matches \gset
  \if :matches
  \else
    do $$begin raise exception 'Reviewed access changed. Inspect the batch and rehearse it again.'; end$$;
  \endif
\endif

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
  from public.agent_list_grants g join targets t on t.id=g.list_id;
do $$
begin
  if exists((table expected_agents except all table actual_agents)
     union all (table actual_agents except all table expected_agents))
  then raise exception 'changed_agent_access'; end if;
end $$;
select count(*) as grants,count(distinct user_id) as shoppers,
  count(distinct list_id) as lists,count(*) filter(where voice) as defaults,
  (select count(*) from actual_agents a join targets t on t.id=a.list_id and t.fresh) as adopted_agent_grants
from live_grants;
drop view live_grants;

\if :apply
  commit;
\else
  rollback;
  \echo 'Rehearsal complete. No changes were saved.'
  \echo 'Review privately. Grants' :review_grants 'manifest' :review_manifest
\endif
