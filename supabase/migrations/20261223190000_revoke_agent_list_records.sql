-- Disconnecting an assistant keeps the consent row and only sets revoked_at.
-- The list grants, the stored permission and the retry records for that
-- approval then have no further use, so they go with the revoke. Account
-- deletion still removes them through the consent row's cascade.
create function public.forget_revoked_agent_lists() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.agent_list_grants g where g.consent_id = new.id;
  delete from public.agent_list_limits r where r.consent_id = new.id;
  delete from app_api.list_creations c where c.consent_id = new.id;
  return null;
end $$;

revoke execute on function public.forget_revoked_agent_lists() from public, anon, authenticated;

create trigger oauth_consent_revoked_agent_lists
  after update of revoked_at on auth.oauth_consents
  for each row
  when (old.revoked_at is null and new.revoked_at is not null)
  execute function public.forget_revoked_agent_lists();
