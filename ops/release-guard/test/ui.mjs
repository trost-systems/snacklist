import process from 'node:process';
// Exercise the real static UI with an intercepted owner session. No live API.
import { chromium, firefox, webkit } from '../../../e2e/node_modules/playwright/index.mjs';
import { readFile } from 'node:fs/promises';
import { strict as assert } from 'node:assert';
import listing from '../lib/store-listing.json' with { type: 'json' };
const engine = { chromium, firefox, webkit }[process.env.GUARD_UI_BROWSER || 'chromium'];
const browser = await engine.launch();
const root = new URL('../public/', import.meta.url);
const headers = JSON.parse(await readFile(new URL('../vercel.json', import.meta.url), 'utf8')).headers[0].headers;
const fixture = { number: 42, title: 'Fix offline edits after switching lists', head: 'ddecf0997e33e59050a26e906056278da3f90a6d',
  source: 'external', attention: ['External contribution', 'Sensitive or unclassified files'],
  firstSeen: 1800000000000, files: 2, additions: 20, deletions: 7, paths: ['app/lib/list/model.dart'],
  risky: ['supabase/migrations/20261120133500_list_members.sql'], identity: 'fixture' };
const types = { html: 'text/html', js: 'application/javascript', css: 'text/css', png: 'image/png', woff2: 'font/woff2',
  json: 'application/json', mp4: 'video/mp4' };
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
    let approve;
    let watched = [];
    let expectedReviews = ['42'];
    let requests = [fixture];
    let statusUnavailable = false;
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.setDefaultTimeout(7500);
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
        if (req.method() === 'POST') {
          const body = req.postDataJSON();
          decisions.push(body);
          if (body.action === 'approve-batch') {
            const numbers = new Set(body.reviews.map(r => r.number));
            watched = requests.filter(r => numbers.has(r.number)).map(r => ({ ...r, status: 'approved' }));
            requests = requests.filter(r => !numbers.has(r.number));
            return route.fulfill({ json: { approved: [...numbers] } });
          }
          if (body.number === fixture.number && body.action === 'approve') return approve(route);
        }
        const query = new URL(req.url()).searchParams;
        if (query.has('review')) {
          assert.deepEqual(query.getAll('review'), expectedReviews);
          if (statusUnavailable) return route.abort('failed');
          return route.fulfill({ json: { reviews: watched } });
        }
        const reviews = watched.filter(r => ['approved', 'merging'].includes(r.status));
        return route.fulfill({ json: { active: true, grants, requests, reviews, incidents, releases, progress, devices: [], workers, targets: [target] } });
      }
      const filename = p === '/' ? 'index.html' : p.slice(1);
      try {
        return route.fulfill({ body: await readFile(new URL(filename, root)), contentType: types[filename.split('.').at(-1)],
          headers: Object.fromEntries(headers.map(h => [h.key, h.value])) });
      } catch { return route.fulfill({ status: 404 }); }
    });
    await page.addInitScript(() => { delete globalThis.PushManager; });
    // Reach a review below the fold through sign-in. A sibling can even
    // have the same head. No URL or navigation may submit a decision.
    const inbox = 'https://guard.invalid/';
    const hash = '#pr-42-' + fixture.head;
    const peer = (number, title, head) => ({ ...fixture, number, title, head, identity: 'other-' + number });
    requests = [peer(39, 'Update shopping history', '9fb30b2e5e1bc14b3b78b7e9e0831966ecb8b7c4'),
      peer(41, 'Check prices in both stores', fixture.head), fixture, peer(43, 'Improve the release notes', 'c'.repeat(40))];
    await page.goto(inbox + hash);
    await page.getByText('Sign in with GitHub').waitFor();
    assert.equal(await page.locator('#notice').textContent(), '');
    const login = new URL(await page.locator('#login').getAttribute('href'), inbox);
    assert.equal(login.pathname, '/api/login');
    assert.equal(login.searchParams.get('review'), hash);
    session = true;
    await page.reload();
    const selected = page.locator('#queue [aria-current="location"]');
    await selected.getByText(fixture.title).waitFor();
    await page.evaluate(() => document.fonts.ready);
    // locateReview focuses the card on the next animation frame, which can
    // follow font readiness in WebKit. Wait for the card itself, never a button.
    await selected.and(page.locator(':focus')).waitFor();
    assert.equal(await selected.count(), 1);
    assert.equal(await page.locator('#queue > :first-child h2').textContent(), fixture.title);
    assert.equal(await selected.locator('.review-reference').getAttribute('href'), hash);
    assert.equal(await selected.locator('code').textContent(), fixture.head.slice(0, 12));
    assert.equal(await selected.locator('code').getAttribute('title'), fixture.head);
    assert.equal(await selected.locator('li').textContent(), fixture.risky[0]);
    if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + '/linked-' + width + colorScheme + '.png' });
    const layout = await selected.evaluate(card => {
      const rect = card.getBoundingClientRect();
      const size = selector => parseFloat(getComputedStyle(card.querySelector(selector)).fontSize);
      return { focus: document.activeElement === card, top: rect.top, bottom: rect.bottom, height: innerHeight,
        number: size('.review-reference'), hash: size('code'), title: size('h2') };
    });
    assert(layout.focus && layout.top >= 0 && layout.bottom <= layout.height, JSON.stringify(layout));
    assert(layout.number < layout.title && layout.number >= 18 && layout.hash >= 17 && layout.hash < layout.title);
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    const old = await selected.elementHandle();
    await page.evaluate(() => {
      globalThis.scrollTo(0, 620);
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await old.waitForElementState('hidden');
    await old.dispose();
    await selected.waitFor();
    assert(await page.evaluate(() => globalThis.scrollY > 500));
    await selected.locator('.merge-button').click();
    await page.locator('#decision[open]').waitFor();
    assert.equal(await page.locator('#subject code').textContent(), fixture.head.slice(0, 12));
    await page.evaluate(() => { location.hash = location.hash.replace('42-', '41-'); });
    await page.locator('#decision').waitFor({ state: 'hidden' });
    await selected.getByText(requests[1].title).waitFor();
    const incoming = peer(47, 'Update the guide', 'f'.repeat(40));
    requests.push(incoming);
    await page.evaluate(() => { location.hash = '#pr-47-' + 'f'.repeat(40); });
    await selected.getByText(incoming.title).waitFor();
    assert.equal(await selected.locator('code').textContent(), incoming.head.slice(0, 12));
    await page.evaluate(() => { location.hash = '#pr-42-' + 'b'.repeat(40); });
    await page.getByText(/PR #42 at b+ has changed/).waitFor();
    assert.equal(await page.locator('#review-note a').getAttribute('href'), hash);
    assert.equal(await selected.count(), 0);
    await page.locator('#review-note a').click();
    await selected.getByText(fixture.title).waitFor();
    await page.evaluate(() => { location.hash = '#pr-999-' + 'a'.repeat(40); });
    await page.getByText(/PR #999 .* no longer waiting/).waitFor();
    await page.evaluate(() => { location.hash = '#pr-42-<script>'; });
    await page.locator('#review-note').waitFor({ state: 'hidden' });
    assert.equal(await selected.count(), 0);
    await page.locator('a.review-reference').filter({ hasText: 'PR #42' }).click();
    await selected.getByText(fixture.title).waitFor();
    assert.equal(page.url(), inbox + hash);
    // The same link on a second device can arrive after approval.
    requests = [];
    watched = [{ ...fixture, status: 'approved' }];
    await page.reload();
    await selected.getByText(/Approved\. Waiting/).waitFor();
    assert.equal(await selected.locator('code').textContent(), fixture.head.slice(0, 12));
    assert.equal(await selected.locator('button').count(), 0);
    watched = [];
    // A long dependency title must leave the number, commit and controls readable.
    requests = [{ ...fixture, title: 'Build(deps-dev): bump TypeScript in the npm-major group for the browser test suite and update the browser drivers' }];
    await page.reload();
    await selected.getByText(requests[0].title).waitFor();
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + '/long-' + width + colorScheme + '.png' });
    assert.deepEqual(decisions, []);
    requests = [fixture];
    requests = [peer(39, 'Update shopping history', '9fb30b2e5e1bc14b3b78b7e9e0831966ecb8b7c4'),
      peer(41, 'Check prices in both stores', fixture.head), fixture, peer(43, 'Improve the release notes', 'c'.repeat(40))];
    await page.goto(inbox);
    await page.reload();
    await page.getByText(fixture.title).waitFor();
    assert.equal(await selected.count(), 0);
    await page.evaluate(() => document.fonts.ready);
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= globalThis.innerWidth));
    await page.locator('#batch-bar').waitFor({ state: 'visible' });
    await page.getByLabel('Select PR #42 for batch approval').check();
    await page.getByLabel('Select PR #43 for batch approval').check();
    assert.equal(await page.locator('#batch-approve').textContent(), 'Approve selected (2)');
    if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + '/batch-' + width + colorScheme + '.png' });
    await page.locator('#batch-approve').click();
    await page.locator('#decision[open]').waitFor();
    await page.getByText('Approve 2 pull requests?').waitFor();
    if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + '/batch-confirm-' + width + colorScheme + '.png' });
    await page.getByText('Cancel').click();
    await page.getByLabel('Select all pull requests').check();
    assert.equal(await page.locator('#batch-approve').textContent(), 'Approve selected (4)');
    await page.locator('#batch-approve').click();
    await save(page.locator('#confirm'));
    assert.equal(decisions.at(-1).action, 'approve-batch');
    assert.deepEqual(decisions.at(-1).reviews.map(r => r.number).sort((a, b) => a - b), [39, 41, 42, 43]);
    decisions.length = 0;
    requests = [fixture];
    watched = [];
    await page.reload();
    await page.getByText(fixture.title).waitFor();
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
    incidents.push({ kind: 'queue', identity: 'missing', reason: 'receipt', number: 990, firstSeen: build.firstSeen });
    incidents.push({ kind: 'protection', identity: 'workflow', area: 'controller', firstSeen: build.firstSeen });
    incidents.push({ kind: 'protection', identity: 'policy', area: 'automatic', firstSeen: build.firstSeen });
    incidents.push({ ...build, identity: 'down', kind: 'failure', job: '567', waitFor: 'backend' });
    await page.reload();
    await page.getByText('Release checks failed').waitFor();
    assert(await page.getByText(/A manual deployment cannot provide this receipt/).isVisible());
    const receipt = page.locator('article').filter({ hasText: 'PR #990 · Unverified merge' });
    assert.equal(await receipt.locator('a').getAttribute('href'), 'https://github.com/trost-systems/snacklist/pull/990');
    assert.deepEqual(await receipt.locator('button').allTextContents(), ['Mark seen']);
    const settings = page.locator('article').filter({ hasText: 'Release protection changed' });
    assert.equal(await settings.locator('a').getAttribute('href'), 'https://github.com/trost-systems/snacklist/settings/environments');
    assert.deepEqual(await settings.locator('button').allTextContents(), ['Mark seen']);
    const drift = page.locator('article').filter({ hasText: 'Store submissions paused' });
    assert.equal(await drift.locator('a').getAttribute('href'),
      'https://github.com/trost-systems/snacklist/commits/main/.github/workflows/production.yml');
    assert.deepEqual(await drift.locator('button').allTextContents(), ['Mark seen']);
    const policy = page.locator('article').filter({ hasText: 'Automatic release paused' });
    assert.match(await policy.textContent(), /separate Play listing workflow/);
    assert.equal(await policy.locator('a').getAttribute('href'), 'https://github.com/trost-systems/snacklist/settings/environments');
    assert.deepEqual(await policy.locator('button').allTextContents(), ['Mark seen']);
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
    await page.getByText(/Waiting for Play submission ·/).waitFor();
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
    releases.length = incidents.length = progress.length = 0;
    const releaseHead = '070d924abd7c171c6bae43ccea4d7e25df2e2033';
    const earlier = requests;
    requests = [];
    const held = { ...build, pausedAt: undefined, reviewOnly: true, version: '1.0.6', build: 1717, sha: releaseHead,
      store: { ...build.store, play: { en: 'Offline changes now sync reliably when you reconnect.', de: 'Listen offline.' } } };
    releases.push(held);
    await page.goto(inbox);
    const confirmChoice = page.locator('#confirm');
    await page.getByText('Approve for review', { exact: true }).click();
    assert.match(await page.locator('#subject').textContent(), /separate rollout approval/);
    await save(confirmChoice);
    assert.deepEqual(decisions.pop(), { action: 'approve', kind: 'release', identity: 'tested' });
    const market = { ...held, version: listing.version, build: listing.build, sha: listing.sha, listing: listing.sha256 };
    releases[0] = market;
    await page.reload();
    const gallery = page.locator('.listing-preview');
    await gallery.locator('summary').first().click();
    const select = page.getByLabel('Store and language');
    for (const key of ['Apple/en-US', 'Apple/de-DE', 'Play/en-US', 'Play/de-DE']) {
      await select.selectOption(key);
      const apple = key.startsWith('Apple');
      assert.equal(await gallery.locator('img').count(), apple ? 12 : 20);
      assert.equal(await gallery.locator('video').count(), apple ? 1 : 0);
      if (apple) {
        const video = gallery.locator('video');
        const url = await video.getAttribute('src');
        assert.equal(await video.getAttribute('poster'), url + '.png');
        assert.equal(await gallery.getByRole('link', { name: 'Open video ↗' }).getAttribute('href'), url);
      }
      if (!apple) assert.match(await gallery.locator('[data-group="Icon"] img').getAttribute('src'), /icon-512/);
      const images = gallery.locator('img');
      assert((await images.first().getAttribute('alt')).length > 5);
      assert((await images.first().getAttribute('src')).includes('/' + listing.sha256 + '/' + key + '/'));
      await gallery.evaluate(node => node.scrollIntoView());
      await images.first().evaluate(image => { image.loading = 'eager'; });
      await page.waitForFunction(() => document.querySelector('.listing-preview img')?.naturalWidth > 0);
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= globalThis.innerWidth));
      if (process.env.SHOTS) {
        await images.evaluateAll(nodes => Promise.all(nodes.map(img => { img.loading = 'eager'; return img.decode(); })));
        const path = process.env.SHOTS + '/listing-' + key.replace('/', '-') + '-' + width + colorScheme;
        await page.screenshot({ path: path + '.png' });
        if (apple) {
          const video = gallery.locator('video');
          await video.evaluate(async element => {
            const image = new Image();
            image.src = element.poster;
            await image.decode();
            element.scrollIntoView({ block: 'center' });
          });
          await page.screenshot({ path: path + '-video.png' });
          if (process.env.GUARD_UI_BROWSER === 'webkit') {
            await video.evaluate(async element => {
              element.muted = true;
              await element.play();
            });
            await page.waitForFunction(() => document.querySelector('.listing-preview video')?.currentTime > 0.1);
            await video.evaluate(element => element.pause());
          }
        }
        await gallery.getByText('All listing text').click();
        await gallery.evaluate(node => node.scrollIntoView());
        await page.screenshot({ path: path + '-text.png' });
        await gallery.getByText('All listing text').click();
      }
    }
    await gallery.getByText('All listing text').click();
    await gallery.getByText('Full description', { exact: true }).waitFor();
    await page.getByText('Approve for review', { exact: true }).click();
    assert.match(await page.locator('#subject').textContent(), /Market icon/);
    await save(confirmChoice);
    assert.deepEqual(decisions.pop(), { action: 'approve', kind: 'release', identity: 'tested', listing: listing.sha256 });
    market.appleFirst = { challenge: 'a'.repeat(32) };
    await page.reload();
    assert.equal(await page.getByText('Approve for review', { exact: true }).count(), 0);
    await page.getByText('Approve review and release', { exact: true }).click();
    assert.match(await page.locator('#subject').textContent(), /automatic publication.*after Play goes live.*Market icon/);
    await save(confirmChoice);
    assert.deepEqual(decisions.pop(), { action: 'approve', kind: 'release', identity: 'tested',
      listing: listing.sha256, appleFirst: market.appleFirst.challenge });
    delete market.appleFirst;
    market.listing = '0'.repeat(64);
    await page.reload();
    await page.getByText(/Listing preview unavailable/).waitFor();
    await page.getByText('Approve for review', { exact: true }).click();
    await page.getByText(/Refresh to check the listing/).waitFor();
    assert(!await page.locator('#decision').isVisible());
    releases[0] = held;
    for (const apple of ['draft', 'review', 'ready']) {
      const sent = apple !== 'draft';
      held.playForm = 'signed-check-' + apple;
      held.phase = sent ? 'submit-apple' : 'qualified';
      held.observed = { apple, play: 'absent' };
      held.attention = sent ? ['Verify Managed publishing is on and the Play batch is empty before resuming this review.'] :
        ['Pricing, privacy, access, migration or release policy changes'];
      progress.push({ ...held, status: 'pending', wallMs: 480000, ownedMs: 480000, reviewMs: 0 });
      await page.reload();
      const decision = page.getByRole('button', { name: sent ? 'Continue to Play review' : 'Approve for review', exact: true });
      await decision.waitFor();
      assert.equal(await page.locator('#progress section').count(), 0);
      assert.equal(await page.getByRole('link', { name: 'Open Play Console ↗' }).getAttribute('href'), 'https://play.google.com/console/');
      if (sent) await page.getByText('Apple has this build. Play is waiting.').waitFor();
      else await page.getByText(/Pricing, privacy/).waitFor();
      assert(await decision.isDisabled());
      const publishing = page.getByRole('checkbox', { name: 'Managed publishing is on.' });
      const emptyBatch = page.getByRole('checkbox', { name: /No changes are waiting/ });
      await publishing.check();
      assert(await decision.isDisabled());
      await emptyBatch.check();
      assert(await decision.isEnabled());
      await publishing.uncheck();
      assert(await decision.isDisabled());
      await publishing.check();
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= globalThis.innerWidth));
      if (process.env.SHOTS && apple === 'review') {
        await page.screenshot({ path: process.env.SHOTS + '/play-check-' + width + colorScheme + '.png', fullPage: true });
      }
      const before = decisions.length;
      await decision.click();
      assert.equal(await page.locator('#question').textContent(), sent ? 'Submit to Play for review?' : 'Submit for review?');
      assert.match(await page.locator('#subject').textContent(), /1\.0\.6\+1717.*separate rollout approval/);
      await page.locator('#cancel').click();
      assert.equal(decisions.length, before);
      await decision.click();
      await save(confirmChoice);
      assert.deepEqual(decisions.pop(), { action: 'approve', kind: 'release', identity: 'tested',
        play: { ticket: held.playForm, managed: true, empty: true } });
      assert(await decision.isDisabled());
      progress.length = 0;
    }
    held.phase = 'submit-play';
    held.retryRequired = true;
    await page.reload();
    const retryPlay = page.getByRole('button', { name: 'Retry Play review' });
    await retryPlay.waitFor();
    assert(await retryPlay.isDisabled());
    await page.getByRole('checkbox', { name: 'Managed publishing is on.' }).check();
    await page.getByRole('checkbox', { name: /No changes are waiting/ }).check();
    await retryPlay.click();
    assert.match(await page.locator('#subject').textContent(), /Retry only if Play still has no submission/);
    await page.locator('#cancel').click();
    delete held.retryRequired;
    delete held.playForm;
    await page.reload();
    await page.getByRole('button', { name: 'Recheck stores' }).click();
    assert.match(await page.locator('#subject').textContent(), /cannot retry a submission or publish/);
    await page.locator('#cancel').click();
    held.observed = { apple: 'review', play: 'managed' };
    held.readTicket = '9123-1';
    held.attention = ['Play returned HTTP 403. Check the reader account and quota before retrying.'];
    await page.reload();
    await page.getByRole('button', { name: 'Retry store checks' }).click();
    assert.match(await page.locator('#subject').textContent(), /cannot submit or publish/);
    await save(confirmChoice);
    assert.deepEqual(decisions.pop(), { action: 'retry-read', kind: 'release', identity: 'tested', ticket: '9123-1' });
    delete held.readTicket;
    releases.pop();
    progress.push({ ...held, status: 'checking', nextRead: Date.now() + 300000, wallMs: 480000,
      ownedMs: 480000, reviewMs: 0, pause: 'tested' });
    await page.reload();
    await page.getByText(/Next read-only check after/).waitFor();
    assert.equal(await page.getByRole('button', { name: 'Pause release' }).count(), 1);
    assert.equal(await page.getByRole('button', { name: /Retry|Approve|Publish/ }).count(), 0);
    Object.assign(progress[0], { status: 'approved', phase: 'submit-play', nextRead: undefined,
      observed: { apple: 'review', play: 'managed', at: Date.now() - 9 * 60000 } });
    await page.reload();
    await page.getByText(/Store status out of date/).waitFor();
    assert.equal(await page.getByText(/Last checked.*successful store check/).count(), 1);
    assert.equal(await page.getByText(/Keep both stores on hold/).count(), 1);
    assert.equal(await page.getByText(/Waiting for Apple review/).count(), 0);
    Object.assign(progress[0], { appleFirst: true, phase: 'submit-apple',
      observed: { apple: 'review', play: 'absent', at: Date.now() } });
    await page.reload();
    await page.getByText(/Waiting for Apple review/).waitFor();
    assert.equal(await page.getByText(/Keep both stores on hold|Open Play Console|Waiting for Play submission/).count(), 0);
    assert.equal(await page.getByRole('button', { name: 'Pause release' }).count(), 1);
    progress[0].observed.play = 'deferred';
    await page.reload();
    await page.getByText(/Play · waiting for Apple/).waitFor();
    assert.equal(await page.getByText(/Keep both stores on hold|Open Play Console|Waiting for Play submission/).count(), 0);
    Object.assign(progress[0], { phase: 'submit-play', observed: { apple: 'ready', play: 'reported', at: Date.now() } });
    await page.reload();
    await page.getByText(/Checking the full Play rollout/).waitFor();
    assert.equal(await page.getByText(/Open Play Console/).count(), 0);
    progress.pop();
    releases.push(held);
    delete held.observed;
    delete held.phase;
    held.retryRequired = true;
    await page.reload();
    await page.getByRole('button', { name: 'Retry submission' }).waitFor();
    delete held.retryRequired;
    held.attention = ['Both stores approved. Before you approve rollout, check that Play will publish only build 1717.'];
    const rollout = 'r'.repeat(32);
    held.rolloutRequest = { challenge: rollout };
    progress.push({ ...held, phase: 'submit-play', status: 'pending', wallMs: 42 * 60000,
      ownedMs: 14 * 60000, reviewMs: 28 * 60000, observed: { apple: 'ready', play: 'managed' } });
    await page.reload();
    const primary = page.locator('#queue').getByRole('button', { name: 'Approve rollout', exact: true });
    await primary.waitFor();
    await page.evaluate(() => document.fonts.ready);
    assert.equal(await page.getByText('Rollout 1.0.6+1717').count(), 1);
    assert.equal(await page.locator('#progress section').count(), 0);
    assert.match(await page.locator('#queue').textContent(), /Awaiting your approval · 14m 0s of 30 min/);
    assert((await primary.boundingBox()).y < 650);
    assert.equal(await page.getByText(/Both stores approved/).count(), 1);
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= globalThis.innerWidth));
    if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + '/rollout-' + width + colorScheme + '.png' });
    const count = decisions.length;
    await primary.click();
    assert.equal(await page.locator('#question').textContent(), 'Approve this rollout?');
    assert(!await primary.isVisible());
    assert.equal(await page.locator('#subject code').textContent(), '070d924abd7c');
    assert.match(await page.locator('#subject').textContent(), /1\.0\.6\+1717.*Play Console.*GitHub.*publisher access/);
    assert.equal(await confirmChoice.textContent(), 'Approve rollout');
    assert(await page.locator('#decision').evaluate(el => el.scrollWidth <= el.clientWidth));
    if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + '/rollout-confirm-' + width + colorScheme + '.png' });
    await page.locator('#cancel').click();
    assert.equal(decisions.length, count);
    await primary.click();
    releases.length = 0;
    Object.assign(progress[0], { status: 'approved', publishOnPlay: true });
    await save(confirmChoice);
    await page.getByText('Rollout approved for 1.0.6+1717. Next, check the batch in Play Console.', { exact: true }).waitFor();
    assert.equal(await page.locator('#summary').textContent(), 'Play Console action needed');
    await page.getByText(/Waiting for Play publication/).waitFor();
    assert.equal(await page.getByRole('link', { name: /Open Play Console/ }).getAttribute('href'), 'https://play.google.com/console/');
    await page.getByText(/Publish only build 1717 in Play Console/).waitFor();
    if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + '/rollout-approved-' + width + colorScheme + '.png' });
    assert.deepEqual(decisions.pop(), { action: 'approve', kind: 'release', identity: 'tested', rollout });
    assert.equal(decisions.length, count);
    await page.getByText(/Publishing overview/).waitFor();
    held.rolloutRequest = { challenge: rollout, afterPlay: '1100-1' };
    held.attention = ['Google Play is already live with build 1717.'];
    releases.push(held);
    Object.assign(progress[0], { status: 'pending', publishOnPlay: false, observed: { apple: 'ready', play: 'live' } });
    await page.reload();
    await page.getByRole('button', { name: 'Approve Apple and web' }).click();
    assert.equal(await page.locator('#question').textContent(), 'Release on Apple and web?');
    assert.match(await page.locator('#subject').textContent(), /Google Play is already live.*matching web build/);
    assert.equal(await page.getByText(/Publish only build|Play Console/).count(), 0);
    assert(await page.locator('#decision').evaluate(el => el.scrollWidth <= el.clientWidth));
    releases.length = 0;
    Object.assign(progress[0], { status: 'approved' });
    await save(confirmChoice);
    assert.deepEqual(decisions.pop(), { action: 'approve', kind: 'release', identity: 'tested', rollout, afterPlay: true });
    await page.getByText(/Verifying Apple and Play/).waitFor();
    assert.equal(await page.getByText(/Play Console/).count(), 0);
    progress[0].observed = { apple: 'ready', play: 'managed' };
    held.rolloutRequest = { github: true };
    releases.push(held);
    Object.assign(progress[0], { status: 'pending', publishOnPlay: false });
    const card = page.locator('#queue article[data-release]');
    const github = card.getByRole('link', { name: /Review in GitHub/ });
    for (const job of [undefined, '12345?spoof']) {
      held.rolloutRequest.job = job;
      await page.reload();
      await card.getByText(/Waiting for the matching GitHub review/).waitFor();
      assert.equal(await github.count(), 0);
      assert.deepEqual(await card.locator('button').allTextContents(), ['Stop release']);
    }
    held.rolloutRequest.job = '12345';
    await page.reload();
    await github.waitFor();
    assert.equal(await github.getAttribute('href'), 'https://github.com/trost-systems/snacklist/actions/runs/12345');
    assert.equal(await card.getByRole('link', { name: /Build log/ }).getAttribute('href'),
      'https://github.com/trost-systems/snacklist/actions/runs/123');
    assert.equal(await card.locator('code').textContent(), '070d924abd7c');
    assert.match(await card.textContent(), /One GitHub approval.*Play batch/);
    assert.equal(await page.locator('#progress section').count(), 0);
    assert.deepEqual(await card.locator('button').allTextContents(), ['Stop release', 'Mark seen']);
    assert((await github.boundingBox()).y < 650);
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= globalThis.innerWidth));
    if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + '/github-' + width + colorScheme + '.png' });
    await card.getByText('Review both store listings').click();
    assert(await card.getByText('Auch ohne Internet.').isVisible());
    await card.getByText('Stop release').click();
    held.pausedAt = 1810000000000;
    held.resume = 's'.repeat(32);
    delete held.rolloutRequest.job;
    await save(confirmChoice);
    assert.deepEqual(decisions.pop(), { action: 'reject', kind: 'release', identity: 'tested' });
    assert.equal(await github.count(), 0);
    await card.getByText('Recheck held builds').click();
    assert.match(await page.locator('#subject').textContent(), /new GitHub review.*on hold/);
    await save(confirmChoice);
    assert.deepEqual(decisions.pop(), { action: 'approve', kind: 'release', identity: 'tested', resume: held.resume });
    assert.equal(decisions.length, count);
    releases.length = 0;
    progress.length = 0;
    requests = earlier;
    incidents.push({ kind: 'workflow', job: 12345, sequence: 707, head: releaseHead,
      identity: 'workflow', stage: 'candidate', scope: 'both', blocked: false });
    await page.goto(inbox);
    const workflow = page.locator('#queue article').first();
    await workflow.getByText('Release #707').waitFor();
    await workflow.getByText(/One review covers TestFlight, Play internal and staged web/).waitFor();
    assert.equal(await workflow.locator('code').textContent(), releaseHead.slice(0, 12));
    assert.equal(await workflow.getByRole('link', { name: /Review in GitHub/ }).getAttribute('href'),
      'https://github.com/trost-systems/snacklist/actions/runs/12345');
    assert.deepEqual(await workflow.locator('button').allTextContents(), ['Mark seen']);
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= globalThis.innerWidth));
    if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + '/build-' + width + colorScheme + '.png' });
    incidents[0].blocked = true;
    await page.reload();
    await workflow.getByText('GitHub blocks self-review').waitFor();
    assert.equal(await workflow.getByText(/Review in GitHub/).count(), 0);
    assert.equal(await workflow.getByText('View blocked run ↗').count(), 1);
    assert.equal(await workflow.getByText('Internal build', { exact: true }).count(), 1);
    if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + '/blocked-' + width + colorScheme + '.png' });
    incidents.length = 0;
    await page.reload();
    await page.getByText('Approve & merge').waitFor();
    await page.clock.install();
    await page.evaluate(() => globalThis.scrollTo(0, 0));
    const reduced = colorScheme === 'dark';
    await page.emulateMedia({ reducedMotion: reduced ? 'reduce' : 'no-preference' });
    const shot = async name => {
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= globalThis.innerWidth));
      assert(await page.locator('#refresh').evaluate(el => el.offsetHeight <= 46));
      if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + '/' + name + '-' + width + colorScheme + '.png' });
    };
    const finish = async () => {
      if (reduced) assert.equal(await page.evaluate(() => document.getAnimations().length), 0);
      await page.evaluate(() => Promise.all(document.getAnimations().map(a => a.finished)));
    };
    const confirm = async () => {
      await page.getByRole('button', { name: 'Approve & merge' }).click();
      await page.locator('#confirm').click();
    };
    const result = page.locator('.review-result');
    let resume;
    const gate = new Promise(resolve => { resume = resolve; });
    approve = async route => {
      await gate;
      requests = [];
      watched = [{ ...fixture, status: 'merged' }];
      return route.fulfill({ json: { status: 'approved' } });
    };
    const bounds = await page.locator('.merge-button').boundingBox();
    await confirm();
    await page.getByText('Merging…', { exact: true }).waitFor();
    assert.deepEqual(await page.locator('.merge-button').boundingBox(), bounds);
    assert.equal(await page.locator('article button:enabled').count(), 0);
    assert.equal(await result.count(), 0);
    await shot('merging');
    resume();
    await page.getByText(fixture.title + ' merged successfully.', { exact: false }).waitFor();
    await finish();
    await shot('merged');
    assert.equal(await page.locator('#queue article').count(), 0);
    assert.equal(await page.locator('#summary').textContent(), 'All caught up');
    assert.deepEqual(decisions.slice(6), [{ action: 'approve', number: 42, identity: 'fixture' }]);

    // A durable approval can outlive a lost POST response. The stack may
    // then close before its own GitHub merge receipt reaches the guard.
    requests = [{ ...fixture, layer: { number: 31, position: 2, size: 2, below: [41] } }];
    watched = [];
    await page.reload();
    approve = route => {
      requests = [];
      watched = [{ ...fixture, status: 'approved' }];
      return route.abort('failed');
    };
    await page.getByText('Approve this layer', { exact: true }).click();
    await page.locator('#confirm').click();
    await page.getByText(/Approved\. Waiting/).waitFor();
    await finish();
    await shot('awaiting');
    await page.reload();
    await page.getByText(/Approved\. Waiting/).waitFor();
    watched[0].status = 'merging';
    await page.clock.fastForward(3100);
    await result.getByText(/Merging…/).waitFor();
    await finish();
    watched[0].queue = { position: 1, since: await page.evaluate(() => Date.now()) - 11 * 60000 };
    watched[0].checks = { run: 311, waiting: ['iOS', 'StoreKit'], running: ['Android'] };
    await page.clock.fastForward(3100);
    await result.getByText(/First in queue · 11 min · Waiting for a Mac \(iOS, StoreKit\) · Android in progress/).waitFor();
    const ciLink = result.getByRole('link', { name: 'View CI' });
    assert.equal(await ciLink.getAttribute('href'), 'https://github.com/trost-systems/snacklist/actions/runs/311');
    assert(await ciLink.evaluate(link => link.getBoundingClientRect().right <= innerWidth &&
      link.getBoundingClientRect().height >= 24));
    await shot('waiting-mac');
    await ciLink.focus();
    watched[0].checks = { run: 311, running: ['iOS'] };
    await page.clock.fastForward(3100);
    await result.getByText(/iOS in progress/).waitFor();
    assert(await ciLink.evaluate(link => link === document.activeElement));
    await shot('in-queue');
    watched[0].checks = { run: 312, passed: true };
    await page.clock.fastForward(3100);
    await result.getByText(/Checks passed. Waiting for merge/).waitFor();
    assert.equal(await ciLink.getAttribute('href'), 'https://github.com/trost-systems/snacklist/actions/runs/312');
    watched[0].status = 'closed';
    delete watched[0].queue;
    delete watched[0].checks;
    const read = page.waitForResponse(r => r.url().endsWith('?review=42'));
    await page.clock.fastForward(3100);
    await read;
    await result.getByText('Closed. Confirming merge…').waitFor();
    await finish();
    // A slow receipt can arrive well after the first few reads.
    for (let i = 0; i < 3; i++) {
      const observed = page.waitForResponse(r => r.url().endsWith('?review=42'));
      await page.clock.fastForward(3100);
      await observed;
    }
    assert.equal(await page.locator('.success').count(), 0);
    watched[0].status = 'merged';
    await page.clock.fastForward(3100);
    await page.locator('.success').waitFor();
    assert.equal(decisions.length, 8);

    // A landing can invalidate a previously approved sibling. One read
    // should keep the confirmation and restore only the new review.
    const sibling = { ...fixture, number: 44, title: 'Update the guide', identity: 'other' };
    expectedReviews = ['42', '44'];
    watched = [fixture, sibling].map(row => ({ ...row, status: 'approved' }));
    await page.reload();
    await page.getByText('2 in progress').waitFor();
    requests = [{ ...sibling, identity: 'new-base' }];
    watched = [{ ...fixture, status: 'merged' }, { ...requests[0], status: 'review' }];
    await page.clock.fastForward(3100);
    await page.getByText(/PR #44 changed/).waitFor();
    await finish();
    assert.equal(await page.locator('#queue article').count(), 1);
    assert.equal(await page.locator('#queue article h2').textContent(), sibling.title);
    assert.equal(await page.locator('.success bdi').textContent(), fixture.title);
    assert.equal(await page.locator('#summary').textContent(), '1 decision');
    assert.equal(decisions.length, 8);
    expectedReviews = ['42'];

    requests = [fixture];
    watched = [];
    await page.reload();
    approve = route => {
      watched = [{ ...fixture, status: 'review' }];
      return route.fulfill({ status: 409, json: { error: 'Review again' } });
    };
    await confirm();
    await page.getByText('Review again', { exact: true }).waitFor();
    assert(await page.locator('.merge-button').isEnabled());
    assert.equal(await result.count(), 0);
    // Neither another decision context on the same head nor another head
    // on the same PR can take credit for this merge.
    for (const change of [{ identity: 'different-base' }, { head: 'f'.repeat(40) }]) {
      approve = route => {
        watched = [{ ...fixture, ...change, status: 'merged' }];
        return route.fulfill({ json: { status: 'approved' } });
      };
      await confirm();
      await page.getByText(/PR #42 changed/).waitFor();
      assert.equal(await result.count(), 0);
      assert(await page.locator('.merge-button').isEnabled());
    }
    statusUnavailable = true;
    await confirm();
    await page.getByText(/Checking status when reconnected/).waitFor();
    assert.equal(await page.locator('.success').count(), 0);
    session = false;
    await page.getByText('Refresh', { exact: true }).click();
    await page.getByText('Sign in with GitHub').waitFor();
    assert.equal(await page.locator('#workers, #queue, #progress, #grants').evaluateAll(nodes => nodes.map(n => n.innerText).join('')), '');
    assert.deepEqual(errors, []);
    await page.close();
  }
} finally { await browser.close(); }
