import process from 'node:process';
import { pathToFileURL } from 'node:url';

// Read the service-only switch through the Management API; never expose its credential to the app.
export async function premiumReadiness(env, request = fetch) {
  const project = 'jdwqrallbpdbshrdhenk';
  if (env.SUPABASE_PROJECT_REF !== project || !env.SUPABASE_ACCESS_TOKEN) throw new Error('Missing production access');
  const options = { redirect: 'error', signal: AbortSignal.timeout(20000) };
  const status = await request(`https://${project}.supabase.co/functions/v1/purchases`, options);
  const readiness = status.ok ? await status.json() : null;
  if (readiness?.configured !== true || readiness?.api_configured !== true) throw new Error('RevenueCat backend is not configured');
  const response = await request(`https://api.supabase.com/v1/projects/${project}/database/query/read-only`, {
    ...options, method: 'POST', headers: { Authorization: 'Bearer ' + env.SUPABASE_ACCESS_TOKEN, 'Content-Type': 'application/json' },
    body: JSON.stringify({ query: "select enabled from public.app_switches where key = 'premium_offer'" }),
  });
  if (!response.ok) throw new Error('Premium switch unavailable');
  const rows = await response.json();
  if (!Array.isArray(rows) || rows.length !== 1 || rows[0]?.enabled !== true) throw new Error('Premium offer is not enabled');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await premiumReadiness(process.env);
