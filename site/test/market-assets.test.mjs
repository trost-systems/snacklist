import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { cp, mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { assets, mcpAssets, previews, siteCss, syncMarketAssets } from '../scripts/market-assets.mjs';
import { socialPreview } from '../social-preview.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const kit = 'design/brand/market';
const publicDir = 'site/public/market';
const digest = (data) => createHash('sha256').update(data).digest('hex');

test('shipped assets match their canonical sources and approved previews', async () => {
  await syncMarketAssets({ root, check: true });
  const source = await readFile(join(root, kit, 'components/controls.css'), 'utf8');
  const controls = await readFile(join(root, 'site/public/market-controls.css'), 'utf8');
  assert.ok(controls.includes(source), 'serve the complete shared controls in the site layer');
  const dinner = await readFile(join(root, publicDir, 'dinner.svg'), 'utf8');
  assert.match(dinner, /class="fruit"/);
  assert.doesNotMatch(dinner, /<!--PICKLE-->/);
  for (const [source, target] of Object.entries(assets)) {
    assert.deepEqual(
      await readFile(join(root, 'site/public', target)),
      await readFile(join(root, kit, source)),
      target,
    );
  }
  for (const [source, target] of Object.entries(mcpAssets)) {
    assert.deepEqual(
      await readFile(join(root, 'mcp-proxy/public/static', target)),
      await readFile(join(root, source)),
      target,
    );
  }
  for (const [name, expected] of Object.entries(previews)) {
    const image = await readFile(join(root, publicDir, name));
    assert.equal(digest(image), expected);
    assert.equal(image.readUInt32BE(16), 1200);
    assert.equal(image.readUInt32BE(20), 630);
  }
});

test('check detects stale output without writing and generation repairs it', async (t) => {
  const temp = await mkdtemp(join(tmpdir(), 'market-assets-test-'));
  t.after(() => rm(temp, { recursive: true, force: true }));
  await mkdir(join(temp, 'design/brand'), { recursive: true });
  await cp(join(root, kit), join(temp, kit), { recursive: true });
  await cp(join(root, 'site/art'), join(temp, 'site/art'), { recursive: true });
  await cp(join(root, 'site/public/kitchen'), join(temp, 'site/public/kitchen'), { recursive: true });
  await mkdir(join(temp, publicDir), { recursive: true });
  for (const name of Object.keys(previews)) await cp(join(root, publicDir, name), join(temp, publicDir, name));
  await syncMarketAssets({ root: temp });
  await syncMarketAssets({ root: temp, check: true });
  const path = join(temp, publicDir, 'sprig.svg');
  await writeFile(path, 'stale');
  await assert.rejects(syncMarketAssets({ root: temp, check: true }), /sprig\.svg/);
  assert.equal(await readFile(path, 'utf8'), 'stale');
  await syncMarketAssets({ root: temp });
  await syncMarketAssets({ root: temp, check: true });
  const proxy = join(temp, 'mcp-proxy/public/static/logo.svg');
  await writeFile(proxy, 'stale');
  await assert.rejects(syncMarketAssets({ root: temp, check: true }), /mcp-proxy.*logo\.svg/);
  assert.equal(await readFile(proxy, 'utf8'), 'stale');
  await syncMarketAssets({ root: temp });
  await syncMarketAssets({ root: temp, check: true });
  const preview = join(temp, publicDir, Object.keys(previews)[0]);
  await writeFile(preview, 'stale');
  await assert.rejects(syncMarketAssets({ root: temp, check: true }), /preview-de/);
  assert.equal(await readFile(preview, 'utf8'), 'stale');
});

test('site palette includes explicit and system modes without extra font faces', async () => {
  const source = await readFile(join(root, kit, 'foundations/market.css'), 'utf8');
  const css = siteCss(source);
  assert.equal(css, await readFile(join(root, 'site/public/market.css'), 'utf8'));
  assert.equal(css, await readFile(join(root, 'mcp-proxy/public/static/market.css'), 'utf8'));
  assert.doesNotMatch(css, /@font-face/);
  const [base, dark] = css.split('@media (prefers-color-scheme: dark)');
  for (const name of ['pickle', 'berry', 'lemon', 'tomato']) {
    const automatic = `[data-market="whole"][data-theme="${name}"]:not([data-mode])`;
    assert.ok(base.includes(automatic));
    assert.ok(dark.includes(automatic));
    assert.ok(base.includes(`[data-theme="${name}"][data-mode="light"]`));
    assert.ok(base.includes(`[data-theme="${name}"][data-mode="dark"]`));
    const paletteBody = (text, selector) => {
      const position = text.indexOf(selector);
      assert.notEqual(position, -1, selector);
      const open = text.indexOf('{', position);
      return text.slice(open + 1, text.indexOf('}', open)).trim();
    };
    for (const mode of ['light', 'dark']) {
      const selector = `[data-market="whole"][data-theme="${name}"][data-mode="${mode}"]`;
      assert.equal(paletteBody(mode === 'light' ? base : dark, automatic), paletteBody(source, selector));
    }
  }
});

test('localized preview metadata is complete and safe', async () => {
  for (const locale of ['de', 'en']) {
    const html = socialPreview({ siteUrl: 'https://snacklist.app/', locale });
    const name = Object.keys(previews).find((file) => file.startsWith(`preview-${locale}-`));
    const url = `https://snacklist.app/market/${name}`;
    assert.equal(html.split(url).length - 1, 2);
    for (const field of [
      'og:image:type',
      'og:image:width',
      'og:image:height',
      'og:image:alt',
      'twitter:image:alt',
      'summary_large_image',
    ])
      assert.ok(html.includes(field), field);
    assert.match(html, /content="1200"/);
    assert.match(html, /content="630"/);
    assert.equal((await readFile(join(root, publicDir, name))).length > 0, true);
  }
  assert.throws(() => socialPreview({ siteUrl: 'http://example.com', locale: 'de' }), /HTTPS/);
  assert.throws(() => socialPreview({ siteUrl: 'https://x.example', locale: 'toString' }), /locale/);
  assert.throws(() => socialPreview({ siteUrl: 'https://user:pass@x.example', locale: 'de' }), /credentials/);
});
