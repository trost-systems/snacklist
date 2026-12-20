#!/usr/bin/env bash
# Called only by the db gate. Keep the failing apply in its own psql process
# so the test exercises ON_ERROR_STOP and can check the committed state.
set -euo pipefail
cd "$(dirname "$0")"
[[ $1 =~ ^[0-9]+$ ]] || exit 2
export PGPASSWORD=postgres
db=(psql -X -q -h 127.0.0.1 -p "$1" -U postgres -d postgres -v ON_ERROR_STOP=1)
"${db[@]}" -f test.sql

shopper="$("${db[@]}" -Atc 'select gen_random_uuid()')"
db+=(-v shopper="$shopper")
cleanup() {
  "${db[@]}" <<'SQL'
delete from public.households where created_by=:'shopper';
delete from auth.users where id=:'shopper';
SQL
}
trap cleanup EXIT
if output="$("${db[@]}" 2>&1 <<'SQL'
begin;
insert into auth.users(id,email) values (:'shopper',:'shopper'||'@fixture.invalid');
set local role authenticated;
select set_config('request.jwt.claims',json_build_object('sub',:'shopper','role','authenticated')::text,true) as claims \gset
select array[id] as scope_ids from public.create_household(gen_random_uuid(),'Test') \gset
commit;
\i adopt.sql
\set expected_manifest :review_manifest
\set expected_grants :review_grants
update public.household_members set capture_paused=true where user_id=:'shopper';
\set apply true
\i adopt.sql
SQL
)"; then
  echo 'A stale review was accepted.' >&2
  exit 1
fi
if ! grep -Fq 'Reviewed access changed' <<<"$output"; then
  grep -E 'ERROR|FATAL' <<<"$output" >&2 || echo 'Unexpected rehearsal failure.' >&2
  exit 1
fi
"${db[@]}" <<'SQL'
select count(*)=1 and bool_and(h.independent_list_id is null and m.capture_paused) as unchanged
from public.household_members m join public.households h on h.id=m.household_id
where m.user_id=:'shopper' \gset
\if :unchanged
\else
  do $$begin raise exception 'stale review mutated the fixture'; end$$;
\endif
SQL
echo 'The stale rehearsal was rejected before adoption.'
