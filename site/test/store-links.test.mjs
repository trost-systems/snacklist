import { test } from 'node:test';
import assert from 'node:assert/strict';
import { campaignLink, POST_SLOTS, STORE_URLS, tagStoreBadges } from '../public/store-links.js';
import { buildSite } from './helpers.mjs';

const { appStore, googlePlay } = STORE_URLS;
const tags = 'utm_source=linkedin&utm_medium=organic&utm_campaign=founder&utm_content=w1-founder-linkedin-1';

test('both download blocks pass only campaign fields to the stores', () => {
  const site = buildSite();
  const search = '?' + tags + '&pt=123&mt=1&email=private';
  for (const locale of ['de', 'en']) {
    const page = site.page('/' + locale);
    const badges = page.querySelectorAll('a.store-badge');
    const links = () => badges.map((a) => a.getAttribute('href'));
    assert.deepEqual(links(), [appStore, googlePlay, appStore, googlePlay]);
    tagStoreBadges(page, search);
    const apple = appStore + '?pt=128982820&ct=w1founderlinkedin1&mt=8';
    const play = googlePlay + '&referrer=' + encodeURIComponent(tags);
    assert.deepEqual(links(), [apple, play, apple, play]);
  }
});

test('all nine planned slots reach both stores with distinct Apple alphanumeric tokens of at most 30 characters', () => {
  const tokens = new Set();
  for (const slot of POST_SLOTS) {
    const [, campaign, source] = slot.split('-');
    const search = `utm_source=${source}&utm_medium=organic&utm_campaign=${campaign}&utm_content=${slot}`;
    const token = new URL(campaignLink(appStore, search)).searchParams.get('ct');
    assert.equal(token, slot.replaceAll('-', ''));
    assert.match(token, /^[A-Za-z0-9]+$/);
    assert.ok(token.length <= 30);
    tokens.add(token);
    assert.equal(campaignLink(googlePlay, search), googlePlay + '&referrer=' + encodeURIComponent(search));
  }
  assert.equal(tokens.size, 9);
});

test('a source or campaign that disagrees with the slot leaves both links untouched', () => {
  for (const search of [tags.replace('utm_source=linkedin', 'utm_source=x'), tags.replace('utm_campaign=founder', 'utm_campaign=brand')]) {
    for (const href of [appStore, googlePlay]) assert.equal(campaignLink(href, search), href, search);
  }
});

test('other destinations and missing, duplicate or unsafe tags leave links untouched', () => {
  for (const href of [appStore + '0', googlePlay + '.other', 'https://example.org/?next=' + appStore]) {
    assert.equal(campaignLink(href, tags), href);
  }
  for (const search of ['', '?utm_source=x', tags + '&utm_source=x', tags.replace('organic', 'paid'),
    tags.replace('linkedin', 'other'), tags.replace('founder', 'other'),
    ...['MaxMustermann', '0491701234567', 'unknown', 'user_12345', 'w1-founder-linkedin-1-extra',
      '', 'a'.repeat(33), 'a%40example.org', 'a%26pt%3D1', 'a+b', 'a%0A'].map((value) => tags.replace('w1-founder-linkedin-1', value))]) {
    for (const href of [appStore, googlePlay]) assert.equal(campaignLink(href, search), href, search);
  }
});
