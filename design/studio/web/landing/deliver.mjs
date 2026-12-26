import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { deliver } from '../../delivery.mjs';
import { out, page } from '../../lettering/assets.mjs';
import { signature } from '../../lettering/signatures.mjs';
import { libraryArt } from '../../review/product-art.mjs';
import { requiredProduct } from '../products.mjs';
import { embedded, marketCss, read, uri, wholeCss } from '../assets.mjs';

const packs = ['en','de'].map(lang => JSON.parse(read('../../../app/l10n/app_' + lang + '.arb')));
const words = Object.fromEntries([
  'marketTheme','marketPickle','marketBerry','marketLemon','marketTomato','appearance','themeLight','themeDark',
  'fieldProperties','cancel','done','reminderWhen','reminderDayBefore','reminderOnTheDay',
  'reminderHour','reminderMinute','save','retry',
].map(key => [key, packs.map(pack => pack[key])]));
Object.assign(words, {
  title:['Saturday shop · Snacklist','Einkauf am Samstag · Snacklist'],
  list:['Saturday shop','Einkauf am Samstag'],
  milk:['Oat milk','Hafermilch'],
  check:['Oat milk bought','Hafermilch gekauft'],
  edit:['Edit oat milk','Hafermilch bearbeiten'],
  example:['e.g. Barista','z. B. Barista'],
  empty:['',''],
  back:['Back on the list.','Wieder auf der Liste.'],
  bought:['Oat milk checked off.','Hafermilch abgehakt.'],
  detailsSaved:['Details saved.','Eigenschaften gespeichert.'],
  detailsRemoved:['Details removed.','Eigenschaften entfernt.'],
  cancelled:['Changes discarded.','Änderungen verworfen.'],
  remind:['Remind me','Mich erinnern'],
  before:['Friday at {time}','Freitag um {time} Uhr'],
  today:['Saturday at {time}','Samstag um {time} Uhr'],
  current:['Currently','Aktuell'],
  off:['Reminder off','Erinnerung aus'],
  invalid:['Enter an hour from 0 to 23.','Gib eine Stunde von 0 bis 23 ein.'],
  saving:['Saving…','Speichere…'],
  saved:['Saved.','Gespeichert.'],
  failed:['Couldn’t save. Your changes are still here.','Speichern fehlgeschlagen. Deine Änderungen sind noch da.'],
  demo:['Just a demo. No reminders are sent.','Nur ein Beispiel. Du bekommst keine Erinnerung.'],
  next:['Next save','Beim Speichern'],
  normal:['Normal','Normal'],
  fail:['Fail once','Fehler testen'],
});
for (const [key,pair] of Object.entries(words)) {
  assert(pair.length === 2 && pair.every(s => typeof s === 'string'), 'Missing control text ' + key);
}
const html = read('landing/controls.html');
for (const match of html.matchAll(/data-label="(\w+)"/g)) assert(words[match[1]]);
const script = read('landing/controls.js');
const example = assets => html.replace('/*REVIEW*/', () =>
  'const words = ' + embedded(words) + ';\nconst art = ' + embedded(assets) + ';\n' + script);
const css = wholeCss();
const entries = [
  ['WEB.md', read('landing/WEB.md')],
  ['controls.css', read('controls.css')],
  ['market.css', css],
  ['art/last-drop.svg',read('../campaign/last-drop.svg')],
  ['fonts/LICENCES.txt', new URL('foundations/fonts/LICENCES.txt', out)],
];
assert.equal((css.match(/\[data-market=/g) ?? []).length,8);
const fonts = Array.from(css.matchAll(/url\('\.\/(fonts\/[a-z0-9-]+\.woff2)'\)/g), match => match[1]);
assert.equal(fonts.length,2);
for (const font of fonts) entries.push([font, new URL('foundations/' + font, out)]);
const linked = {};
const inline = {};
function resource(key,path,svg) {
  linked[key] = path;
  inline[key] = uri(svg);
}
for (const edition of ['full','reverse','ink']) {
  for (const cut of ['horizontal','horizontal-small']) {
    const svg = signature('sprig',cut,edition);
    const path = 'logos/' + cut + '-' + edition + '.svg';
    entries.push([path,svg]);
    if (cut === 'horizontal-small' && edition !== 'ink') resource(edition,path,svg);
  }
}
for (const language of ['en','de']) {
  const name = 'market-kitchen-' + language + '.html';
  const file = new URL(name,out);
  assert(readFileSync(file, 'utf8').includes('<html lang="' + language + '">'));
  entries.push([name,file]);
}

const library = libraryArt();
for (const name of ['pickle','berry','lemon','tomato','oat-milk']) {
  const svg = name === 'oat-milk' ? requiredProduct('Oat milk').svg : library['characters/' + name + '.svg'];
  assert(svg);
  const path = 'art/' + name + '.svg';
  entries.push([path, svg]);
  resource(name,path,svg);
}

// Put an identical one-file proof beside the archive for offline inspection.
// The example inside the ZIP keeps readable file paths for integration.
entries.push(['example.html',example(linked)]);
const source = example(inline)
  .replace('<link rel="stylesheet" href="market.css">','<style>/*STYLE*/</style>')
  .replace('<link rel="stylesheet" href="controls.css">','<template id="licences"><!--LICENSES--></template>');
assert(!/["'](?:art|logos)\/|\/\*REVIEW\*\//.test(source));
writeFileSync(new URL('market-controls-web.html',out),page(source,marketCss(),''));
deliver('Snacklist-Web-Study.zip',entries,{reproducible:true});
