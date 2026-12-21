// Rebuild the offline handoff from the app's Flutter frames and measured targets.
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import process from 'node:process';
import * as guide from './sharing-scenes.mjs';
import { encodeFrame, silentFilm } from './captures.mjs';
import { writeGuide } from './guided-page.mjs';

const directory = process.argv[2];
if (!directory) throw Error('Pass SCREENSHOT_DIR from market_sharing_test.dart.');
const file = (name, ext = 'png') => resolve(directory, 'sharing-' + name + '.' + ext);
const read = name => JSON.parse(readFileSync(file(name, 'json'), 'utf8'));
const crop = '1074x2097+0+141';

function watch() {
  const wait = (phone, step, frames) => Array(frames).fill(phone + '-' + step);
  const peter = (step, frames) => wait('pickle-light', step, frames);
  const lea = (step, frames) => wait('berry-dark', step, frames);
  const motion = name => Array.from({ length: 19 }, (_, i) => 'motion-' + name + '-' + i);
  const sequence = [
    ...peter('list', 27), ...motion('open'), ...peter('picker', 55),
    ...motion('details'), ...peter('details', 56), ...motion('invite'),
    ...peter('invite', 102), ...motion('confirm'), ...peter('confirm', 65),
    ...motion('send'), ...peter('sent', 48), ...lea('receive', 58),
    ...motion('receive'), ...lea('offer', 72), ...motion('accept'),
    ...lea('arrived', 47), ...motion('showShared'), ...lea('shared', 75),
  ];
  const movie = silentFilm(file, 'market-sharing.mp4', sequence, 699);
  const poster = encodeFrame(file('pickle-light-picker'), 716, 82, crop);
  return `<details><summary>Watch Peter invite Lea · ${(sequence.length / 30).toFixed(1)} seconds</summary>
    <p>Peter uses Pickle. When the colour turns to Berry, you’re on Lea’s phone. The taps and transitions run at their original speed, with pauses for reading.</p>
    <figure><video controls playsinline muted preload="none" width="716" height="1398" poster="${poster}" src="${movie}" aria-label="Peter invites Lea to Cabin trip. Lea opens the invitation and joins."></video>
    <a download="market-sharing.mp4">Download the silent MP4</a></figure></details>`;
}

function gallery(title, blurb, views) {
  return `<details><summary>${title}</summary><p>${blurb}</p><div class="extra">${views.map(([name, label, alt, area]) =>
    `<figure><figcaption>${label}</figcaption><img loading="lazy" src="${encodeFrame(file(name), 716, 82, area || crop)}" alt="${alt}"></figure>`
  ).join('')}</div></details>`;
}

function compare() {
  const grouped = gallery('Compare a household invitation',
    'Home contains Groceries and Bakery. Anyone who joins Home gets access to both. The warning changes before Peter creates an invitation.',
    [
      ['grouped-lists', 'Home · two lists', 'The household manages members and invitations for both lists.'],
      ['grouped-invite', 'Home · invite scope', 'Home shares every list in this household. The group link is a separate choice.'],
    ]);
  const small = '960x1461+0+141';
  const large = gallery('Read it in German at larger text sizes',
    'The header stays within reach while the page scrolls. A long name gets room to wrap. Both choices stay visible on the portrait confirmation.',
    [
      ['de-320-lists', '320 px · 200% · Lists', 'Large list titles with separate controls for managing them.', small],
      ['de-320-manage', '320 px · 200% · Members', 'Invite moves below Members and fills the available width.', small],
      ['de-358-invite', '358 px · 310% · Invite', 'Full destination name above the sharing explanation.'],
      ['de-358-confirm', '358 px · 310% · Confirmation', 'Long recipient and destination scroll above the two fixed actions.'],
    ]);
  const web = [
    ['web-lists', 'Pixel 7 · Mia’s lists', 'Mia keeps Gifts private. Groceries is still her voice default.'],
    ['web-invite', 'Pixel 7 · Cabin trip', 'Mia can invite one of the people she shops with.'],
    ['web-waiting', 'iPhone 15 · Noah’s list', 'An invitation is waiting. The names stay inside Lists.'],
    ['web-offer', 'iPhone 15 · Noah’s choice', 'Noah sees an offer from Mia. His Weekend list stays private.'],
    ['web-declined', 'iPhone 15 · Declined', 'The offer is gone. Noah keeps Groceries and Weekend.'],
    ['web-arrived', 'iPhone 15 · Accepted', 'On a second invitation Noah joins the list. First steps names the list and Charcoal is ready to shop.'],
    ['web-joined', 'iPhone 15 · Joined', 'Cabin trip now has two shoppers.'],
    ['web-return', 'iPhone 15 · Back to Groceries', 'Noah switches back to his original shopping list.'],
  ];
  const browserGallery = (title, blurb, views) => views.every(([key]) => existsSync(file(key)))
    ? gallery(title, blurb, views.map(view => [...view, '100%x100%+0+0'])) : '';
  return grouped + large
    + browserGallery('Compare two signed-in phones',
      'A separate local test with simulated phones, Chromium in light mode and WebKit in dark mode. These accounts only contain fictional groceries.', web)
    + browserGallery('When the connection drops',
      'We interrupted one request on each phone. Try again only reloads that section. Neither shopper had to start over.', [
        ['web-partners', 'Pixel 7 · Finding a shopper', 'Mia can reload names without creating a link or sending an invitation.'],
        ['web-incoming', 'iPhone 15 · Finding an invitation', 'Noah can reload invites without accepting one. His current lists remain available.'],
      ]);
}

for (const compact of [true, false]) {
  writeGuide({
    id: 'sharing', title: 'Invite Lea to Cabin trip', compact, file, guide,
    instruction: 'Use the buttons or tap the matching controls in the frame. Nothing is sent.',
    measurements: key => ({ ...read(key), ...read(key + '-guest') }),
    bandsFor: step => ['ticket', 'copied'].includes(step) ? [630, 699]
      : ['list', 'receive'].includes(step) ? [68, 699] : [699],
    extras: () => watch() + compare(),
  });
}
