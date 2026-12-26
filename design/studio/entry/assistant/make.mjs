// The plan views are Flutter captures. Everything after checkout is an offline study.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { Buffer } from 'node:buffer';
import process from 'node:process';
import { resolve as path } from 'node:path';
import { flavours, modes, resolve } from '../../colour/palette.mjs';
import { printArt, page, out } from '../../lettering/assets.mjs';
import { groceries } from '../journey/art.mjs';
import { connection } from './art.mjs';
import { encodeFrame } from '../captures.mjs';

const directory = process.argv[2];
if (!directory) throw Error('Pass SCREENSHOT_DIR from the first trip capture suite.');
const source = name => readFileSync(new URL(name, import.meta.url), 'utf8');
const art = printArt();
const products = {
  tomatoes: art['groceries/tomato.svg'], oil: art['groceries/oil.svg'],
  bag: art['groceries/bag.svg'], milk: art['groceries/milk.svg'], bread: art['groceries/bread.svg'],
  ...groceries,
};
const money = JSON.parse(source('../../../../app/l10n/app_en.arb'));
const strings = Object.fromEntries(['premiumBuyYearlyShort', 'premiumBuyLifetimeShort'].map(key => [key, money[key]]));
const german = JSON.parse(source('../../../../app/l10n/app_de.arb'));
const messages = Object.fromEntries([
  'agentSelected', 'agentCreate', 'agentAll',
  'agentAllHelp', 'agentOnlyHelp', 'agentCreateHelp', 'agentChoose',
  'agentChooseHelp', 'agentCreatePrivate', 'agentCreateHint', 'agentReview',
  'agentAccess', 'agentAllNow', 'agentFuture', 'agentReviewOnly',
  'agentReviewCreate', 'agentReviewAll', 'agentItems', 'agentManage',
  'agentRecipient', 'agentReconnect', 'agentActive', 'agentSetupTitle',
  'agentStartTitle', 'agentStartBody', 'agentChooseTitle', 'agentChooseBody',
  'agentOther', 'agentDirectoryHelp', 'agentBackToList', 'agentDisconnectBody',
  'flatPrivate', 'consentTitle', 'consentAllow', 'consentDeny',
  'appCanTitle', 'scopeOpenid', 'scopeEmail', 'scopeProfile', 'scopeOfflineAccess',
].map(key => {
  if (!money[key] || !german[key]) throw Error('Missing translation ' + key);
  return [key, [money[key], german[key]]];
}));
const uri = svg => 'data:image/svg+xml;base64,' + Buffer.from(svg).toString('base64');

function render(compact) {
  const versions = compact ? [['Pickle', 'light'], ['Berry', 'dark']] :
    flavours.flatMap(flavour => modes.map(mode => [flavour, mode]));
  const frames = {};
  const images = { ...products };
  for (const [flavour, mode] of versions) {
    const key = flavour.toLowerCase();
    images[flavour] = art['characters/' + key + '.svg'];
    const file = suffix => path(directory, 'trip-' + key + '-' + mode + '-' + suffix);
    const regions = JSON.parse(readFileSync(file('plans.json'), 'utf8'));
    for (const button of ['offerBack', 'lifeBack', 'annual', 'lifetime', 'buyYearly', 'buyLifetime']) {
      if (!regions[button]?.every(Number.isFinite)) throw Error('Capture the latest ' + button);
    }
    const pic = name => encodeFrame(file(name + '.png'), compact ? 540 : 716, compact ? 51 : 82, '1074x2097+0+141');
    frames[flavour + mode] = {
      regions, plans: pic('plans'), life: pic('life'), colour: resolve('whole', flavour, mode),
    };
  }
  const data = { compact, versions, frames, strings, messages, connection: connection(products.tomatoes),
    images: Object.fromEntries(Object.entries(images).map(([k, svg]) => [k, uri(svg)])) };
  const doc = page(source('page.html'), source('assistant.css'),
    'const study = ' + JSON.stringify(data) + ';\n' + source('assistant.js'));
  if (/\/\*(?:STYLE|REVIEW|INTER|BRICO)\*\/|(?:href|src)="https?:/i.test(doc)) throw Error('Unresolved resource');
  const bytes = Buffer.byteLength(doc);
  const name = 'market-assistant' + (compact ? '-inline' : '') + '.html';
  console.log(name, bytes, 'bytes');
  if (compact && bytes > 510000) throw Error('Inline review too large.');
  writeFileSync(new URL(name, out), doc);
}

mkdirSync(out, { recursive: true });
render(true);
if (!process.argv.includes('--compact')) render(false);
