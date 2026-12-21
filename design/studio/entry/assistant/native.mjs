// Compare grants using Flutter captures from one account. Changing the
// number of selected lists preserves the private creation choice.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import process from 'node:process';
import { resolve } from '../../colour/palette.mjs';
import { out, page } from '../../lettering/assets.mjs';
import { encodeFrame } from '../captures.mjs';

const directory = process.argv[2];
if (!directory) throw Error('Pass the SCREENSHOT_DIR used by the assistant tests.');
const options = [
  ['setup', '358 px'], ['small', '320 px'], ['large', '160%'],
];
const grants = ['one', 'two', 'three'];
const screens = {
  en: {
    tabs: ['Setup', 'One list', 'Two lists', 'All three', 'All + future'],
    names: ['Groceries', 'Groceries and Cabin trip', 'All three lists by name'],
    first: 'After purchase', other: 'Another assistant', setup: 'pickle',
    future: 'All current and future lists', includes: 'Includes lists you create or join later',
    only: 'Only these lists', create: 'Can also create private lists',
    jump: 'Skip to second screen ↓', back: 'Back to choices ↑',
  },
  de: {
    tabs: ['Start', 'Eine Liste', 'Zwei Listen', 'Alle drei', 'Auch künftige'],
    names: ['Einkauf', 'Einkauf und Ausflug', 'Alle drei Listen einzeln ausgewählt'],
    first: 'Nach dem Kauf', other: 'Anderer Assistent', setup: 'berry',
    future: 'Alle aktuellen und künftigen Listen', includes: 'Auch später erstellte und geteilte Listen',
    only: 'Nur die ausgewählten Listen', create: 'Darf auch private Listen erstellen',
    jump: 'Zum zweiten Bild ↓', back: 'Zur Auswahl ↑',
  },
};

function frame(file, label, link, jump, id) {
  const small = file.includes('-lemon');
  const width = small ? 320 : 358;
  const permission = file.startsWith('access-') || file.startsWith('review-');
  const height = small ? 568 : permission ? 719 : 699;
  const crop = (width * 3) + 'x' + (height * 3) + '+0+' + (small ? 0 : 141);
  const uri = encodeFrame(join(directory, file + '.png'), width * 3, 90, crop);
  return `<figure><figcaption id="${id}" tabindex="-1">${label}
    <a href="#${link}">${jump}</a></figcaption>
    <img alt="${label} · Flutter" src="${uri}" width="${width}" height="${height}"></figure>`;
}

function pairs([lang, t]) {
  const suffix = lang === 'en' ? '-en' : '';
  const variants = [t.setup, 'lemon' + suffix, 'tomato' + suffix];
  function section(key, name, left, right, a, b) {
    const id = key + '-' + lang;
    return `<section aria-label="${name}" lang="${lang}" id="${id}" ${id === 'setup-en' ? '' : 'hidden'}>
      ${frame(a, left, id + '-second', t.jump, id + '-first')}
      ${frame(b, right, 'actions', t.back, id + '-second')}</section>`;
  }
  function access(key, name, left, right) {
    return section(key, name, left, right, 'access-' + key + '-' + lang, 'review-' + key + '-' + lang);
  }
  return [
    ...options.map(([key, name], i) => section(key, name, t.first, t.other,
      'setup-' + variants[i], 'manual-' + variants[i])),
    ...grants.flatMap((grant, i) => ['create', 'only'].map(choice =>
      access(grant + '-' + choice, t.tabs[i + 1], t.names[i], t[choice]))),
    access('future', t.tabs[4], t.future, t.includes),
  ].join('');
}

const button = (label, i) => `<button aria-pressed="${!i}" aria-controls="screens">${label}</button>`;
const html = `<!doctype html>
<html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Snacklist · Assistant setup in Flutter</title>
<style>/*STYLE*/</style>
<header><h1>Connect an assistant</h1><button id="language" lang="de">Deutsch</button></header>
<p>Compare the Flutter screens with sample data. The pictures are static.</p>
<nav id="actions" tabindex="-1" aria-label="Screen pairs">
  <div>${screens.en.tabs.map(button).join('')}</div>
</nav>
<div class="option">
  <div id="sizes" role="group" aria-label="Display">${options.map(([, label], i) => button(label, i)).join('')}</div>
  <label hidden><input type="checkbox" checked><b>Create private lists</b></label>
  <span role="status"></span>
</div>
<main id="screens">${Object.entries(screens).map(pairs).join('')}</main>
<template><!--LICENSES--></template><script>/*REVIEW*/</script></html>`;

const tokens = mode => Object.entries(resolve('whole', 'Pickle', mode))
  .map(([role, hex]) => '--' + role + ':' + hex).join(';');
const style = `
@font-face{font-family:Inter;src:url(data:font/woff2;base64,/*INTER*/) format("woff2");font-weight:100 900}
@font-face{font-family:Bricolage;src:url(data:font/woff2;base64,/*BRICO*/) format("woff2");font-weight:200 800}
:root{color-scheme:light dark;font:15px/1.4 Inter,system-ui,sans-serif;${tokens('light')}}
@media(prefers-color-scheme:dark){:root{${tokens('dark')}}}
body{margin:0 auto;max-width:740px;padding:14px;color:var(--text);background:var(--paper)}
h1{font:800 clamp(24px,4vw,32px)/1.1 Bricolage,system-ui,sans-serif;letter-spacing:-.03em;margin:8px 0}
p{margin:0 0 16px;text-wrap:pretty;color:var(--detail)}
header,nav div:not([hidden]),.option:not([hidden]),label:not([hidden]),#sizes:not([hidden]){display:flex;flex-wrap:wrap;align-items:center;gap:6px}
header{flex-wrap:nowrap;justify-content:space-between;margin-bottom:6px}
#language{font-size:14px;border:0;text-decoration:underline;text-underline-offset:3px}
nav button{flex:1}
nav:lang(de) button{font-size:14px}
#sizes button{min-width:76px;font-size:14px}
label b{font-weight:650}
figure a{display:none}
button,label{box-sizing:border-box;color:inherit;min-height:48px;background:transparent;
font:inherit;font-weight:650;cursor:pointer;padding:7px 10px;border-radius:12px 5px}
button{border:1px solid var(--boundary)}
button[aria-pressed=true]{color:var(--on-selection);background:var(--selection);border-color:var(--on-selection)}
button:focus-visible,input:focus-visible,a:focus-visible{outline:3px solid var(--focus);outline-offset:2px}
.option{border-bottom:1px solid var(--divider);margin-top:9px;padding:5px 0;min-height:48px}
.option span:empty{display:none}
.option span{font-size:14px;color:var(--detail);flex:1 1 270px;text-wrap:pretty}
label{padding-inline:4px 12px}
input{width:21px;height:21px;accent-color:var(--text);cursor:pointer}
section:not([hidden]){display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:18px}
figure{margin:14px 0 0;display:grid;grid-template-rows:1fr auto;text-align:center;justify-items:center}
figcaption{font-size:14px;font-weight:650;margin-bottom:8px;text-wrap:balance}
img{max-width:100%;height:auto;outline:1px solid var(--boundary);border-radius:16px 6px}
@media(max-width:639px){section:not([hidden]){grid-template-columns:1fr;gap:8px}
nav div:not([hidden]){display:grid;grid-template-columns:repeat(6,1fr)}
nav button{padding:5px 3px;font-size:14px;grid-column:span 2}
nav button:nth-child(n+4){grid-column:span 3}
figcaption{display:flex;align-items:center;justify-content:space-between;gap:12px;width:100%;text-align:left}
figure a{display:flex;align-items:center;min-height:48px;color:inherit;text-underline-offset:3px;text-align:right}
figure img{max-width:min(100%,358px)}
#sizes{width:100%}#sizes button{flex:1}
.option{min-height:76px;align-content:center}}
`;


const script = `
const buttons = [...document.querySelectorAll('nav button')];
const sizes = document.getElementById('sizes');
const variants = [...sizes.children];
const create = document.querySelector('input');
const hint = document.querySelector('.option span');
const language = document.getElementById('language');
const names = ${JSON.stringify(screens)};
const setup = ${JSON.stringify(options.map(([key]) => key))};
const grants = ${JSON.stringify(grants)};
let selected = 0;
let size = 0;
let lang = 'en';
language.addEventListener('click', () => {
  const de = lang === 'en';
  lang = de ? 'de' : 'en';
  document.documentElement.lang = lang;
  document.querySelector('h1').textContent = de ? 'Assistent einrichten' : 'Connect an assistant';
  document.querySelector('p').textContent = de
    ? 'Vergleiche die App-Ansichten mit Beispieldaten. Die Bilder sind statisch.'
    : 'Compare the Flutter screens with sample data. The pictures are static.';
  document.querySelector('nav').setAttribute('aria-label', de ? 'Bildpaare' : 'Screen pairs');
  document.querySelector('label b').textContent = de ? 'Private Listen erstellen' : 'Create private lists';
  sizes.setAttribute('aria-label', de ? 'Ansicht' : 'Display');
  buttons.forEach((button, index) => { button.textContent = names[lang].tabs[index]; });
  language.textContent = de ? 'English' : 'Deutsch';
  language.lang = de ? 'en' : 'de';
  show();
});
function show() {
  const named = selected > 0 && selected <= grants.length;
  const key = selected === 0 ? setup[size] : named
    ? grants[selected - 1] + (create.checked ? '-create' : '-only') : 'future';
  for (const section of document.querySelectorAll('section')) section.hidden = section.id !== key + '-' + lang;
  buttons.forEach((button, index) => button.setAttribute('aria-pressed', index === selected));
  variants.forEach((button, index) => button.setAttribute('aria-pressed', index === size));
  sizes.hidden = selected !== 0;
  create.parentElement.hidden = !named;
  const de = lang === 'de';
  if (!selected) {
    hint.textContent = '';
  } else if (!named) {
    hint.textContent = de
      ? 'Der Assistent darf private Listen erstellen und auf alle Listen zugreifen, denen du künftig beitrittst.'
      : 'This includes creating private lists and accessing any lists you join later.';
  } else if (create.checked) {
    hint.textContent = de
      ? 'Nur private Listen, die dieser Assistent hier erstellt, kommen automatisch dazu.'
      : 'Only private lists created through this connection are added automatically.';
  } else {
    hint.textContent = de
      ? 'Der Assistent sieht nur die ausgewählten Listen, auch wenn du später weiteren beitrittst.'
      : 'Only the lists you checked. Joining another list later won’t share it with this assistant.';
  }
}
buttons.forEach((button, index) => button.addEventListener('click', () => { selected = index; show(); }));
variants.forEach((button, index) => button.addEventListener('click', () => { size = index; show(); }));
create.addEventListener('change', show);
show();
`;
mkdirSync(out, { recursive: true });
writeFileSync(new URL('market-assistant-flutter.html', out), page(html, style, script));
