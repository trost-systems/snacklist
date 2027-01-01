import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import process from 'node:process';
import { readVercel } from '../agent.mjs';
import { GET } from '../api/get.mjs';
import middleware, { config } from '../middleware.js';
import { STORE_URLS } from '../public/store-links.js';
import { buildSite, serve } from './helpers.mjs';

const slot = 'w1-founder-linkedin-1';
const tags = '?utm_source=linkedin&utm_medium=organic&utm_campaign=founder&utm_content=' + slot;
const host = 'https://eu.i.posthog.com';
const key = 'phc_' + 'fixture-only';
const apple = STORE_URLS.appStore + '?pt=128982820&ct=w1founderlinkedin1&mt=8';
const google = STORE_URLS.googlePlay + '&referrer=' + encodeURIComponent(tags.slice(1));

function mockCapture(t, respond = () => new Response('ok')) {
  const previous = process.env;
  process.env = { ...previous, POSTHOG_PROJECT_API_KEY: key, POSTHOG_HOST: host };
  t.after(() => { process.env = previous; });
  return t.mock.method(globalThis, 'fetch', respond).mock;
}

function request(path, ua = 'iPhone private') {
  return new Request('https://snacklist.app' + path, { headers: {
    'user-agent': ua, cookie: 'secret=private', referer: 'https://private.example/',
    'x-forwarded-for': '192.0.2.1', 'x-real-ip': '192.0.2.1', 'x-custom': 'private',
  } });
}

function captures(mock) {
  return mock.calls.map((call) => {
    const [url, options] = call.arguments;
    assert.equal(url, host + '/i/v0/e/');
    assert.equal(options.method, 'POST');
    assert.equal(options.redirect, 'error');
    assert.deepEqual(options.headers, { 'Content-Type': 'application/json', 'User-Agent': 'snacklist-site/1.0' });
    return JSON.parse(options.body);
  });
}

function expected(event, fields) {
  return { api_key: key, distinct_id: 'snacklist-site', event,
    properties: { slot, ...fields, $process_person_profile: false, $ip: null, $geoip_disable: true } };
}

function assertNext(response) {
  assert.equal(response.headers.get('x-middleware-next'), '1');
  assert.equal(response.body, null);
}

function assertStatic(response, outDir, file) {
  assert.equal(response.status, 200);
  assert.equal(response.headers['x-middleware-next'], undefined);
  assert.equal(response.body, readFileSync(join(outDir, file), 'utf8'));
}

test('count only tagged landing GETs and preserve static HTML, headers and Markdown twins', async (t) => {
  const mock = mockCapture(t);
  assert.equal(readVercel().ignoreCommand, 'node scripts/supabase-gate.mjs');
  assert.equal(config.runtime, 'nodejs');
  assert.deepEqual(config.matcher, ['/de', '/en', '/go/:path*']);
  const { outDir } = buildSite();
  for (const page of ['de', 'en']) {
    for (const path of ['/' + page, '/' + page + '.md']) {
      const responses = await serve(outDir, [path, path + tags]);
      const plain = responses[path];
      const tagged = responses[path + tags];
      const file = page + (path.endsWith('.md') ? '.md' : '.html');
      assertStatic(plain, outDir, file);
      assertStatic(tagged, outDir, file);
      for (const name of Object.keys(plain.headers).filter((h) => h !== 'date')) {
        assert.equal(tagged.headers[name], plain.headers[name], name);
      }
    }
  }
  assertNext(await middleware(new Request(request('/de' + tags), { method: 'HEAD' })));
  assertNext(await middleware(request('/en/privacy' + tags)));
  assert.deepEqual(captures(mock), ['de', 'en'].map((page) => expected('site_visit', { page })));
});

test('missing, duplicate, inconsistent and unplanned tags send nothing', async (t) => {
  const mock = mockCapture(t);
  for (const search of ['', '?utm_content=' + slot, tags.replace('organic', 'paid'), tags.replace('linkedin', 'x'),
    tags.replace('founder', 'brand'), tags + '-extra', ...tags.slice(1).split('&').map((field) => tags + '&' + field)]) {
    assertNext(await middleware(request('/de' + search)));
    assert.equal((await GET(request('/get' + search))).headers.get('location'), STORE_URLS.appStore);
  }
  assert.equal(mock.callCount(), 0);
});

test('mobile /get and badges each count once with fixed destinations and no visitor data', async (t) => {
  const mock = mockCapture(t);
  for (const [ua, store, location] of [['iPhone', 'apple', apple], ['Android', 'google', google]]) {
    for (const response of [await GET(request('/get' + tags + '&secret=private', ua)),
      await middleware(request('/go/' + store + '?slot=' + slot + '&url=https://evil.example'))]) {
      assert.equal(response.status, 302);
      assert.equal(response.headers.get('location'), location);
      assert.equal(response.headers.get('cache-control'), 'no-store');
    }
  }
  assert.equal((await GET(request('/get' + tags, 'desktop'))).headers.get('location'), '/de');
  for (const path of ['/go/other?slot=' + slot, '/go/https://evil.example?slot=' + slot, '/go/apple',
    '/go/google?slot=bad', '/go/apple?slot=' + slot + '&slot=' + slot]) {
    const response = await middleware(request(path));
    assert.equal(response.status, 404);
    assert.equal(response.headers.has('location'), false);
  }
  assert.deepEqual(captures(mock), ['apple', 'apple', 'google', 'google'].map((store) => expected('store_click', { store })));
});

test('disabled or invalid runtime configuration fails closed', async (t) => {
  const mock = mockCapture(t);
  const { outDir } = buildSite();
  const path = '/en' + tags;
  for (const [token, endpoint] of [['', host], ['phc_', host], ['invalid', host], [key, ''], [key, host + '/'], [key, host + '.evil.example']]) {
    process.env.POSTHOG_PROJECT_API_KEY = token;
    process.env.POSTHOG_HOST = endpoint;
    assertStatic((await serve(outDir, [path]))[path], outDir, 'en.html');
    assert.equal((await GET(request('/get' + tags))).headers.get('location'), apple);
  }
  assert.equal(mock.callCount(), 0);
});

test('network failure, HTTP error and timeout preserve navigation', async (t) => {
  let signal;
  const mock = mockCapture(t, (_url, options) => {
    if (mock.callCount() === 0) throw new Error('offline');
    if (mock.callCount() === 1) return new Response(null, { status: 500 });
    signal = options.signal;
    return new Promise((_, reject) => signal.addEventListener('abort', () => reject(signal.reason)));
  });
  const { outDir } = buildSite();
  const landing = '/en' + tags;
  assertStatic((await serve(outDir, [landing]))[landing], outDir, 'en.html');
  assert.equal((await GET(request('/get' + tags))).headers.get('location'), apple);
  const path = '/go/google?slot=' + slot;
  assert.equal((await serve(outDir, [path]))[path].headers.location, google);
  assert.equal(signal.aborted, true);
});
