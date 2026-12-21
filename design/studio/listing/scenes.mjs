// One uninterrupted window into the corresponding Market Flutter test.
// All crop values here are logical pixels. Both tests capture 3×.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { LOCALES, SETS, sizeProblems } from '../../../marketing/store-screenshots/sets.mjs';
import { textProblems } from '../../../marketing/store-screenshots/captions.mjs';
import { out } from '../lettering/assets.mjs';

export const root = new URL('listing/', out);
export const copy = JSON.parse(readFileSync(new URL('copy.json', import.meta.url), 'utf8'));
export const locales = ['en-US', 'de-DE'];
export const sizes = ['appstore-iphone69', 'play-phone'];
const history = ['paste', 'bread'];

function scenes(lang) {
  const de = lang === 'de';
  const shot = 'squeeze-' + lang + '-';
  return [
    ['squeeze', 'Berry', shot + 'added', history, 360, 0, 360],
    ['suggestion', 'Lemon', shot + (de ? 'type-4' : 'type-5'), [...history, 'toothbrush'], 360, 0, 360],
    ['stops', 'Pickle', shot + 'list', history, 360, 0, 324],
    ['share', 'Tomato', 'editor-share-' + lang, ['banana'], 358, 47, 448],
  ];
}

export function records() {
  const result = [];
  for (const locale of locales) {
    const { lang } = LOCALES[locale];
    for (const set of sizes) {
      const { size, store } = SETS[set];
      assert.deepEqual(sizeProblems(set), []);
      for (const [i, [id, theme, frame, required, width, top, end]] of scenes(lang).entries()) {
        const words = copy[id][lang];
        assert.equal(words.title.length, 2);
        assert(words.alt.length <= 140);
        assert.equal(words.line.length, 2);
        for (const text of [...words.title, ...words.line, words.alt]) {
          assert(text.trim(), id);
          assert.deepEqual(textProblems(text, { store }), [], text);
        }
        assert.deepEqual(textProblems([...words.title, ...words.line].join(' '), { store }), []);
        const file = [locale, set, i + 1 + '-' + id + '.png'].join('/');
        const crop = [0, top * 3, width * 3, (end - top) * 3];
        result.push({ locale, lang, id, set, file, size, words, theme, frame: frame + '.png', required, crop });
      }
    }
  }
  return result;
}

export function strip(locale, set, width) {
  return 'proofs/' + locale + '-' + set + '-' + width + '.png';
}
