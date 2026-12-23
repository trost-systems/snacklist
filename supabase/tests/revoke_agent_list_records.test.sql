-- Revoking a connection deletes that approval's list grants, permission
-- and retry records. Another connection and another list stay untouched.
begin;
select no_plan();

insert into auth.users(id, email) values
  ('00000000-0000-0000-0000-00000000a201', 'revoke-a@example.com'),
  ('00000000-0000-0000-0000-00000000b201', 'revoke-b@example.com');

insert into auth.oauth_clients(id, registration_type, redirect_uris, grant_types, client_name, client_type, token_endpoint_auth_method)
values
  ('00000000-0000-0000-0000-00000000c201', 'dynamic', 'https://example.com/cb', 'authorization_code', 'Revoke agent', 'public', 'none'),
  ('00000000-0000-0000-0000-00000000c202', 'dynamic', 'https://example.com/cb', 'authorization_code', 'Keep agent', 'public', 'none');

insert into auth.oauth_consents(id, user_id, client_id, scopes) values
  ('00000000-0000-0000-0000-00000000d201', '00000000-0000-0000-0000-00000000a201', '00000000-0000-0000-0000-00000000c201', 'openid'),
  ('00000000-0000-0000-0000-00000000d202', '00000000-0000-0000-0000-00000000a201', '00000000-0000-0000-0000-00000000c202', 'openid');

update public.app_switches set enabled = true where key in ('independent_lists', 'mcp_lists');

select set_config('role', 'authenticated', true);
select set_config('request.jwt.claims', json_build_object(
  'sub', '00000000-0000-0000-0000-00000000a201',
  'role', 'authenticated',
  'session_id', gen_random_uuid()
)::text, true);

create temp table gifts as select public.create_independent_list(gen_random_uuid(), 'Gifts') as id;
create temp table cabin as select public.create_independent_list(gen_random_uuid(), 'Cabin') as id;

select public.grant_agent_lists(
  '00000000-0000-0000-0000-00000000c201',
  array[(select id from gifts), (select id from cabin)],
  'create'
);
select public.grant_agent_lists(
  '00000000-0000-0000-0000-00000000c202',
  array[(select id from cabin)],
  'selected'
);

reset role;
insert into app_api.list_creations(consent_id, consented_at, request_key, payload_hash, list_id)
select '00000000-0000-0000-0000-00000000d201', c.granted_at, sha256('trip'::bytea), sha256('payload'::bytea), (select id from gifts)
from auth.oauth_consents c where c.id = '00000000-0000-0000-0000-00000000d201';
insert into app_api.list_creations(consent_id, consented_at, request_key, payload_hash, list_id)
select '00000000-0000-0000-0000-00000000d202', c.granted_at, sha256('keep'::bytea), sha256('keep-payload'::bytea), (select id from cabin)
from auth.oauth_consents c where c.id = '00000000-0000-0000-0000-00000000d202';

select is((select count(*) from public.agent_list_grants where consent_id = '00000000-0000-0000-0000-00000000d201'), 2::bigint,
  'the connection starts with both list grants');
select is((select count(*) from public.agent_list_limits where consent_id = '00000000-0000-0000-0000-00000000d201'), 1::bigint,
  'the connection starts with its permission row');
select is((select count(*) from app_api.list_creations where consent_id = '00000000-0000-0000-0000-00000000d201'), 1::bigint,
  'the connection starts with its retry row');

update auth.oauth_consents set revoked_at = now() where id = '00000000-0000-0000-0000-00000000d201';

select is((select count(*) from public.agent_list_grants where consent_id = '00000000-0000-0000-0000-00000000d201'), 0::bigint,
  'revoke deletes that connection''s grant rows');
select is((select count(*) from public.agent_list_limits where consent_id = '00000000-0000-0000-0000-00000000d201'), 0::bigint,
  'revoke deletes that connection''s permission row');
select is((select count(*) from app_api.list_creations where consent_id = '00000000-0000-0000-0000-00000000d201'), 0::bigint,
  'revoke deletes that connection''s retry rows');
select is((select count(*) from public.agent_list_grants where consent_id = '00000000-0000-0000-0000-00000000d202'), 1::bigint,
  'the other connection keeps its grant');
select is((select count(*) from app_api.list_creations where consent_id = '00000000-0000-0000-0000-00000000d202'), 1::bigint,
  'the other connection keeps its retry row');
select is((select count(*) from public.lists where id in ((select id from gifts), (select id from cabin))), 2::bigint,
  'revoke leaves both lists in place');

select * from finish();
rollback;
