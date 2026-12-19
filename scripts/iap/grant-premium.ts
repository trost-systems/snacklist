// One account from the manual Actions workflow. As in beta-lifetime.ts, a retry after
// a partial grant repairs the Supabase row without issuing another grant.
import { managementApi } from '../../supabase/deploy/migrate.ts';
import { type Fetch, type RevenueCatKey } from '../../supabase/functions/purchases/deletions.ts';
import { fetchPromotional } from '../../supabase/functions/purchases/promotional.ts';
import { reconciled, stepFor } from './beta-lifetime.ts';
import {
  grantEntitlement,
  parseArgs,
  reconcile,
  reconcileUrl,
  required,
  testerGrantEnd,
} from './promotional.ts';

interface Dependencies {
  query: ReturnType<typeof managementApi>;
  key: RevenueCatKey;
  fetch: Fetch;
  sync: { url: string; secret: string };
}

export async function grantPremium(args: string[], deps: Dependencies): Promise<string> {
  const { appUserId, apply } = parseArgs(['grant', '--user', ...args]);
  if (apply && !deps.sync.secret) throw new Error('set REVENUECAT_DELETIONS_SECRET');

  // parseArgs allows only a UUID. Check auth.users before even looking it up at
  // RevenueCat: the legacy reconcile route would accept a household UUID too.
  async function stored(): Promise<boolean> {
    const rows = await deps.query(`select exists (
      select 1 from public.user_entitlements e where e.user_id = u.id
        and e.kind = 'premium' and e.source = 'promotional'
        and (e.expires_at is null or e.expires_at >= '${testerGrantEnd.toISOString()}'::timestamptz)
    ) as stored from auth.users u
    where u.id = '${appUserId}'::uuid and u.deleted_at is null`).catch(() => {
      // The Management API's error body can include the SQL and the account id.
      throw new Error('Supabase account check failed');
    });
    if (rows.length === 0) throw new Error('No matching Supabase Auth account');
    const row = rows[0] as { stored?: unknown } | null;
    if (typeof row?.stored !== 'boolean') throw new Error('Unexpected Supabase account response');
    return row.stored;
  }

  const saved = await stored();
  const current = await fetchPromotional(deps.key, appUserId, deps.fetch, new Date());
  const step = stepFor(current, saved);
  if (step === 'done') return 'Lifetime Premium already granted and stored. No changes.';
  if (!apply) {
    return step === 'grant'
      ? 'Preview: would grant Premium until 2100-01-01 and sync to Supabase.'
      : 'Preview: already granted at RevenueCat. Would sync to Supabase.';
  }
  if (step === 'grant') await grantEntitlement(deps.key, appUserId, deps.fetch);
  const { status, body } = await reconcile(appUserId, deps.sync, deps.fetch);
  if (!reconciled(status, body).stored || !await stored()) {
    throw new Error(
      `RevenueCat granted Premium but Supabase sync was not verified (HTTP ${status}). Retry with Apply.`,
    );
  }
  return 'Lifetime Premium verified in Supabase.';
}

if (import.meta.main) {
  try {
    const ref = required('SUPABASE_PROJECT_REF');
    const url = reconcileUrl((name) => name === 'SUPABASE_PROJECT_REF' ? ref : undefined);
    console.log(
      await grantPremium(Deno.args, {
        query: managementApi(ref, required('SUPABASE_ACCESS_TOKEN')),
        key: {
          projectId: required('REVENUECAT_PROJECT_ID'),
          secretKey: required('REVENUECAT_SECRET_KEY'),
        },
        fetch,
        sync: { url, secret: Deno.env.get('REVENUECAT_DELETIONS_SECRET') ?? '' },
      }),
    );
  } catch (error) {
    console.error(error instanceof Error ? error.message : 'Premium grant failed');
    Deno.exit(1);
  }
}
