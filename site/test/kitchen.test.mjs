import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { parse } from 'node-html-parser';
import { kitchen, kitchenCopy } from '../kitchen.mjs';

for (const locale of ['de', 'en']) {
  test(`kitchen renders a localized static example for ${locale}`, () => {
    const doc = parse(kitchen(locale));
    assert.equal(doc.querySelectorAll('#example').length, 1);
    assert.equal(doc.querySelector('.kitchen-result').hasAttribute('hidden'), false);
    assert.equal(doc.querySelector('.pair').hasAttribute('hidden'), true);
    for (const el of doc.querySelectorAll('[data-kitchen-copy]')) {
      const key = el.getAttribute('data-kitchen-copy');
      assert.equal(el.text.trim(), kitchenCopy[key][locale], key);
    }
    const config = JSON.parse(doc.querySelector('#example').getAttribute('data-kitchen'));
    assert.equal(config.initial, locale);
    assert.equal(Object.keys(config.groceries).length, Object.keys(config.images).length);
    for (const url of [...Object.values(config.images), ...Object.values(config.art)]) {
      assert.match(url, /^\/(?:kitchen|market)\/[a-zA-Z]+\.svg$/);
      assert(existsSync(new URL('../public' + url, import.meta.url)), url);
    }
    assert.equal(doc.querySelector('form').getAttribute('method'), 'dialog');
    assert(!kitchen(locale).includes('<script'));
    assert.equal(config.copy.example, kitchenCopy.example[locale]);
    assert(!Object.values(config.copy).includes(kitchenCopy.example[locale === 'de' ? 'en' : 'de']));
  });
}

test('demo scripts use local assets and do not send the text away', () => {
  const js = readFileSync(new URL('../public/kitchen.js', import.meta.url), 'utf8');
  assert.doesNotMatch(js, /\b(fetch|sendBeacon|XMLHttpRequest|localStorage|sessionStorage)\b/);
});
