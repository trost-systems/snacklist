import { strict as assert } from 'node:assert';
import { randomBytes } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import process from 'node:process';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';
import { GET as login } from '../api/login.js';
import { GET as callback } from '../api/callback.js';
import { appId, origin, owner } from '../lib/github.mjs';
import { notices, singleReview } from '../lib/notify.mjs';
import { checkBody } from '../lib/pulls.mjs';
import { readReview, reviewHash } from '../public/review-link.js';

const row = { number: 42, head: 'a'.repeat(40) };
const hash = '#pr-42-' + row.head;
const invalid = ['#pr-042-' + row.head, '#pr-0-' + row.head, '#pr-9007199254740992-' + row.head,
  hash.slice(0, -1), hash + '-approve', hash + '?action=approve', '//other.invalid/', '#confirm', '#pr-42-<script>'];

test('only canonical PR numbers and complete commit hashes can select a review', () => {
  assert.equal(reviewHash(row), hash);
  assert.deepEqual(readReview(hash), row);
  for (const input of invalid) assert.equal(readReview(input), undefined);
  for (const input of [null, {}, { ...row, number: '42' }, { ...row, head: [row.head] }]) {
    assert.equal(reviewHash(input), '');
  }
  const check = checkBody({ ...row, status: 'pending', identity: 'fixture' });
  assert.equal(check.details_url, origin + '/' + hash);
  assert.equal(check.conclusion, 'action_required');
});

test('a single PR alert targets its revision, while batches and publication alerts open the inbox', () => {
  const pull = { ...row, type: 'push', title: 'Never include this' };
  const other = { ...pull, number: 43 };
  const [one] = notices([pull]);
  assert.equal(one.review, hash);
  assert.doesNotMatch(JSON.stringify(one), /Never include this/);
  assert.equal(singleReview([{ ...pull, type: 'fallback' }]), hash);
  assert.equal(singleReview([pull, other]), '');
  assert.equal(singleReview([{ ...pull, publication: true }]), '');
  assert.equal(notices([pull, other])[0].review, undefined);
  assert.equal(notices([pull, { type: 'push' }])[0].review, undefined);
  assert.equal(notices([{ ...pull, publication: true }])[0].review, undefined);
});

test('a notification click only opens a local inbox path, including for earlier alerts', async () => {
  const handlers = {};
  const opened = [];
  let data;
  const self = {
    addEventListener(type, handler) { handlers[type] = handler; },
    registration: { showNotification(_title, options) { data = options.data; } },
    clients: { openWindow(path) { opened.push(path); } },
  };
  runInNewContext(await readFile(new URL('../public/sw.js', import.meta.url), 'utf8'), { self });
  for (const review of [hash, undefined, '//other.invalid/', { url: '/api/login' }]) {
    handlers.push({ data: { json: () => ({ review }) }, waitUntil() {} });
    handlers.notificationclick({ notification: { data, close() {} }, waitUntil() {} });
  }
  assert.deepEqual(opened, ['/' + hash, '/', '/', '/']);
  for (const rolloutJob of ['87654', '0', '87654&return=other', '87654#fragment', '../', '9999999999999999', true]) {
    handlers.push({ data: { json: () => ({ rolloutJob }) }, waitUntil() {} });
    handlers.notificationclick({ notification: { data, close() {} }, waitUntil() {} });
  }
  assert.deepEqual(opened.slice(4), ['/api/inbox?githubRollout=87654', '/', '/', '/', '/', '/', '/']);
});

test('GitHub sign-in restores only the validated review on the fixed inbox origin', async t => {
  process.env.GUARD_GITHUB = JSON.stringify({ id: appId, client_id: 'fixture' });
  process.env.GUARD_KEYS = JSON.stringify({ key: randomBytes(32).toString('base64url') });
  const redirect = origin + '/api/callback';
  let user = owner;
  t.mock.method(globalThis, 'fetch', (url, options) => {
    if (url === 'https://github.com/login/oauth/access_token') {
      assert.equal(options.body.get('redirect_uri'), redirect);
      return Promise.resolve(Response.json({ access_token: 'fixture' }));
    }
    assert.equal(url, 'https://api.github.com/user');
    return Promise.resolve(Response.json({ id: user }));
  });
  for (const review of [hash, '', ...invalid]) {
    const start = await login(new Request(origin + '/api/login?' + new URLSearchParams({ review })));
    const github = new URL(start.headers.get('location'));
    assert.equal(github.searchParams.get('redirect_uri'), redirect);
    assert(!github.href.includes(row.head));
    const cookie = start.headers.get('set-cookie').split(';')[0];
    const finish = state => callback(new Request(redirect + '?code=fixture&state=' + state, { headers: { cookie } }));
    const state = github.searchParams.get('state');
    assert.equal((await finish('wrong')).status, 403);
    user = owner + 1;
    assert.equal((await finish(state)).status, 403);
    user = owner;
    const result = await finish(state);
    assert.equal(result.status, 303);
    assert.equal(result.headers.get('location'), origin + '/' + (review === hash ? hash : ''));
  }
});
