import { assertEquals, assertRejects, assertStringIncludes } from 'jsr:@std/assert@^1';
import { grantPremium } from './grant-premium.ts';

const id = 'eb021cef-9284-4e67-91a8-2c63780db5ae';
const apply = [id, '--apply'];

function fixture(existing = false, saved = false) {
  const calls: string[] = [];
  const sync = { url: 'https://example.test/reconcile', secret: 'test-secret' };
  const state = { exists: true, saved, persist: true, outcome: 'unchanged' };
  const deps = {
    key: { secretKey: 'sk_test', projectId: 'test' },
    sync,
    query(sql: string) {
      calls.push('account');
      assertStringIncludes(sql, `u.id = '${id}'::uuid`);
      assertStringIncludes(sql, 'u.deleted_at is null');
      return Promise.resolve(state.exists ? [{ stored: state.saved }] : []);
    },
    fetch(url: string, init?: RequestInit) {
      if (url === sync.url) {
        calls.push('sync');
        assertEquals(new Headers(init?.headers).get('x-deletions-secret'), sync.secret);
        assertEquals(JSON.parse(String(init?.body)), { householdId: id });
        state.saved = state.persist;
        return Promise.resolve(Response.json({ status: state.outcome }));
      }
      assertStringIncludes(url, `/customers/${id}/`);
      if (url.endsWith('/actions/grant_entitlement')) {
        calls.push('grant');
        return Promise.resolve(Response.json({}));
      }
      calls.push('read');
      assertEquals(init?.method ?? 'GET', 'GET');
      const promo = {
        store: 'promotional',
        gives_access: true,
        ends_at: Date.UTC(2100, 0, 1),
        entitlements: { items: [{ lookup_key: 'premium' }] },
      };
      return Promise.resolve(Response.json({ items: existing ? [promo] : [] }));
    },
  };
  return { calls, deps, state };
}

Deno.test('preview checks the user and reads RevenueCat without writing or printing the UUID', async () => {
  const { calls, deps } = fixture();
  deps.sync.secret = '';
  const message = await grantPremium([id.toUpperCase()], deps);
  assertStringIncludes(message, 'Preview');
  assertEquals(message.includes(id), false);
  assertEquals(calls, ['account', 'read']);
});

Deno.test('bad input, missing secrets and unknown accounts cannot create a customer', async () => {
  const { calls, deps, state } = fixture();
  await assertRejects(() => grantPremium(["' or true --", '--apply'], deps), Error, 'uuid');
  await assertRejects(() => grantPremium([id, 'true'], deps), Error, 'usage');
  state.exists = false;
  await assertRejects(() => grantPremium(apply, deps), Error, 'No matching');
  deps.sync.secret = '';
  await assertRejects(() => grantPremium(apply, deps), Error, 'REVENUECAT_DELETIONS_SECRET');
  assertEquals(calls, ['account']);
});

Deno.test('apply grants once, reconciles and verifies the row even on HTTP 200 unchanged', async () => {
  const { calls, deps } = fixture();
  assertStringIncludes(await grantPremium(apply, deps), 'verified');
  assertEquals(calls, ['account', 'read', 'grant', 'sync', 'account']);
});

Deno.test('a retry only repairs a missing row, then does nothing', async () => {
  const { calls, deps } = fixture(true);
  await grantPremium(apply, deps);
  await grantPremium(apply, deps);
  assertEquals(calls, ['account', 'read', 'sync', 'account', 'account', 'read']);
});

Deno.test('a missing account or absent grant after sync fails the run', async () => {
  const { state, deps } = fixture(true);
  state.persist = false;
  await assertRejects(() => grantPremium(apply, deps), Error, 'not verified');
  state.outcome = 'no_user';
  state.persist = true;
  await assertRejects(() => grantPremium(apply, deps), Error, 'not verified');
});

Deno.test('Supabase errors do not echo the query into public logs', async () => {
  const { deps } = fixture();
  const error = await assertRejects(() =>
    grantPremium(apply, {
      ...deps,
      query: (sql) => Promise.reject(new Error(sql)),
    }), Error);
  assertEquals(error.message, 'Supabase account check failed');
});
