-- Only for an explicitly disposable store-review fixture. See docs/INDEPENDENT_LISTS.md.
-- Preserve the login, the promotional scope and its first list ID. All other
-- shopping data in the reviewed set is disposable. Dry run unless explicitly applied.
\set ON_ERROR_STOP on
\if :{?apply}
\else
  \set apply false
\endif
begin isolation level serializable;
set local lock_timeout = '2s';
set local statement_timeout = '30s';
create temp table fixture on commit drop as
  select :'review_id'::uuid as reviewer, :'keep_household'::uuid as anchor,
    :'scope_ids'::uuid[] as scopes, :'list_ids'::uuid[] as lists;
create temp table old_promos on commit drop as
  select e.* from public.entitlements e join fixture f on e.household_id=any(f.scopes);
create temp table old_user_grants on commit drop as
  select e.* from public.user_entitlements e join fixture f on e.user_id=f.reviewer;

do $$
declare
  f fixture;
  v_main uuid;
  v_id uuid;
begin
  select * into strict f from fixture;
  if f.reviewer is null or f.anchor is null or f.scopes is null or f.lists is null
      or not (f.anchor=any(f.scopes)) or cardinality(f.scopes)<1 or cardinality(f.lists)<2
    then raise exception 'missing_review_manifest'; end if;
  perform public.lock_memberships(f.reviewer);
  for v_id in select unnest(f.scopes) order by 1 loop
    perform public.lock_household_lists(v_id);
    perform public.lock_trip_detection(v_id);
    perform from public.households where id=v_id and archived_at is null
      and independent_list_id is null and created_by=f.reviewer for update;
    if not found then raise exception 'unexpected_household'; end if;
    perform from public.household_members where household_id=v_id for update;
    perform from public.lists where household_id=v_id for update;
  end loop;
  if array(select unnest(f.scopes) order by 1) is distinct from
       array(select m.household_id from public.household_members m
         where m.user_id=f.reviewer and m.role='owner' order by 1)
    or array(select unnest(f.lists) order by 1) is distinct from
       array(select l.id from public.lists l where l.household_id=any(f.scopes) order by 1)
    or exists(select from public.household_members m
      where (m.household_id=any(f.scopes) and m.user_id<>f.reviewer)
        or (m.user_id=f.reviewer and m.role<>'owner'))
    or exists(select from public.join_requests j
      where (j.household_id=any(f.scopes) or j.user_id=f.reviewer) and j.decided_at is null)
    or exists(select from public.purchases p where p.user_id=f.reviewer or p.bound_user=f.reviewer
      or p.bound_household=any(f.scopes))
    or exists(select from auth.oauth_consents c where c.user_id=f.reviewer and c.revoked_at is null)
    or exists(select from auth.sessions s where s.user_id=f.reviewer and s.oauth_client_id is not null)
    or (select count(*) from old_promos)<>1 or not exists(select from old_promos
        where household_id=f.anchor and source='promotional' and purchase_id is null)
    or not exists(select from old_user_grants where purchase_id is null)
    then raise exception 'unexpected_review_state'; end if;
  v_main := public.first_list(f.anchor);
  if v_main is null then raise exception 'missing_list'; end if;

  -- Old links and API keys must never expose the new demonstration data.
  -- Device-bound Siri credentials follow the existing review login.
  update public.invites set revoked_at=now() where household_id=any(f.scopes) and revoked_at is null;
  update public.personal_access_tokens set revoked_at=now()
    where user_id=f.reviewer and kind<>'siri' and revoked_at is null;
  perform public.make_default_household(f.reviewer,f.anchor);
  update public.household_members set default_list_id=v_main
    where household_id=f.anchor and user_id=f.reviewer;
  foreach v_id in array f.scopes loop
    continue when v_id=f.anchor;
    if public.leave_household_as(f.reviewer,v_id,false)<>'deleted' then
      raise exception 'unexpected_membership';
    end if;
  end loop;

  -- Start a clean shopping history in the retained promotional scope.
  delete from public.items where household_id=f.anchor;
  delete from public.lists where household_id=f.anchor and id<>v_main;
  delete from public.trips where household_id=f.anchor;
  delete from public.trip_sessions where household_id=f.anchor;
  delete from public.trip_detection_state where household_id=f.anchor;
  delete from public.shop_declines where household_id=f.anchor;
  delete from public.item_events where household_id=f.anchor;
  delete from public.item_merges where household_id=f.anchor;
  delete from public.item_order_memory where household_id=f.anchor;
  delete from public.item_store_memory where household_id=f.anchor;
  delete from public.item_store_cleared where household_id=f.anchor;
  delete from public.category_memory where household_id=f.anchor;
  delete from public.push_add_queue where household_id=f.anchor;
  update public.lists set name='Einkaufsliste',seed_key='main',position=0 where id=v_main;
  perform set_config('request.jwt.claims',json_build_object('sub',f.reviewer,'role','authenticated')::text,true);
  insert into public.items(household_id,list_id,added_by,name,quantity)
    values (f.anchor,v_main,f.reviewer,'Milch','1 l'),(f.anchor,v_main,f.reviewer,'Äpfel','4'),
           (f.anchor,v_main,f.reviewer,'Brot',null);
  perform set_config('request.jwt.claims','{}',true);
  if (select count(*) from public.items where household_id=f.anchor and status='active')<>3
    or (select count(*) from public.household_members where user_id=f.reviewer)<>1
    or not exists(select from public.household_members where user_id=f.reviewer
      and household_id=f.anchor and role='owner' and is_default and default_list_id=v_main)
    or exists(table old_promos except select e.* from public.entitlements e where e.household_id=f.anchor)
    or exists(table old_user_grants except select e.* from public.user_entitlements e where e.user_id=f.reviewer)
    then raise exception 'review_postcondition_failed'; end if;
end $$;
set constraints all immediate;
select cardinality(scopes) as previous_scopes,cardinality(lists) as previous_lists,
  (select count(*) from old_user_grants) as preserved_account_grants,
  (select count(*) from old_promos) as preserved_promotions from fixture;
\if :apply
  commit;
\else
  rollback;
  \echo 'Review rehearsal complete. No changes were saved.'
\endif
