// Run the actual staged bundle without a server or external requests. The JS
// fallback uses the same browser allow-list override as tests/web-build.ts.
import { chromium } from '@playwright/test';
import { readFileSync, realpathSync } from 'node:fs';
import { join, sep } from 'node:path';
import { strict as assert } from 'node:assert';
import process from 'node:process';

const root = realpathSync(process.argv[2]);
const origin = 'https://candidate.invalid';
const copy = JSON.parse(readFileSync(new URL('../app/l10n/app_de.arb', import.meta.url), 'utf8'));
const browser = await chromium.launch();
const median = data => data.sort((a, b) => a - b)[1];

async function probe(engine) {
  const page = await browser.newPage({ viewport: { width: 358, height: 732 }, locale: 'de-DE', serviceWorkers: 'block' });
  const errors = [];
  const loaded = [];
  page.on('pageerror', error => errors.push(error.name));
  page.on('crash', () => errors.push('crash'));
  await page.addInitScript(() => {
    globalThis.addEventListener('flutter-first-frame', () => { globalThis.firstFrame = performance.now(); }, { once: true });
  });
  await page.context().route('**/*', route => {
    const url = new URL(route.request().url());
    if (url.origin !== origin || route.request().method() !== 'GET') return route.abort();
    const relative = url.pathname === '/oauth/consent' ? 'index.html' : decodeURIComponent(url.pathname.slice(1));
    if (/^main\.dart\.(?:wasm|js)$/.test(relative)) loaded.push(relative);
    let path;
    try { path = realpathSync(join(root, relative)); } catch { return route.fulfill({ status: 404 }); }
    if (!path.startsWith(root + sep)) return route.abort();
    if (relative === 'flutter_bootstrap.js' && engine === 'js') {
      const body = readFileSync(path, 'utf8').replace(/const wasmAllowList = \{[^}]*\};/,
        'const wasmAllowList = { blink: false, gecko: false, webkit: false };');
      return route.fulfill({ body, contentType: 'application/javascript' });
    }
    return route.fulfill({ path });
  });
  try {
    await page.goto(origin + '/oauth/consent?authorization_id=probe', { waitUntil: 'domcontentloaded' });
    for (const name of [copy.signInWithGoogle, copy.signInWithApple]) {
      await page.getByRole('button', { name, exact: true }).waitFor({ timeout: 20000 });
    }
    await page.waitForFunction(() => Number.isFinite(globalThis.firstFrame), undefined, { timeout: 3000 });
    const timings = await page.evaluate(() => [Math.round(globalThis.firstFrame), Math.round(performance.now())]);
    assert.deepEqual(errors, [], 'Browser exception during startup');
    assert.deepEqual(loaded, ['main.dart.' + engine]);
    return timings;
  } finally { await page.context().close(); }
}

try {
  for (const engine of ['wasm', 'js']) {
    const runs = [];
    for (let i = 0; i < 3; i++) runs.push(await probe(engine));
    const first = median(runs.map(r => r[0]));
    const login = median(runs.map(r => r[1]));
    console.log(engine + ' median cold first frame ' + first + ' ms, sign-in ready ' + login + ' ms');
    assert(first <= 6000 && login <= 10000, 'Staged app startup exceeds the local Chromium budget');
  }
} finally { await browser.close(); }
