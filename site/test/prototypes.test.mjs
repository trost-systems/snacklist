// Design rounds in public/prototypes/ stay out of dist (they are not site pages) and the
// local preview still serves them from public/.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { buildSite } from './helpers.mjs';
import { startPreview } from '../scripts/preview.mjs';

test('the download-card round is not copied into dist, and the preview still serves it', async () => {
  const { outDir } = buildSite();
  assert.equal(existsSync(join(outDir, 'prototypes')), false);
  const server = await startPreview({ dir: outDir, port: 0 });
  try {
    const res = await fetch(`http://127.0.0.1:${server.address().port}/prototypes/dk`);
    assert.equal(res.status, 200);
    const html = await res.text();
    assert.match(html, /data-id="dk1"/);
    assert.match(html, /data-id="dk5"/);
    assert.match(html, /name="robots" content="noindex"/);
    assert.doesNotMatch(html, /ab 16 Jahren|aged 16/);
    assert.match(html, /https:\/\/apps\.apple\.com\/app\/id6832756448/);
    assert.match(html, /https:\/\/play\.google\.com\/store\/apps\/details\?id=com\.snacklist\.app/);
    assert.match(html, /https:\/\/app\.snacklist\.app/);
    assert.match(html, /data-qr="https:\/\/snacklist\.app\/app"/);
    assert.doesNotMatch(html, /posthog|google-analytics|gtag/i);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
