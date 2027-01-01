import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import { runInNewContext } from 'node:vm';
import { buildSite, serve } from './helpers.mjs';
import { campaignTags, campaignLink, STORE_URLS } from '../public/store-links.js';
import { analyticsConfig } from '../config/analytics.mjs';

const host = 'https://eu.i.posthog.com';
const env = { POSTHOG_HOST: host, POSTHOG_PROJECT_API_KEY: 'phc_fixture' };
const csp = "default-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'; object-src 'none'; connect-src 'self' https://eu.i.posthog.com";
const tags = { 'utm_source': 'x', 'utm_medium': 'organic', 'utm_campaign': 'founder', 'utm_content': 'w1-founder-x-1' };
const query = new URLSearchParams(tags).toString();
const enabled = buildSite({ env });

test('only a valid key and the exact EU host enable scripts under the static CSP', async () => {
  for (const bad of [{}, { POSTHOG_HOST: host }, { POSTHOG_PROJECT_API_KEY: 'phc_fixture' },
    { ...env, POSTHOG_HOST: host + '/' }, { ...env, POSTHOG_PROJECT_API_KEY: 'phc_bad"' }]) {
    assert.equal(analyticsConfig(bad), null);
  }
  const off = buildSite({ env: { POSTHOG_HOST: host } });
  assert.doesNotMatch(off.page('/en').toString(), /analytics\.js|posthog|phc_fixture/i);
  assert.equal(existsSync(join(off.outDir, 'analytics.js')), false);
  assert.match(enabled.page('/en').toString(), /src="\/analytics.js"/);
  for (const site of [off, enabled]) {
    const res = (await serve(site.outDir, ['/en']))['/en'];
    assert.equal(res.headers['content-security-policy'], csp);
    assert.equal(res.headers['referrer-policy'], 'no-referrer');
  }
});

test('the analytics module resolves the served store-links module', async () => {
  const files = await serve(enabled.outDir, ['/analytics.js', '/store-links.js']);
  for (const file of Object.values(files)) {
    assert.equal(file.status, 200);
    assert.match(file.headers['content-type'], /^text\/javascript/);
  }
  assert.match(files['/analytics.js'].body, /^import .* from '\.\/store-links\.js';/m);
  const links = await import(join(enabled.outDir, 'store-links.js'));
  assert.deepEqual(links.campaignTags(query), tags);
  assert.deepEqual(links.STORE_URLS, STORE_URLS);
});

// Execute the actual generated SDK and client, substituting only the module import.
function visit(search, doNotTrack = '0') {
  const calls = [];
  const listeners = {};
  const storage = [];
  const document = {
    referrer: 'https://private.example/?secret',
    addEventListener(name, fn, capture) { assert.equal(capture, true); listeners[name] = fn; },
  };
  const navigator = {
    doNotTrack, userAgent: 'Mozilla/5.0 (Android)',
  };
  const location = new URL('https://snacklist.app/en?' + search + '&private=secret#secret');
  const window = { document, location, navigator, btoa, TextEncoder, FormData, File, Blob, URL, URLSearchParams, campaignTags, console,
    STORE_URLS, crypto: globalThis.crypto, performance, setTimeout() {}, clearTimeout, setInterval() {}, clearInterval };
  window.fetch = (url, options) => {
    calls.push({ url, options });
    return Promise.resolve();
  };
  window.window = window;
  window.self = window;
  for (const [target, prop] of [[window, 'localStorage'], [window, 'sessionStorage'], [document, 'cookie']]) {
    Object.defineProperty(target, prop, { get() { storage.push(prop); return undefined; }, set() { storage.push(prop); } });
  }
  const src = readFileSync(join(enabled.outDir, 'analytics.js'), 'utf8');
  runInNewContext(src.replace(/^import .*$/m, '"use strict";'), window);
  return {
    storage, calls,
    click(href) { listeners.click({ type: 'click', target: { closest: () => ({ href }) } }); },
    events() {
      return calls.map(({ url, options }) => {
        assert.equal(url, host + '/e/');
        assert.equal(options.method, 'POST');
        assert.equal(options.mode, 'cors');
        assert.equal(options.credentials, 'omit');
        assert.equal(options.keepalive, true);
        assert.equal(options.referrerPolicy, 'no-referrer');
        assert.equal(options.headers['Content-Type'], 'text/plain');
        const payload = options.body;
        assert.doesNotMatch(payload, /secret|referr|initial_|\$set/);
        const { batch } = JSON.parse(payload);
        assert.equal(batch.length, 1);
        return batch[0];
      });
    },
  };
}

test('real SDK sends only approved fields via credentialless fetch, without touching browser storage', () => {
  const page = visit(query + '&utm_term=secret');
  page.click(campaignLink(STORE_URLS.appStore, query));
  page.click(campaignLink(STORE_URLS.googlePlay, query));
  page.click('https://snacklist.app/get');
  page.click('https://play.google.com/store/apps/details?id=other');
  const events = page.events();
  assert.deepEqual(events.map((e) => e.event), ['$pageview', 'store_click', 'store_click', 'store_click']);
  assert.deepEqual(page.storage, []);
  const id = events[0].properties.distinct_id;
  assert.ok(id);
  const base = { token: env.POSTHOG_PROJECT_API_KEY, 'distinct_id': id, '$process_person_profile': false, '$current_url': 'https://snacklist.app/en' };
  assert.deepEqual(events[0].properties, { ...base, ...tags });
  for (const [i, store] of ['apple', 'google', 'google'].entries()) {
    assert.deepEqual(events[i + 1].properties, { ...base, store, slot: tags.utm_content });
  }
  assert.equal(visit(query, '1').calls.length, 0);
  assert.notEqual(visit(query).events()[0].properties.distinct_id, id);
});

test('reject unlisted, duplicate and mismatched tags as a unit', () => {
  for (const search of [query.replace('w1-', 'w7-'), query + '&utm_source=x', query.replace('source=x', 'source=linkedin'),
    query.replace('campaign=founder', 'campaign=brand'), query.replace('organic', 'paid'), '']) {
    const page = visit(search);
    page.click(STORE_URLS.appStore);
    const events = page.events();
    assert.doesNotMatch(JSON.stringify(events), /utm_|secret/);
    assert.equal(events[1].properties.slot, null);
  }
});
