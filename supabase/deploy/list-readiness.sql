-- One catalog snapshot. Never call a list RPC, read shopper data or switch
-- on list sharing. PostgREST dispatches by parameter name as well as type.
with required(signature, params) as (values
  ('public.my_households()', '{}'),
  ('public.my_households(boolean)', '{p_list_signals}'),
  ('public.my_shopping_lists()', '{}'),
  ('public.my_list_grants()', '{}'),
  ('public.create_independent_list(uuid,text,text[])', '{p_request_id,p_name,p_stores}'),
  ('public.leave_shopping_list(uuid,boolean)', '{p_list,p_delete}'),
  ('public.set_capture_list(uuid)', '{p_list}'),
  ('public.can_manage_links(uuid)', '{p_household}'),
  ('public.shopping_contacts(uuid)', '{p_list}'),
  ('public.invite_shopping_contact(uuid,uuid)', '{p_list,p_recipient}'),
  ('public.my_list_offers()', '{}'),
  ('public.answer_list_offer(uuid,boolean)', '{p_offer,p_accept}'),
  ('public.my_agent_lists()', '{}'),
  ('public.my_agent_permissions()', '{}'),
  ('public.mcp_lists()', '{}'),
  ('public.agent_creation_available(uuid)', '{p_client}'),
  ('public.agent_scopes(text)', '{p_client}'),
  ('public.grant_agent_list(uuid,uuid)', '{p_client,p_list}'),
  ('public.grant_agent_lists(uuid,uuid[],text)', '{p_client,p_lists,p_access}'),
  ('app_api.create_agent_list(uuid,text,text,jsonb,text[])', '{p_client,p_request,p_name,p_items,p_stores}'),
  ('app_api.add_list_items(uuid,uuid,jsonb)', '{p_scope,p_list,p_items}'),
  ('app_api.edit_list_items(uuid,uuid,jsonb)', '{p_scope,p_list,p_items}'),
  ('public.adopt_shopping_lists(uuid)', '{p_household}')
), hook_settings as (
  select s.setrole, s.setdatabase, cfg
  from pg_catalog.pg_db_role_setting s, unnest(s.setconfig) cfg
  where s.setrole in (0, 'authenticator'::regrole)
    and s.setdatabase in (0, (select oid from pg_catalog.pg_database where datname = current_database()))
    and split_part(cfg, '=', 1) = 'pgrst.db_pre_request'
)
select
  (select count(distinct version) = 8 from supabase_migrations.schema_migrations
    where version in ('20261219090000', '20261219090100', '20261219090200',
                      '20261219090300', '20261219090400', '20261219090500',
                      '20261220180000', '20261220180100')) as migrations,
  exists (select from hook_settings where setrole = 'authenticator'::regrole and setdatabase = 0)
    and not exists (select from hook_settings where cfg <> 'pgrst.db_pre_request=app_api.require_app_api')
    and exists (
      select from pg_catalog.pg_proc p
      where p.oid = to_regprocedure('app_api.require_app_api()')
        and p.prokind = 'f' and p.prorettype = 'void'::regtype
        and not exists (
          select from unnest(array['anon', 'authenticated', 'service_role']) r
          where not has_schema_privilege(r, 'app_api', 'USAGE')
             or not has_function_privilege(r, p.oid, 'EXECUTE')
        )
    ) as hook,
  not exists (
    select from required r
    left join pg_catalog.pg_proc p on p.oid = to_regprocedure(r.signature)
    where p.oid is null or p.prokind <> 'f'
       or coalesce(p.proargnames[1:p.pronargs], '{}') <> r.params::text[]
       or has_function_privilege('anon', p.oid, 'EXECUTE')
       or case when r.signature = 'public.adopt_shopping_lists(uuid)'
            then has_function_privilege('authenticated', p.oid, 'EXECUTE')
              or not has_function_privilege('service_role', p.oid, 'EXECUTE')
            else not has_function_privilege('authenticated', p.oid, 'EXECUTE')
          end
  ) as rpcs;
