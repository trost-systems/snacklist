// snacklist.app/app: one temporary redirect per device, and the download card's one QR code of that URL.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { request } from 'node:http';
import { readFileSync } from 'node:fs';
import jsQR from 'jsqr';
import { APP_LINK, STORE_URLS, WEB_APP_URL } from '../config/stores.mjs';
import { matchesHas, matchesSource, startPreview } from '../scripts/preview.mjs';
import { buildSite, htmlRoutes } from './helpers.mjs';

const config = JSON.parse(readFileSync(new URL('../vercel.json', import.meta.url), 'utf8'));

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1';
const IPAD = 'Mozilla/5.0 (iPad; CPU OS 17_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.6 Mobile/15E148 Safari/604.1';
const IPOD = 'Mozilla/5.0 (iPod touch; CPU iPhone OS 15_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/15.0 Mobile/15E148 Safari/604.1';
const ANDROID = 'Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36';
const CHROME = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const FIREFOX = 'Mozilla/5.0 (X11; Linux x86_64; rv:133.0) Gecko/20100101 Firefox/133.0';
const SAFARI = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Safari/605.1.15';

// The first vercel.json redirect whose source and `has` match, the way scripts/preview.mjs serves them.
function redirectFor(path, headers) {
  const req = { headers };
  return config.redirects.find((rule) => matchesSource(rule.source, path) && matchesHas(req, rule.has)) ?? null;
}

test('/app is free of pages and rewrites, and its three redirects are temporary and in device order', () => {
  assert.equal(new URL(APP_LINK).pathname, '/app');
  assert.equal(APP_LINK, 'https://snacklist.app/app');
  const rules = config.redirects.filter((rule) => rule.source === '/app');
  assert.equal(rules.length, 3);
  const at = config.redirects.indexOf(rules[0]);
  assert.deepEqual(config.redirects.slice(at, at + 3), rules, 'the three rules are consecutive');
  assert.ok(at > 1, 'the hummlist.com host redirects stay first');
  assert.deepEqual(rules.map((rule) => rule.destination), [STORE_URLS.appStore, STORE_URLS.googlePlay, WEB_APP_URL]);
  assert.deepEqual(rules.map((rule) => rule.permanent), [false, false, false]);
  for (const rule of rules) assert.ok(rule.statusCode === undefined || rule.statusCode === 302 || rule.statusCode === 307, 'not a permanent status');
  assert.deepEqual(rules[0].has, [{ type: 'header', key: 'user-agent', value: '.*\\b(iPhone|iPad|iPod)\\b.*' }]);
  assert.deepEqual(rules[1].has, [{ type: 'header', key: 'user-agent', value: '.*\\bAndroid\\b.*' }]);
  assert.equal(rules[2].has, undefined, 'the catch-all has no condition');
  assert.ok(!config.rewrites.some((rule) => rule.source === '/app'));
  assert.ok(!htmlRoutes(buildSite().outDir).includes('/app'));
});

test('/app sends each sample user agent to its store, and a desktop to the web app', () => {
  const cases = [
    [IPHONE, STORE_URLS.appStore],
    [IPAD, STORE_URLS.appStore],
    [IPOD, STORE_URLS.appStore],
    [ANDROID, STORE_URLS.googlePlay],
    [CHROME, WEB_APP_URL],
    [FIREFOX, WEB_APP_URL],
    [SAFARI, WEB_APP_URL],
  ];
  for (const [ua, want] of cases) {
    const rule = redirectFor('/app', { host: 'snacklist.app', 'user-agent': ua });
    assert.equal(rule.destination, want, ua);
    assert.equal(rule.permanent, false, ua);
  }
  const hummlist = redirectFor('/app', { host: 'hummlist.com', 'user-agent': IPHONE });
  assert.equal(hummlist.destination, 'https://snacklist.app/$1');
  assert.equal(hummlist.permanent, true, 'the host redirect still wins on hummlist.com');
});

test('the preview answers /app with 307 and no cookie', async () => {
  const { outDir } = buildSite();
  const server = await startPreview({ dir: outDir, port: 0 });
  const port = server.address().port;
  const ask = (ua) => new Promise((resolve, reject) => {
    const req = request({ hostname: '127.0.0.1', port, path: '/app', headers: { host: 'snacklist.app', 'user-agent': ua } }, (res) => {
      res.resume();
      res.on('end', () => resolve({ status: res.statusCode, location: res.headers.location, cookie: res.headers['set-cookie'] ?? null }));
    });
    req.on('error', reject);
    req.end();
  });
  try {
    for (const [ua, want] of [[IPHONE, STORE_URLS.appStore], [ANDROID, STORE_URLS.googlePlay], [SAFARI, WEB_APP_URL], [CHROME, WEB_APP_URL], [FIREFOX, WEB_APP_URL]]) {
      const res = await ask(ua);
      assert.deepEqual([res.status, res.location, res.cookie], [307, want, null], ua);
    }
  } finally {
    server.close();
  }
});

function decodeQr(svg) {
  const size = Number(svg.getAttribute('viewBox').split(' ')[2]);
  const scale = 4;
  const width = size * scale;
  const pixels = new Uint8ClampedArray(width * width * 4).fill(255);
  for (const [, x, y] of svg.querySelector('path').getAttribute('d').matchAll(/M(\d+) (\d+)h1v1h-1z/g)) {
    for (let dy = 0; dy < scale; dy++) {
      for (let dx = 0; dx < scale; dx++) {
        const at = ((Number(y) * scale + dy) * width + Number(x) * scale + dx) * 4;
        pixels.fill(0, at, at + 3);
      }
    }
  }
  return jsQR(pixels, width, width)?.data;
}

test('the download card groups the badges with a 33-module QR and the compact app picture, and the hero stays a row', () => {
  const css = readFileSync(new URL('../public/landing.css', import.meta.url), 'utf8');
  assert.match(css, /--qr-n: 6;/);
  assert.match(css, /--qr-frame: calc\(33px \* var\(--qr-n\) \+ 2 \* var\(--hl-border-width\)\)/);
  assert.match(css, /\.cta\.get-app \.get-app-pair \{[\s\S]*column-gap: var\(--hl-space-6\);/);
  assert.match(css, /\.cta\.get-app \.store-qr figcaption \{[\s\S]*margin-top: var\(--hl-space-4\);/);
  const site = buildSite();
  for (const locale of ['de', 'en']) {
    const doc = site.page(`/${locale}`);
    const card = doc.getElementById('app');
    const pair = card.querySelector('.get-app-pair');
    assert.equal(pair.querySelectorAll('.store-badge').length, 2, `${locale} badges`);
    assert.ok(pair.querySelector('.store-qr svg'), `${locale} QR sits with the badges`);
    const foot = card.querySelector('.get-app-foot');
    assert.equal(foot.querySelector('.web-app a').getAttribute('href'), WEB_APP_URL);
    assert.equal(foot.querySelector('[data-copy-id="test.help"]').getAttribute('href'), locale === 'de' ? '/support' : '/en/support');
    const svg = pair.querySelector('.store-qr svg');
    assert.equal(svg.getAttribute('viewBox'), '0 0 33 33', '25 modules plus a quiet zone of 4');
    const modules = [...svg.querySelector('path').getAttribute('d').matchAll(/M(\d+) (\d+)h1v1h-1z/g)];
    assert.ok(modules.every(([, x, y]) => Number(x) >= 4 && Number(y) >= 4), 'the quiet zone stays');
    const currentApp = card.querySelector('details.get-app-visual');
    assert.equal(currentApp.hasAttribute('open'), false, 'show the current app on request');
    assert.ok(currentApp.querySelector('summary').text.trim());
    assert.equal(currentApp.querySelector('img').getAttribute('src'), `/media/hero-${locale}-compact.webp`);
    assert.equal(doc.querySelector('.hero-visual'), null);
    assert.ok(doc.querySelector('.pitch .scene svg [data-part="drop"]'));
    assert.equal(doc.querySelector('.hero-actions .get-app-pair'), null);
    assert.equal(doc.querySelector('.hero-actions .store-qr'), null);
    assert.equal(doc.querySelector('.pitch .get-app-visual'), null);
  }
});

test('the download card QR encodes the short URL, and appStorePublished still drops only the App Store badge', () => {
  const site = buildSite();
  for (const locale of ['de', 'en']) {
    const doc = site.page(`/${locale}`);
    const svgs = doc.querySelectorAll('.store-qr svg');
    assert.equal(svgs.length, 1, locale);
    assert.equal(decodeQr(svgs[0]), APP_LINK, locale);
    assert.equal(svgs[0].getAttribute('aria-label'), locale === 'de' ? 'Mit dem Handy scannen' : 'Scan with your phone');
    assert.equal(doc.querySelector('.hero-actions .store-qr'), null);
  }
  const off = buildSite({ config: { appStorePublished: false } });
  for (const locale of ['de', 'en']) {
    const doc = off.page(`/${locale}`);
    for (const block of [doc.querySelector('.hero-actions'), doc.getElementById('app')]) {
      assert.deepEqual(block.querySelectorAll('.store-badge').map((a) => a.getAttribute('href')), [STORE_URLS.googlePlay], `${locale} badge`);
    }
    assert.equal(decodeQr(doc.querySelector('#app .store-qr svg')), APP_LINK, `${locale} QR stays`);
  }
  assert.equal(site.page('/de').querySelector('.assistant--alexa'), null, 'alexaPublished is off on the launch landing');
  const alexaOn = buildSite({ config: { alexaPublished: true, appStorePublished: false } });
  assert.ok(alexaOn.page('/de').querySelector('.assistant--alexa'), 'hiding the App Store badge leaves the Alexa card');
});
