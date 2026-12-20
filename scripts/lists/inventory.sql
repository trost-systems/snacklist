-- Privileged, read-only inventory. Supply the reviewed household UUID array
-- for a batch or omit it for the whole database. Only totals leave Postgres.
\set ON_ERROR_STOP on
begin isolation level repeatable read read only;
set local statement_timeout = '30s';
\unset inventory_all
\if :{?scope_ids}
  select cardinality(:'scope_ids'::uuid[])>0 and
    cardinality(:'scope_ids'::uuid[])=(select count(*) from public.households
      where id=any(:'scope_ids'::uuid[])) as valid_batch \gset
  \if :valid_batch
  \else
    do $$begin raise exception 'Missing or duplicate inventory scope.'; end$$;
  \endif
\else
  \set scope_ids '{}'
  \set inventory_all true
\endif

with scopes as (
  select h.id,h.archived_at,h.independent_list_id,public.first_list(h.id) as first_id,
    (select count(*) from public.lists l where l.household_id=h.id) as lists
  from public.households h where cardinality(:'scope_ids'::uuid[])=0 or h.id=any(:'scope_ids'::uuid[])
), members as (
  select m.* from public.household_members m join scopes h on h.id=m.household_id
), shoppers as (select distinct user_id from members),
connections as (
  select c.id,c.granted_at from auth.oauth_consents c join shoppers s using(user_id)
  where c.revoked_at is null
)
select count(*) as scopes,
  count(*) filter(where h.independent_list_id is null) as legacy_scopes,
  count(*) filter(where h.archived_at is not null) as archived,
  count(*) filter(where h.lists>1) as multiple_lists,
  count(*) filter(where h.first_id is null or not exists(
    select from members m where m.household_id=h.id and m.role='owner')) as missing_list_or_owner,
  count(*) filter(where h.independent_list_id is not null and
    (h.lists<>1 or h.first_id is distinct from h.independent_list_id or exists(
      select from members m where m.household_id=h.id and
        (m.list_id is distinct from h.first_id or m.default_list_id is distinct from h.first_id)
    ))) as broken_partitions,
  count(*) filter(where exists(select from public.item_events e where e.household_id=h.id
      and e.list_id is distinct from h.first_id)
    or exists(select from public.trip_sessions t where t.household_id=h.id
      and t.list_id is distinct from h.first_id)
    or exists(select from public.item_merges u where u.household_id=h.id
      and u.merged_row->>'list_id' is distinct from h.first_id::text)) as history_review,
  count(*) filter(where exists(select from public.trips t where t.household_id=h.id
    and t.session_id is null)) as manual_trip_review,
  coalesce(sum(h.lists),0) as lists,
  (select count(*) from shoppers) as shoppers,
  (select count(*) from members m join public.lists l using(household_id)) as grants,
  (select count(*) from members where is_default and not capture_paused) as defaults,
  (select count(*) from members where is_default and capture_paused) as paused,
  (select count(distinct m.user_id) from public.household_members m join shoppers s using(user_id)
    where m.list_id is null and not exists(select from scopes b where b.id=m.household_id)) as outside_legacy,
  (select count(*) from public.invites i join scopes b on b.id=i.household_id
    where i.revoked_at is null and i.expires_at>now() and i.use_count<i.max_uses) as links,
  (select count(*) from public.join_requests j join scopes b on b.id=j.household_id
    where j.decided_at is null) as pending,
  (select count(*) from public.list_offers o join scopes b on b.independent_list_id=o.list_id
    where o.expires_at>now()) as offers,
  (select count(*) from public.personal_access_tokens k join scopes b on b.id=k.household_id
    where k.revoked_at is null and k.kind<>'siri') as fixed_keys,
  (select count(*) from connections) as consents,
  (select count(*) from public.agent_list_grants g join scopes b on b.independent_list_id=g.list_id
    join connections c on c.id=g.consent_id and c.granted_at=g.consented_at) as list_connections,
  (select count(*) from public.entitlements e join scopes b on b.id=e.household_id) as legacy_unlocks,
  (select count(*) from public.purchases p join scopes b on b.id=p.bound_household) as bound_purchases,
  (select count(*) from public.user_entitlements u join shoppers s using(user_id)) as personal_unlocks
from scopes h
\gset inventory_
rollback;
\if :{?inventory_all}
  \unset scope_ids
  \unset inventory_all
\endif

\echo 'Scopes' :inventory_scopes 'legacy' :inventory_legacy_scopes 'archived' :inventory_archived 'multiple lists' :inventory_multiple_lists
\echo 'Missing list or owner' :inventory_missing_list_or_owner 'broken partitions' :inventory_broken_partitions 'history to review' :inventory_history_review 'manual trips to review' :inventory_manual_trip_review
\echo 'Lists' :inventory_lists 'shoppers' :inventory_shoppers 'access grants' :inventory_grants 'defaults' :inventory_defaults 'paused' :inventory_paused 'shoppers with other legacy groups' :inventory_outside_legacy
\echo 'Live invites' :inventory_links 'pending joins' :inventory_pending 'offers' :inventory_offers 'fixed keys' :inventory_fixed_keys 'OAuth consents' :inventory_consents 'OAuth list grants' :inventory_list_connections
\echo 'Legacy unlocks' :inventory_legacy_unlocks 'bound purchases' :inventory_bound_purchases 'personal unlocks' :inventory_personal_unlocks
