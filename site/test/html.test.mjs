import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import matter from 'gray-matter';
import { buildSite, guide, htmlRoutes, meta, CONTENT_DIR, REPO_DIR } from './helpers.mjs';

test('every built page has one h1 and no skipped heading levels', () => {
  const { outDir, page } = buildSite();
  for (const route of htmlRoutes(outDir)) {
    const levels = page(route).querySelectorAll('h1, h2, h3, h4, h5, h6').map((h) => Number(h.tagName[1]));
    assert.equal(levels.filter((l) => l === 1).length, 1, `${route} has one h1`);
    levels.forEach((l, i) => assert.ok(l <= (levels[i - 1] ?? 0) + 1, `${route} skips to h${l}`));
  }
});

const failsWith = (body, pattern) =>
  assert.throws(() => buildSite({ files: { 'guides/en/bad.md': guide({ locale: 'en', slug: 'bad', body }) } }), pattern);

test('a second h1 fails the build', () => failsWith('# One\n\n# Two\n', /bad\.html: expected exactly one <h1>, found 2/));
test('a skipped heading level fails the build', () => failsWith('# One\n\n### Three\n', /bad\.html: heading level skipped: <h3>/));
test('an image without alt text fails the build', () => failsWith('# One\n\n![](/favicon.png)\n', /bad\.html: <img src="\/favicon.png"> has no alt text/));
test('an external image fails the build', () => failsWith('# One\n\n![Logo](https://example.com/x.png)\n', /external resource https:\/\/example.com\/x.png/));
test('an image with alt text builds', () => {
  const { page } = buildSite({ files: { 'guides/en/ok.md': guide({ locale: 'en', slug: 'ok', body: '# One\n\n![Snacklist logo](/favicon.png)\n' }) } });
  assert.equal(page('/en/guides/ok').querySelector('main img').getAttribute('alt'), 'Snacklist logo');
});

test('OG and Twitter tags equal the frontmatter', () => {
  const { page } = buildSite();
  const sources = {
    '/de/anleitungen/siri-kurzbefehl': ['guides/de/siri-kurzbefehl.md', 'article', 'de_DE'],
    '/en/guides/siri-shortcut': ['guides/en/siri-shortcut.md', 'article', 'en_US'],
    '/de/anleitungen': ['indexes/de.md', 'website', 'de_DE'],
    '/en/guides': ['indexes/en.md', 'website', 'en_US'],
    '/impressum': ['legal/impressum.md', 'website', 'de_DE'],
    '/en/imprint': ['legal/imprint.md', 'website', 'en_US'],
  };
  for (const [route, [file, type, locale]] of Object.entries(sources)) {
    const { title, description } = matter(readFileSync(join(CONTENT_DIR, file), 'utf8')).data;
    const doc = page(route);
    assert.equal(meta(doc, 'og:title'), title, route);
    assert.equal(meta(doc, 'twitter:title'), title, route);
    assert.equal(meta(doc, 'og:description'), description, route);
    assert.equal(meta(doc, 'twitter:description'), description, route);
    assert.equal(meta(doc, 'description'), description, route);
    assert.equal(meta(doc, 'og:type'), type, route);
    assert.equal(meta(doc, 'og:locale'), locale, route);
    assert.equal(meta(doc, 'og:url'), `https://snacklist.app${route}`, route);
    assert.equal(meta(doc, 'og:site_name'), 'Snacklist', route);
    assert.equal(meta(doc, 'twitter:card'), 'summary', route);
    assert.equal(doc.querySelector('link[rel="canonical"]').getAttribute('href'), `https://snacklist.app${route}`, route);
  }
});

test('guides show the localized updated date', () => {
  const { page } = buildSite();
  assert.match(page('/de/anleitungen/siri-kurzbefehl').querySelector('main').text, /Aktualisiert: 26\. Dezember 2026/);
  assert.match(page('/en/guides/siri-shortcut').querySelector('main').text, /Updated: December 26, 2026/);
});

test('support follows the Market list and assistant controls in both languages', () => {
  const { page } = buildSite();
  for (const [lang, path] of [['de', '/support'], ['en', '/en/support']]) {
    const app = JSON.parse(readFileSync(join(REPO_DIR, 'app/l10n', `app_${lang}.arb`), 'utf8'));
    const controls = page(path).querySelectorAll('main strong').map((el) => el.text.trim());
    for (const key of ['marketCreateInvite', 'joinWithCode', 'flatJoin', 'accessTitle', 'agentCopySetup', 'agentManualSetup']) {
      assert.ok(controls.includes(app[key]), `${path}: missing ${key} (${app[key]})`);
    }
    assert.ok(controls.indexOf(app.agentCopySetup) < controls.indexOf(app.agentManualSetup), `${path}: copy before manual setup`);
    assert.doesNotMatch(page(path).querySelector('main').text, /Households|Haushalte/);
  }
  assert.doesNotMatch(page('/de/anleitungen/alexa').querySelector('main').text, /Halte den Eintrag/);
});

test('Premium expiry help explains what stays without promising a retired trip history screen', () => {
  const { page } = buildSite();
  for (const [path, id, lists, keys] of [
    ['/support', 'premium-endet', /Listen/, /Zugriffsschlüssel/],
    ['/en/support', 'premium-ends', /lists/, /access keys/],
  ]) {
    const answer = page(path).querySelector(`#${id} + p`).text;
    assert.match(answer, lists);
    assert.match(answer, keys);
    assert.doesNotMatch(answer, /Verlauf|history|shopping trips|4 (?:Wochen|weeks)/i);
  }
});

test('assistant guides start with copy and paste and use the app’s current approval controls', () => {
  const { page } = buildSite();
  for (const [lang, path] of [['de', '/de/anleitungen/claude'], ['en', '/en/guides/claude']]) {
    const app = JSON.parse(readFileSync(join(REPO_DIR, 'app/l10n', `app_${lang}.arb`), 'utf8'));
    const controls = page(path).querySelectorAll('main strong').map((el) => el.text.trim());
    for (const key of ['accessTitle', 'agentCopySetup', 'flatChooseList', 'consentAllow']) {
      assert.ok(controls.includes(app[key]), `${path}: missing ${key} (${app[key]})`);
    }
    assert.ok(controls.indexOf(app.agentCopySetup) < controls.indexOf(app.flatChooseList));
    assert.ok(controls.indexOf(app.flatChooseList) < controls.indexOf(app.consentAllow));
  }
});

test('the comparison points shoppers to the current list and assistant menus', () => {
  const { page } = buildSite();
  const main = page('/de/einkaufsliste-vergleich-bring').querySelector('main');
  const app = JSON.parse(readFileSync(join(REPO_DIR, 'app/l10n/app_de.arb'), 'utf8'));
  for (const key of ['marketCreateInvite', 'accessTitle', 'agentCopySetup']) {
    assert.ok(main.text.includes(app[key]), `comparison: missing ${key}`);
  }
  assert.doesNotMatch(main.text, /pro Haushalt|Haushaltsmitglied|Namen des Haushalts|Mehr > Zugänge/);
});

test('the root page refreshes to the German landing page and links both landing pages', () => {
  const doc = buildSite().page('/');
  assert.equal(doc.querySelector('html').getAttribute('lang'), 'de');
  assert.equal(doc.querySelector('meta[http-equiv="refresh"]').getAttribute('content'), '0; url=/de');
  assert.deepEqual(doc.querySelectorAll('a').map((a) => a.getAttribute('href')), ['/de', '/en']);
});

test('code blocks and tables can take keyboard focus, since they scroll sideways on phones', () => {
  const doc = buildSite().page('/de/anleitungen/siri-kurzbefehl');
  const scrollers = doc.querySelectorAll('main pre, main table');
  assert.ok(scrollers.length >= 3);
  for (const el of scrollers) assert.equal(el.getAttribute('tabindex'), '0', el.tagName);
});
