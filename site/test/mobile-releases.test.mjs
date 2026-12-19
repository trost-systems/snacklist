import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { mobileReleases } from '../mobile-releases.mjs';

test('only public releases live on all three platforms start a grace period', () => {
  const versions = [{ build: 1701, version: '1.0.4', date: '2026-12-17' }];
  const a = { ...versions[0], channel: 'public', stores: { 'app_store': true, play: true, web: true } };
  const b = { ...a, build: 1702 };
  const releases = [a, { ...b, channel: 'internal' },
    ...Object.keys(b.stores).map(key => ({ ...b, stores: { ...b.stores, [key]: false } }))];
  for (const paused of [true, false]) {
    assert.deepEqual(mobileReleases({ releases }, paused), { schema: 1, paused, versions });
  }
});
