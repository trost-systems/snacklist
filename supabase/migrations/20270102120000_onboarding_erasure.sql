-- Service connection only. Never store answers or the device's bearer proof.
create table public.onboarding_erasure (
  proof_hash text primary key,
  anonymous_id uuid unique default gen_random_uuid(),
  link_hash text,
  account_id uuid references auth.users(id) on delete set null,
  linked_id text,
  expires_at timestamptz not null default (now() + interval '12 months'),
  withdrawn_at timestamptz,
  retry_at timestamptz not null default now(),
  checked_at timestamptz
);
alter table public.onboarding_erasure enable row level security;
revoke all on public.onboarding_erasure from public, anon, authenticated;
create index onboarding_erasure_account on public.onboarding_erasure(account_id);
-- A non-null linked_id with a null account_id is itself a durable deletion
-- request. The foreign key covers account deletion from any device and
-- serializes it against linking. The worker needs no live account.

-- Ops installs the job once in the EU project. It outlives the pilot flag.
-- Keep the credential out of cron.job and the migration history.
create function public.schedule_onboarding_erasure(p_project_ref text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if p_project_ref is null or p_project_ref !~ '^[a-z0-9]{20}$' then
    raise exception 'Expected the EU Supabase project reference';
  end if;
  if not exists (select from vault.decrypted_secrets where name = 'ob_erasure_secret') then
    raise exception 'Missing ob_erasure_secret';
  end if;
  perform cron.schedule('onboarding-erasure', '*/5 * * * *', format($cmd$
    select net.http_post(
      url := %L,
      headers := jsonb_build_object('content-type', 'application/json',
        'x-erasure-secret', (select decrypted_secret from vault.decrypted_secrets
                             where name = 'ob_erasure_secret')),
      body := '{}'::jsonb, timeout_milliseconds := 30000
    ) where exists (
      select from public.onboarding_erasure where retry_at <= now() and
        (withdrawn_at is not null or expires_at <= now()
         or (linked_id is not null and account_id is null))
    )$cmd$, 'https://' || p_project_ref ||
      '.supabase.co/functions/v1/onboarding-answers/sweep?forceFunctionRegion=eu-central-1'));
end $$;

revoke execute on function public.schedule_onboarding_erasure(text)
  from public, anon, authenticated, service_role;
