import { test } from 'node:test';
import assert from 'node:assert/strict';
import { campaignLink, STORE_URLS, tagStoreBadges } from '../public/store-links.js';
import { buildSite } from './helpers.mjs';

const { appStore, googlePlay } = STORE_URLS;
const tags = 'utm_source=linkedin&utm_medium=organic&utm_campaign=founder&utm_content=Day_1-a';

test('both download blocks pass only campaign fields to the stores', () => {
  const site = buildSite();
  const search = '?' + tags + '&pt=123&mt=1&email=private';
  for (const locale of ['de', 'en']) {
    const page = site.page('/' + locale);
    const badges = page.querySelectorAll('a.store-badge');
    const links = () => badges.map((a) => a.getAttribute('href'));
    assert.deepEqual(links(), [appStore, googlePlay, appStore, googlePlay]);
    tagStoreBadges(page, search);
    const apple = appStore + '?pt=128982820&ct=linkedin-founder-Day_1-a&mt=8';
    const play = googlePlay + '&referrer=' + encodeURIComponent(tags);
    assert.deepEqual(links(), [apple, play, apple, play]);
  }
});

test('only the Apple token is limited to 40 characters', () => {
  const search = tags.replace('Day_1-a', 'a'.repeat(32));
  assert.equal(campaignLink(appStore, search), appStore + '?pt=128982820&ct=linkedin-founder-' + 'a'.repeat(23) + '&mt=8');
  assert.equal(campaignLink(googlePlay, search), googlePlay + '&referrer=' + encodeURIComponent(search));
});

test('other destinations and missing, duplicate or unsafe tags leave links untouched', () => {
  for (const href of [appStore + '0', googlePlay + '.other', 'https://example.org/?next=' + appStore]) {
    assert.equal(campaignLink(href, tags), href);
  }
  for (const search of ['', '?utm_source=x', tags + '&utm_source=x', tags.replace('organic', 'paid'),
    tags.replace('linkedin', 'other'), tags.replace('founder', 'other'),
    ...['', 'a'.repeat(33), 'a%40example.org', 'a%26pt%3D1', 'a+b', 'a%0A'].map((value) => tags.replace('Day_1-a', value))]) {
    for (const href of [appStore, googlePlay]) assert.equal(campaignLink(href, search), href, search);
  }
});
