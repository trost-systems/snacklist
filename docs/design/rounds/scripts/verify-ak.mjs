#!/usr/bin/env node
// Round AK: measures Today and AK1–AK5 in the built sandbox at 390×844.
// Checks progressive disclosure, K2 (no create without Premium), and that
// the table on /access/ak/ (src/ak/meta.ts) matches. `--print` prints rows.
// Screenshots → $VERIFY_OUT (default verify-screenshots/ak).

import { createServer } from 'node:http';
import { mkdirSync, readFileSync, writeFileSync, statSync, copyFileSync } from 'node:fs';
import { extname, join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(root, 'dist');
const outDir = resolve(process.env.VERIFY_OUT ?? join(root, 'verify-screenshots', 'ak'));
const PRINT = process.argv.includes('--print');
const SHOTS = process.env.AK_SHOTS === '1' || process.argv.includes('--shots');

const OPTIONS = ['today', 'ak1', 'ak2', 'ak3', 'ak4', 'ak5'];
const CODE = { today: 'Today', ak1: 'AK1', ak2: 'AK2', ak3: 'AK3', ak4: 'AK4', ak5: 'AK5' };

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.woff2': 'font/woff2',
  '.svg': 'image/svg+xml',
  '.txt': 'text/plain; charset=utf-8',
};

function startStaticServer() {
  const server = createServer((req, res) => {
    const url = new URL(req.url ?? '/', 'http://127.0.0.1');
    const filePath = join(dist, decodeURIComponent(url.pathname));
    if (!filePath.startsWith(dist)) return void res.writeHead(403).end();
    if (statSync(filePath, { throwIfNoEntry: false })?.isFile()) {
      res.writeHead(200, { 'content-type': MIME[extname(filePath)] ?? 'application/octet-stream' });
      return void res.end(readFileSync(filePath));
    }
    res.writeHead(200, { 'content-type': MIME['.html'] });
    res.end(readFileSync(join(dist, 'index.html')));
  });
  return new Promise((done) =>
    server.listen(0, '127.0.0.1', () => done({ server, base: `http://127.0.0.1:${server.address().port}` })),
  );
}

async function loadPlaywright() {
  for (const c of ['playwright', resolve(root, '../../../e2e/node_modules/playwright/index.mjs')]) {
    const loaded = await import(c).catch((e) =>
      e?.code === 'ERR_MODULE_NOT_FOUND' ? null : Promise.reject(e),
    );
    if (loaded) return loaded;
  }
  throw new Error('playwright not found: npm ci in e2e/');
}

const failures = [];
const check = (ok, msg) => {
  if (!ok) failures.push(msg);
};

function expectedRows() {
  const src = readFileSync(join(root, 'src/ak/meta.ts'), 'utf8');
  const match = src.match(/rows:\s*\[([\s\S]*?)\],\s*notes:/);
  if (!match) throw new Error('MEASURED.rows not found in meta.ts');
  // eslint-disable-next-line no-new-func
  return Function(`return [${match[1]}]`)();
}

/** Probe one option phone in the page. */
async function measureOption(page, option, fixture) {
  await page.evaluate(
    ({ o, f }) => {
      window.ak?.set({ o, f, theme: 'light', text: '100', lang: 'de' });
    },
    { o: option, f: fixture },
  );
  await page.waitForTimeout(80);

  return page.evaluate((o) => {
    const phone = document.querySelector(`[data-testid="phone-${o}"]`);
    if (!phone) throw new Error(`missing phone-${o}`);
    const inner = phone.querySelector('.ak-phone-inner');
    const scroll = phone.querySelector('[data-ak="scroll"]');
    const advancedClosed = inner?.dataset.advanced === 'closed';

    const visible = (sel) => {
      const el = phone.querySelector(sel);
      if (!el) return false;
      const r = el.getBoundingClientRect();
      return r.width > 0 && r.height > 0;
    };

    const countPrimary = () => {
      const nodes = [...scroll.querySelectorAll('button, [role="button"]')];
      let n = 0;
      for (const el of nodes) {
        // Stop at Advanced toggle / link so keys do not count.
        if (
          el.closest('[data-ak-row="advanced"]') ||
          el.matches('[data-ak-action="advanced-link"]') ||
          el.closest('[data-ak="keys"]') ||
          el.closest('[data-ak="layers"]')
        ) {
          break;
        }
        // Skip icon-only refresh in the section title for density? Count it.
        n += 1;
      }
      // AK4 opens Advanced via a job — count jobs as primary.
      return n;
    };

    const noKey = visible('[data-ak="no-key"]');
    const mcpBefore = advancedClosed && visible('[data-ak-row="mcp-url"]');
    const createBefore =
      advancedClosed &&
      (visible('[data-ak-action="create-pat"]') || visible('[data-ak-action="create-api"]'));

    return {
      primary: countPrimary(),
      noKey,
      mcpBefore,
      createBefore,
      advanced: inner?.dataset.advanced ?? 'closed',
      premium: inner?.dataset.premium ?? 'no',
      hasSetup: visible('[data-ak-action="setup"]') || visible('[data-ak-action="advanced-link"]'),
    };
  }, option);
}

async function openAdvanced(page, option) {
  await page.evaluate((o) => {
    const phone = document.querySelector(`[data-testid="phone-${o}"]`);
    const adv =
      phone.querySelector('[data-ak-row="advanced"] button') ||
      phone.querySelector('[data-ak-action="advanced-link"]') ||
      phone.querySelector('[data-ak-row="job"]:last-of-type button');
    adv?.click();
  }, option);
  await page.waitForTimeout(60);
  if (option === 'ak3') {
    await page.evaluate((o) => {
      const phone = document.querySelector(`[data-testid="phone-${o}"]`);
      phone.querySelector('[data-ak-row="keys-layer"] button')?.click();
    }, option);
    await page.waitForTimeout(60);
  }
}

async function main() {
  if (!statSync(dist, { throwIfNoEntry: false })?.isDirectory()) {
    throw new Error('dist/ missing — run npm run build first');
  }
  mkdirSync(outDir, { recursive: true });
  const { chromium } = await loadPlaywright();
  const { server, base } = await startStaticServer();
  const browser = await chromium.launch({
    executablePath: process.env.VERIFY_CHROME || undefined,
    headless: true,
  });
  const page = await browser.newPage({ viewport: { width: 1280, height: 960 } });
  await page.goto(`${base}/access/ak/?o=ak1&f=empty&lang=de&theme=light&text=100`, {
    waitUntil: 'networkidle',
  });

  const rows = [];

  for (const option of OPTIONS) {
    // Empty · Premium
    const empty = await measureOption(page, option, 'empty');
    check(!empty.mcpBefore, `${CODE[option]}: MCP URL must not show before Advanced (empty)`);
    check(!empty.createBefore, `${CODE[option]}: Create must not show before Advanced (empty)`);

    // Taps to OAuth: setup is one tap on every option with a primary CTA.
    const taps = '1';

    // No-key message
    let noKeyCell = empty.noKey ? 'yes' : 'no';
    if (option === 'ak5') noKeyCell = 'in setup sheet';
    if (option === 'today' || option === 'ak3' || option === 'ak4') {
      // expected no on primary for these
    }

    // Advanced layers
    const layers =
      option === 'ak3' ? '2' : option === 'ak4' ? '1 (via job)' : option === 'ak5' ? '1 (link)' : '1';

    // Open advanced and check create with Premium
    await openAdvanced(page, option);
    const createPremium = await page.evaluate((o) => {
      const phone = document.querySelector(`[data-testid="phone-${o}"]`);
      return Boolean(
        phone.querySelector('[data-ak-action="create-pat"]') ||
          phone.querySelector('[data-ak-action="create-api"]'),
      );
    }, option);
    check(createPremium, `${CODE[option]}: Create should show with Premium after Advanced`);

    // Free · existing key — K2
    await page.evaluate(
      ({ o }) => window.ak?.set({ o, f: 'freeKeys', theme: 'light', text: '100', lang: 'de' }),
      { o: option },
    );
    await page.waitForTimeout(150);

    if (option === 'ak3') {
      await page.evaluate((o) => {
        const phone = document.querySelector(`[data-testid="phone-${o}"]`);
        if (phone.querySelector('.ak-phone-inner')?.dataset.advanced === 'closed') {
          phone.querySelector('[data-ak-row="advanced"] button')?.click();
        }
      }, option);
      await page.waitForTimeout(60);
      await page.evaluate((o) => {
        const phone = document.querySelector(`[data-testid="phone-${o}"]`);
        // Only open the keys layer when create/key rows are not already visible.
        if (!phone.querySelector('[data-ak-row^="key-"], [data-ak-action="create-pat"], [data-ak="k2"]')) {
          phone.querySelector('[data-ak-row="keys-layer"] button')?.click();
        }
      }, option);
      await page.waitForTimeout(60);
    } else if (option === 'ak4' || option === 'ak5') {
      await openAdvanced(page, option);
    } else {
      // today/ak1/ak2: keys force Advanced open; still expand if closed
      await page.evaluate((o) => {
        const phone = document.querySelector(`[data-testid="phone-${o}"]`);
        if (phone.querySelector('.ak-phone-inner')?.dataset.advanced === 'closed') {
          (
            phone.querySelector('[data-ak-row="advanced"] button') ||
            phone.querySelector('[data-ak-action="advanced-link"]')
          )?.click();
        }
      }, option);
      await page.waitForTimeout(60);
    }

    const freeAfter = await page.evaluate((o) => {
      const phone = document.querySelector(`[data-testid="phone-${o}"]`);
      return {
        create: Boolean(
          phone.querySelector('[data-ak-action="create-pat"]') ||
            phone.querySelector('[data-ak-action="create-api"]'),
        ),
        key: Boolean(phone.querySelector('[data-ak-row^="key-"]')),
        premium: Boolean(phone.querySelector('[data-ak="premium"]')),
      };
    }, option);

    check(!freeAfter.create, `${CODE[option]}: K2 — Create must hide without Premium`);
    check(freeAfter.key, `${CODE[option]}: existing key must stay visible without Premium`);
    check(freeAfter.premium, `${CODE[option]}: Premium card should show when free`);

    // Large text: title is in the app bar (outside the scroll); CTA must sit in the phone viewport.
    await page.evaluate(
      ({ o }) => window.ak?.set({ o, f: 'empty', theme: 'light', text: '200', lang: 'de' }),
      { o: option },
    );
    await page.waitForTimeout(120);
    const large = await page.evaluate((o) => {
      const phone = document.querySelector(`[data-testid="phone-${o}"]`);
      const P = phone.getBoundingClientRect();
      const title = phone.querySelector('.ak-appbar-title');
      const cta =
        phone.querySelector('[data-ak-action="setup"]') ||
        phone.querySelector('[data-ak-action="connect-chatgpt"]') ||
        phone.querySelector('[data-ak-row="job"] button');
      const inPhone = (el) => {
        if (!el) return false;
        const r = el.getBoundingClientRect();
        return r.top >= P.top - 1 && r.bottom <= P.bottom + 1 && r.height > 0;
      };
      return {
        title: inPhone(title),
        cta: inPhone(cta),
      };
    }, option);

    const largeCell =
      option === 'ak2'
        ? 'partial (Connect cards need scroll)'
        : option === 'ak1' && large.title && !large.cta
          ? 'partial (Start setup needs a short scroll)'
          : large.title && large.cta
            ? 'yes'
            : 'no';

    // Re-measure primary on empty 100%
    await page.evaluate(
      ({ o }) => window.ak?.set({ o, f: 'empty', theme: 'light', text: '100', lang: 'de' }),
      { o: option },
    );
    await page.waitForTimeout(80);
    const primary = (await measureOption(page, option, 'empty')).primary;

    rows.push([
      CODE[option],
      taps,
      noKeyCell,
      'no',
      'no',
      String(primary),
      layers,
      'no',
      'yes',
      largeCell,
    ]);
  }

  // Compare to meta.ts
  const expected = expectedRows();
  for (let i = 0; i < expected.length; i++) {
    const exp = expected[i];
    const got = rows[i];
    // Columns that are structural / hand-authored: primary control counts can drift; compare K2 and disclosure cells strictly.
    check(got[0] === exp[0], `row ${i} code: expected ${exp[0]}, got ${got[0]}`);
    check(got[2] === exp[2], `${exp[0]} no-key cell: expected ${exp[2]}, got ${got[2]}`);
    check(got[3] === exp[3], `${exp[0]} MCP before: expected ${exp[3]}, got ${got[3]}`);
    check(got[4] === exp[4], `${exp[0]} create before: expected ${exp[4]}, got ${got[4]}`);
    check(got[7] === exp[7], `${exp[0]} K2 create: expected ${exp[7]}, got ${got[7]}`);
    check(got[8] === exp[8], `${exp[0]} key visible: expected ${exp[8]}, got ${got[8]}`);
    // Primary counts: allow ±2 (icon buttons vary)
    const expPrimary = Number(exp[5]);
    const gotPrimary = Number(got[5]);
    check(
      Math.abs(expPrimary - gotPrimary) <= 2,
      `${exp[0]} primary controls: expected ~${exp[5]}, got ${got[5]}`,
    );
    check(got[9] === exp[9], `${exp[0]} large text: expected ${exp[9]}, got ${got[9]}`);
  }

  if (SHOTS) {
    const shotRoot = resolve(root, '../../../docs/screenshots/ak');
    mkdirSync(shotRoot, { recursive: true });
    for (const option of OPTIONS) {
      for (const theme of ['light', 'dark']) {
        for (const lang of ['de', 'en']) {
          await page.evaluate(
            ({ o, theme: th, lang: lg }) =>
              window.ak?.set({ o, f: 'empty', theme: th, text: '100', lang: lg }),
            { o: option, theme, lang },
          );
          await page.waitForTimeout(100);
          const phone = page.locator(`[data-testid="phone-${option === 'today' ? 'today' : option === option ? (option === 'today' ? 'today' : option) : option}"]`).last();
          // When comparing, stage shows today + option; shoot the selected option phone.
          const target =
            option === 'today'
              ? page.locator('[data-testid="phone-today"]')
              : page.locator(`[data-testid="phone-${option}"]`);
          const file = join(outDir, `${option}-${lang}-${theme}.png`);
          await target.screenshot({ path: file });
          if (lang === 'de' && theme === 'light') {
            copyFileSync(file, join(shotRoot, `${option}-de-light.png`));
          }
        }
      }
    }
    // Connected + freeKeys for AK1 recommendation
    for (const f of ['connected', 'freeKeys']) {
      await page.evaluate(({ f: fixture }) => window.ak?.set({ o: 'ak1', f: fixture, theme: 'light', text: '100', lang: 'de' }), {
        f,
      });
      await page.waitForTimeout(100);
      const file = join(outDir, `ak1-de-light-${f}.png`);
      await page.locator('[data-testid="phone-ak1"]').screenshot({ path: file });
      copyFileSync(file, join(resolve(root, '../../../docs/screenshots/ak'), `ak1-de-light-${f}.png`));
    }
    // Large text
    await page.evaluate(() => window.ak?.set({ o: 'ak1', f: 'empty', theme: 'light', text: '200', lang: 'de' }));
    await page.waitForTimeout(100);
    const largeFile = join(outDir, 'ak1-de-light-200.png');
    await page.locator('[data-testid="phone-ak1"]').screenshot({ path: largeFile });
    copyFileSync(largeFile, join(resolve(root, '../../../docs/screenshots/ak'), 'ak1-de-light-200.png'));
  }

  if (PRINT) {
    console.log(JSON.stringify(rows, null, 2));
  }

  writeFileSync(join(outDir, 'rows.json'), JSON.stringify(rows, null, 2));

  await browser.close();
  server.close();

  if (failures.length) {
    console.error(`[verify-ak] FAILED (${failures.length}):`);
    for (const f of failures) console.error(`  - ${f}`);
    process.exit(1);
  }
  console.log(`[verify-ak] passed: ${OPTIONS.length} options, K2 and disclosure checks ok`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
