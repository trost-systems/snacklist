import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { POST_SLOTS } from '../public/store-links.js';

test('Android attribution matches the site (run node site/scripts/generate-post-slots.mjs)', () => {
  const dart = readFileSync(new URL('../../app/lib/analytics/post_slots.dart', import.meta.url), 'utf8');
  assert.deepEqual(Array.from(dart.matchAll(/'([^']+)'/g), (match) => match[1]), POST_SLOTS);
});
