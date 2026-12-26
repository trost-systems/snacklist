// Rebuild the first-list review using only local Flutter captures.
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import process from 'node:process';
import { encodeFrame, silentFilm } from './captures.mjs';
import * as guide from './first-scenes.mjs';
import { writeGuide } from './guided-page.mjs';

const directory = process.argv[2];
if (!directory) throw Error('Pass SCREENSHOT_DIR from the two market_first suites.');
const direct = name => resolve(directory, name + '.png');
const file = name => direct('first-' + name);
const read = key => JSON.parse(readFileSync(resolve(directory, 'first-' + key + '.json'), 'utf8'));
const phone = '1074x2097+0+141';
const full = '100%x100%+0+0';

function watch() {
  const wait = (step, frames) => Array(frames).fill('pickle-light-' + step);
  const motion = name => Array.from({ length: 21 }, (_, i) => 'motion-' + name + '-' + i);
  const opening = [
    ...wait('welcome', 87), ...motion('begin'), ...wait('first', 76),
    ...motion('choose'), ...wait('draft', 65), ...motion('save'), ...wait('account', 65),
    ...wait('list', 84),
  ];
  const shopping = [
    ...wait('empty', 60), ...motion('add'), ...wait('saved', 59),
    ...motion('collapse'), ...wait('list', 57), ...motion('tick'), ...wait('done', 66),
    ...motion('undo'), ...wait('restored', 51),
  ];
  function film(name, sequence, posterFrame, title, caption) {
    const movie = silentFilm(file, name, sequence, 699);
    const poster = encodeFrame(file('pickle-light-' + posterFrame), 716, 82, phone);
    return `<details><summary>${title} · ${(sequence.length / 30).toFixed(1)} seconds</summary>
      <p>${caption}</p>
      <figure><video controls playsinline muted preload="none" width="716" height="1398" poster="${poster}" src="${movie}" aria-label="${title}"></video>
      <a download="${name}">Download the silent MP4</a></figure></details>`;
  }
  return film('market-first.mp4', opening, 'welcome', 'From the last drop to a saved list',
    'This device has already answered the optional usage question. Watch the real Flutter transitions up to account creation. The last cut skips sign-up and shows the same item on a signed-in list.')
    + film('market-first-shop.mp4', shopping, 'saved', 'Add, tick and undo',
      'A separate, signed-in list. Real Flutter transitions with reading pauses. No added sound.');
}

function gallery(title, blurb, views) {
  return `<details><summary>${title}</summary><p>${blurb}</p><div class="extra">${views.map(([name, label, alt, crop]) =>
    `<figure><figcaption>${label}</figcaption><img loading="lazy" src="${encodeFrame(direct(name), 716, 82, crop || phone)}" alt="${alt}"></figure>`
  ).join('')}</div></details>`;
}

function compare() {
  const compact = '960x1644+0+60';
  const german = gallery('Small phones, larger type and a wide screen',
    'The same steps in German. The controls stack when longer words or larger type need room. The small phone and tablet use the same artwork.', [
      ['small-welcome', '320 px · Welcome', 'The last drop of oil over a hot pan on a short phone.', compact],
      ['small-first', '320 px · First choice', 'The first four items and the field below them.', compact],
      ['large-first', '320 px · 200% text', 'First list with a larger heading. Scroll to the choices.', compact],
      ['largest-account', '358 px · 310% text', 'Account signup with large text in a scrollable page.'],
      ['shallow-welcome', '640 × 320 · Landscape', 'The last drop and the primary action side by side.', full],
      ['large-empty', '320 px · Empty list at 200%', 'The list header above the four choices and the first-item field.', full],
      ['wide-welcome', '1180 px · Welcome', 'The last drop next to the sign-up and sign-in actions.', full],
      ['wide-first', '1180 px · First choice', 'Constrained list content in the middle of the wide screen.', full],
    ]);
  const signed = gallery('Already signed in',
    'A shopper with no list can also reach the existing create and join routes. A failed connection keeps an unfinished draft available for retry.', [
      ['signed-in', 'First list', 'Create a list or use an invitation.'],
      ['create', 'Create a list', 'The original form allows a name and a choice of stores.'],
      ['accept', 'Join a list', 'The invitation preview identifies the list before joining.'],
      ['retry', 'Connection interrupted', 'Your list is still on this device. Try again when online.'],
    ]);
  const web = [
    ['type', 'Pixel 7 · Before sign-up', 'A typed quantity at the top of Suggestions.'],
    ['draft', 'Pixel 7 · Weekend', 'Olive oil and 2 bananas on a local list.'],
    ['signed', 'Pixel 7 · After sign-up', 'The two items are on Weekend.'],
    ['first', 'iPhone 15 · Before sign-up', 'Four quick picks in German.'],
    ['german', 'iPhone 15 · Wochenende', 'A local draft with two rows and a store.'],
    ['active', 'iPhone 15 · After sign-up', 'Olive oil and three apples on the saved list.'],
  ];
  const devices = web.every(([name]) => existsSync(file('web-' + name))) ? gallery(
    'From the device to a saved list',
    'Release web builds in simulated Chromium and WebKit phones. Each test reloaded the draft before signing up with a disposable local account. The selected store belongs to the list. Items stay unassigned until you choose a store for them.',
    web.map(([name, label, alt]) => ['first-web-' + name, label, alt, full])) : '';
  return devices + signed + german;
}

function bandsFor(step) {
  if (['draft', 'typed', 'salt', 'milk', 'paste', 'named'].includes(step)) return [172, 260, 483, 699];
  if (step === 'first') return [172, 483, 699];
  if (['options', 'picked'].includes(step)) return [322, 397, 699];
  if (['empty', 'list', 'saved', 'restored', 'done'].includes(step)) return [68, 172, 451, 555, 629, 699];
  if (['join', 'code'].includes(step)) return [190, 588, 699];
  if (['staples', 'suggest'].includes(step)) return [68, 699];
  return [699];
}

for (const compact of [true, false]) {
  if (process.argv.includes('--compact') && !compact) continue;
  writeGuide({
    id: 'first', title: 'The last drop and the first list', compact, file, guide,
    instruction: 'Tap the matching controls or use the buttons. This offline tour saves nothing.',
    measurements: key => ({ ...read(key), ...read(key + '-live') }),
    bandsFor, quality: 42, extras: () => watch() + compare(),
    style: `[data-scene=privacy] #next,[data-scene=privacy] #second{justify-content:center;color:inherit;background:transparent;border:1px solid currentColor;font-size:15px;font-weight:600}
      [data-scene=privacy] #next svg{display:none}
      @media(max-width:654px){
        .walk{gap:9px}.choices{order:6}.steps{order:0}.viewer{order:1}
        .screen{max-width:332px}
        #state{order:2}#next{order:3}#second{order:4}.meta{order:5}
      }`,
  });
}
