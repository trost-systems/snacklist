import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { premiumReadiness } from './premium-readiness.mjs';

const env = { SUPABASE_PROJECT_REF: 'jdwqrallbpdbshrdhenk', SUPABASE_ACCESS_TOKEN: 'test' };
const response = body => ({ ok: true, json: () => Promise.resolve(body) });
test('promotion requires a configured backend and an enabled Premium offer', async () => {
  const check = (status, rows) => premiumReadiness(env, url => Promise.resolve(response(url.includes('/functions/') ? status : rows)));
  await check({ configured: true, api_configured: true }, [{ enabled: true }]);
  for (const status of [{ configured: false }, {}, { configured: 'true' }, { configured: true }, { configured: true, api_configured: false }, { configured: true, api_configured: 'true' }]) await assert.rejects(check(status, [{ enabled: true }]));
  for (const rows of [[], [{ enabled: false }], [{ enabled: null }], [{ enabled: true }, { enabled: true }]]) {
    await assert.rejects(check({ configured: true, api_configured: true }, rows));
  }
  await assert.rejects(premiumReadiness(env, () => Promise.resolve({ ok: false })));
});
