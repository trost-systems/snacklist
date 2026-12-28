import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { captionProblems, marketCaptionsFor } from '../captions.mjs';
import { marketPlan } from '../market.mjs';
import { LOCALES, MARKET_SETS, SETS, STORES, marketSize } from '../sets.mjs';
import { checkSequence } from './check.mjs';
import { windowFor } from './frame.mjs';

const sets = Object.keys(MARKET_SETS);
const locales = Object.keys(LOCALES);
const plan = marketPlan({ stores: STORES, sets, only: [] });

test('six shots per display, with a different story on larger screens', () => {
  assert.deepEqual(captionProblems(), []);
  assert.equal(plan.length, 32);
  for (const set of sets) {
    const row = plan.filter(f => f.set === set);
    assert.deepEqual(row.map(f => f.order), [1, 2, 3, 4, 5, 6]);
    const phone = ['play-phone', 'appstore-iphone69'].includes(set);
    assert.deepEqual(row.map(f => f.shot), ['drop', 'together', 'lists', 'stores',
      ...(phone ? ['usual', 'undo'] : ['details', 'bring'])]);
  }
  assert.deepEqual(plan.slice(-2).map(f => f.size), [[1024, 500], [512, 512]]);
  assert.deepEqual(marketPlan({ stores: ['appstore'], sets, only: ['lists'] }).map(f => f.order), [3, 3]);
});

test('each crop is inside a real device capture, with unmodified Play tablet geometry', () => {
  for (const { lang } of Object.values(LOCALES)) {
    for (const [set, { shots, raw: [w, h] }] of Object.entries(MARKET_SETS)) {
      const [width, height] = marketSize(set);
      for (const shot of shots) {
        const [x, y, cw, ch] = windowFor(set, shot, lang);
        assert(x >= 0 && y >= 0 && cw >= width && ch > 0 && x + cw <= w && y + ch <= h);
        if (SETS[set].text) assert(Math.round(ch * width / cw) < height);
        else assert.deepEqual([x, y, cw, ch], [0, 0, width, height]);
      }
    }
  }
});

test('the default verifier rejects missing, reordered, renamed or unheld artwork', () => {
  const files = locales.flatMap(locale => plan.map(({ size: [width, height], ...f }) => {
    const { h, s, alt, status } = marketCaptionsFor(locale)[f.shot];
    const name = f.shot === 'icon' ? 'play/icon-512' : f.shot === 'feature' ? 'play/feature-graphic' : `${f.set}/${f.order}-${f.shot}`;
    return { ...f, locale, width, height, status, alt, file: `${locale}/${name}.ON-HOLD.png`, text: 0,
      caption: SETS[f.set]?.text === false ? '' : [...h, ...s].join(' / ') };
  }));
  const approval = { status: 'on-hold', owner: 'pending', legal: 'pending', release: 'pending',
    accountInventory: 'unverified', uploadAuthorized: false };
  const manifest = { market: true, premiumLabel: false, approval, files, scope: { stores: STORES, locales, sets, shots: [] } };
  checkSequence(manifest);
  for (const mutate of [
    m => m.market = false, m => m.premiumLabel = true,
    m => m.files.pop(), m => m.files.reverse(), m => m.files[0].file = 'wrong.png',
    m => m.files[0].status = 'approved', m => m.approval.uploadAuthorized = true,
    m => m.files[0].order++, m => m.files[0].width--, m => m.files[0].text = 21,
    m => m.files[0].alt = 'wrong language', m => m.scope.locales.pop(),
  ]) {
    const broken = structuredClone(manifest);
    mutate(broken);
    assert.throws(() => checkSequence(broken));
  }
});

test('both stores explain per-list sharing in each shopper language', () => {
  const base = new URL('../../../app/fastlane/metadata/', import.meta.url);
  for (const locale of locales) {
    for (const file of [locale + '/description.txt', 'android/' + locale + '/full_description.txt']) {
      const text = readFileSync(new URL(file, base), 'utf8');
      assert.match(text, locale === 'de-DE' ? /Jede Liste startet privat/ : /Every list starts out private/);
      assert.doesNotMatch(text, /Haushalt|households?|trip mode|purchase history|Einkaufsmodus|Einkaufsverlauf/i);
      assert.match(text, /SNACKLIST PREMIUM/);
      assert.match(text, /https:\/\/snacklist\.app\//);
    }
  }
});
