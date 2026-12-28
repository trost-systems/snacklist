// Market exports use the real layout for each device, including a landscape
// two-column list on a 10-inch Android tablet. Keep the four-cover studio
// study independent from these six-frame store sequences.
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { coverTab } from '../../design/studio/listing/draw.mjs';
import { marketCaptionsFor } from './captions.mjs';
import { FEATURE_GRAPHIC, ICON, LOCALES, MARKET_SETS, SETS, marketSize, sizeProblems } from './sets.mjs';
import { renderFrame, sha256 } from './market/frame.mjs';

const root = join(import.meta.dirname, '../..');
const appleIcon = 'ios/Runner/Assets.xcassets/AppIcon.appiconset/AppIcon-1024.png';
const playIcon = 'design/brand/market/lettering/symbol/avatar-512.png';

function master(path, ...copies) {
  const bytes = readFileSync(join(root, path));
  for (const copy of copies) assert(bytes.equals(readFileSync(join(root, copy))), `${copy} differs from ${path}`);
  return bytes;
}

export function appleReference(out) {
  const source = 'app/' + appleIcon;
  const bytes = master(source, 'design/app-icon/market/' + appleIcon);
  const file = 'reference/ios-1024.png';
  mkdirSync(join(out, 'reference'), { recursive: true });
  writeFileSync(join(out, file), bytes);
  return { file, source, sha256: sha256(bytes), width: 1024, height: 1024, purpose: 'bundled icon, reference only' };
}

export function marketPlan({ stores, sets, only }) {
  const frames = [];
  for (const [set, { shots, slot }] of Object.entries(MARKET_SETS)) {
    const { store } = SETS[set];
    if (!stores.includes(store) || !sets.includes(set)) continue;
    const size = marketSize(set);
    if (store === 'play') {
      const [short, long] = [...size].sort((a, b) => a - b);
      assert(short >= 1080 && long <= (SETS[set].text ? 3840 : 7680) && short * 16 === long * 9, set);
    } else assert.deepEqual(sizeProblems(set), []);
    for (const [i, shot] of shots.entries()) {
      if (!only.length || only.includes(shot)) frames.push({ store, set, shot, order: i + 1, slot, size });
    }
  }
  if (stores.includes('play')) {
    frames.push({ store: 'play', set: 'play-feature-graphic', shot: 'feature', order: 1, slot: 'featureGraphic', size: FEATURE_GRAPHIC.size });
    frames.push({ store: 'play', set: 'play-icon', shot: 'icon', order: 1, slot: 'icon', size: ICON.size });
  }
  return frames;
}

export async function marketFrames({ browser, locale, stores, sets, only, out }) {
  const words = marketCaptionsFor(locale);
  const { lang } = LOCALES[locale];
  const tab = await coverTab(browser);
  const made = [];
  try {
    for (const frame of marketPlan({ stores, sets, only })) {
      const { set, shot, order, size } = frame;
      const { h, s, alt, status } = words[shot];
      const name = { icon: 'play/icon-512', feature: 'play/feature-graphic' }[shot] ?? `${set}/${order}-${shot}`;
      const file = join(out, locale, name + '.ON-HOLD.png');
      mkdirSync(dirname(file), { recursive: true });
      const caption = SETS[set]?.text === false ? '' : [...h, ...s].join(' / ');
      const entry = { ...frame, file, locale, caption, status, alt };
      if (shot === 'icon') {
        const bytes = master(playIcon, 'app/web/icons/Icon-512.png', 'design/app-icon/market/web/icons/Icon-512.png');
        assert(bytes.length <= 1024 * 1024);
        writeFileSync(file, bytes);
        made.push({ ...entry, source: playIcon, text: 0 });
      } else {
        const proof = await renderFrame({ tab, file, out, set, lang, id: shot, words: words[shot], size });
        made.push({ ...entry, ...proof });
      }
    }
  } finally {
    await tab.close();
  }
  return made;
}
