import process from 'node:process';
// Exercise the real static UI with an intercepted owner session. No live API.
import { chromium } from '../../../e2e/node_modules/playwright/index.mjs';
import { readFile } from 'node:fs/promises';
import { strict as assert } from 'node:assert';
const browser = await chromium.launch();
const root = new URL('../public/', import.meta.url);
const fixture = { number: 42, title: 'Fix offline edits after switching lists', head: 'a'.repeat(40),
  source: 'external', attention: ['External contribution', 'Sensitive or unclassified files'],
  firstSeen: 1800000000000, files: 2, additions: 20, deletions: 7, paths: ['app/lib/list/model.dart'],
  risky: ['supabase/migrations/20261120133500_list_members.sql'], identity: 'fixture' };
const types = { html: 'text/html', js: 'application/javascript', css: 'text/css', png: 'image/png', woff2: 'font/woff2' };
try {
  for (const [width, colorScheme] of [[358, 'light'], [358, 'dark'], [980, 'light'], [980, 'dark']]) {
    const page = await browser.newPage({ viewport: { width, height: 900 }, colorScheme, serviceWorkers: 'block' });
    const decisions = [];
    // Only the fresh GET after the mutation replaces these cards. A page
    // that reached networkidle before the click can still be saving.
    const save = async locator => {
      const current = await page.locator('#queue article').first().elementHandle();
      await locator.click();
      await current.waitForElementState('hidden');
      await current.dispose();
    };
    let session = false;
    const releases = [];
    const incidents = [];
    const progress = [];
    const target = 'list/long_screen_name_that_will_not_fit_on_a_phone.dart';
    const grants = [{ branch: 'agent/review', id: 'one', pull: 91, expires: 1820000000000 }];
    const workers = [{ key: 'a'.repeat(59), agent: 'My Mac', expires: 1820000000000 }];
    await page.route('**/*', async route => {
      const req = route.request();
      const p = new URL(req.url()).pathname;
      if (p === '/api/inbox') {
        if (!session) return route.fulfill({ status: 401 });
        if (req.method() === 'POST') decisions.push(req.postDataJSON());
        return route.fulfill({ json: { active: true, grants, requests: [fixture], incidents, releases, progress, devices: [], workers, targets: [target] } });
      }
      const filename = p === '/' ? 'index.html' : p.slice(1);
      try {
        return route.fulfill({ body: await readFile(new URL(filename, root)), contentType: types[filename.split('.').at(-1)] });
      } catch { return route.fulfill({ status: 404 }); }
    });
    await page.addInitScript(() => { delete globalThis.PushManager; });
    await page.goto('https://guard.invalid/');
    await page.getByText('Sign in with GitHub').waitFor();
    session = true;
    await page.reload();
    await page.getByText(fixture.title).waitFor();
    await page.evaluate(() => document.fonts.ready);
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= globalThis.innerWidth));
    if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + '/inbox-' + width + colorScheme + '.png' });
    await page.getByText('Approve & merge').click();
    assert.equal(decisions.length, 0);
    await page.getByText('Cancel').click();
    assert.equal(decisions.length, 0);
    fixture.layer = { number: 31, position: 3, size: 3, below: [39, 41] };
    await page.reload();
    await page.getByText('Stack #31 · layer 3 of 3 · Depends on #39, #41').waitFor();
    await page.getByText('Approve this layer', { exact: true }).click();
    await page.getByText('This approves only PR #42.', { exact: false }).waitFor();
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= globalThis.innerWidth));
    await page.getByText('Cancel').click();
    delete fixture.layer;
    await page.reload();
    await page.getByText('Approve & merge').waitFor();
    assert.equal(decisions.length, 0);
    await save(page.getByText('Mark seen'));
    assert.deepEqual(decisions, [{ action: 'acknowledge', number: 42, identity: 'fixture' }]);
    const build = { identity: 'tested', version: '1.0.5', build: 1800, sha: fixture.head,
      from: 'b'.repeat(40), run: '123', firstSeen: 1800000000000, attention: ['New approval rules'],
      store: { play: { en: 'Lists now stay up to date offline. <script>alert(1)</script>', de: 'Listen offline.' },
        app_store: { en: 'Works offline.', de: 'Auch ohne Internet.' } } };
    releases.push(build);
    incidents.push({ kind: 'protection', identity: 'config', area: 'environments', firstSeen: build.firstSeen });
    incidents.push({ ...build, identity: 'down', kind: 'failure', job: '567' });
    await page.reload();
    await page.getByText('Release checks failed').waitFor();
    const settings = page.locator('article').filter({ hasText: 'Release protection changed' });
    assert.equal(await settings.locator('a').getAttribute('href'), 'https://github.com/trost-systems/snacklist/settings/environments');
    assert.deepEqual(await settings.locator('button').allTextContents(), ['Mark seen']);
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= globalThis.innerWidth));
    assert.equal(await page.locator('article script').count(), 0);
    if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + '/release-' + width + colorScheme + '.png' });
    await page.getByText('Review both store listings').click();
    assert(await page.getByText('Auch ohne Internet.').isVisible());
    await page.getByText('Approve release').click();
    assert.equal(decisions.length, 1);
    await save(page.locator('#confirm'));
    assert.deepEqual(decisions[1], { action: 'approve', kind: 'release', identity: 'tested' });
    build.pausedAt = 1810000000000;
    incidents.push({ ...build, identity: 'incident', issue: 'ca91aeac-0021-4000-8000-000000000001', kind: 'error',
      count: 6, affected: 2, nonInternal: 1, latest: 1810000000, platform: 'ios', category: 'StateError', source: target.slice(5), line: 42 });
    await page.reload();
    await page.getByText('Resume release').waitFor();
    await page.getByText('Authorize automatic fixes').click();
    assert.equal(await page.getByLabel('File to check').inputValue(), target);
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= globalThis.innerWidth));
    await save(page.getByText('Authorize this issue'));
    assert.deepEqual(decisions[2], { action: 'enroll', identity: 'incident', target, agent: 'local' });
    releases.length = 0;
    progress.push({ ...build, phase: 'submit-apple', pause: 'current', wallMs: 42 * 60000, ownedMs: 26 * 60000,
      reviewMs: 16 * 60000, observed: { apple: 'review', play: 'absent' } });
    await page.reload();
    await page.getByText('26m 0s of 30 min so far').waitFor();
    await page.evaluate(() => globalThis.scrollTo(0, 0));
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= globalThis.innerWidth));
    if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + '/progress-' + width + colorScheme + '.png' });
    await page.getByText('Pause release', { exact: true }).click();
    assert.equal(decisions.length, 3);
    await save(page.locator('#confirm'));
    assert.deepEqual(decisions[3], { action: 'pause', kind: 'release', identity: 'current' });
    await page.getByText('Resolve', { exact: true }).click();
    assert.equal(decisions.length, 4);
    await save(page.getByText('Resolve report', { exact: true }));
    assert.deepEqual(decisions[4], { action: 'resolve', kind: 'incident', identity: 'incident',
      count: 6, affected: 2, nonInternal: 1, latest: 1810000000 });
    await page.locator('#sessions summary').click();
    assert(await page.locator('#grants').getByText(/PR #91/).isVisible());
    await save(page.getByText('Stop automatic merge', { exact: true }));
    assert.deepEqual(decisions[5], { action: 'revoke', id: 'one' });
    session = false;
    await page.getByText('Refresh', { exact: true }).click();
    await page.getByText('Sign in with GitHub').waitFor();
    assert.equal(await page.locator('#workers, #queue, #progress, #grants').evaluateAll(nodes => nodes.map(n => n.innerText).join('')), '');
    await page.close();
  }
} finally { await browser.close(); }
