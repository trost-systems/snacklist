import { resolve } from '../colour/palette.mjs';
import { page } from '../lettering/assets.mjs';
import { locales, sizes } from './scenes.mjs';

export const fonts = `
@font-face{font-family:"Bricolage Grotesque";font-weight:200 800;src:url(data:font/woff2;base64,/*BRICO*/)}
@font-face{font-family:Inter;font-weight:100 900;src:url(data:font/woff2;base64,/*INTER*/)}`;

const escape = text => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('"', '&quot;');
const palette = resolve('whole', 'Tomato', 'light');
const css = fonts + `
* {box-sizing:border-box}
body {font:500 16px/1.5 Inter,sans-serif;background:${palette.paper};color:${palette.text};margin:0}
main {max-width:1180px;padding:20px clamp(14px,3vw,32px);margin:auto}
header,footer,.controls,section h2 {display:flex;align-items:center;gap:12px;flex-wrap:wrap}
header {padding-bottom:14px;border-bottom:1px solid ${palette.divider}}
h1,h2 {font:800 21px/1.2 "Bricolage Grotesque",sans-serif;margin:0}
h1 {display:flex;align-items:center;gap:20px;margin-right:auto}
h1 span {border-left:1px solid ${palette.divider};padding-left:20px}
h1 img {width:140px}
label {position:relative;display:grid;place-items:center;min-height:48px;min-width:48px;font-weight:700;font-size:.92rem}
input {position:absolute;width:100%;height:100%;margin:0;inset:0;cursor:pointer;opacity:0}
label::before {content:"";position:absolute;inset:4px 0;z-index:-1;border-radius:12px 5px}
label:has(:checked) {color:${palette.paper}}
label:has(:checked)::before {background:${palette.text}}
label:has(:focus-visible),a:focus-visible {outline:3px solid ${palette.focus};outline-offset:3px}
.controls {gap:3px}
.controls label:last-child {width:76px;margin-left:12px}
.controls label:last-child::before {border:1px solid ${palette.detail}}
body:has(#en:checked) [lang=de],body:has(#de:checked) [lang=en] {display:none}
section h2 {margin:24px 0 10px}
section h2 small, p, footer {font:500 14px/1.5 Inter,sans-serif;color:${palette.detail}}
p {margin:14px 0}
.strip {display:grid;grid-template-columns:repeat(4,1fr);gap:clamp(6px,1vw,12px)}
.strip img {display:block;width:100%;height:auto}
.strip a {display:block}
body:has(#tiny:checked) .strip {grid-template-columns:repeat(4,112px)}
a {color:inherit;text-underline-offset:3px}
footer {gap:18px;border-top:1px solid ${palette.divider};margin-top:24px}
footer a {display:flex;align-items:center;min-height:48px}
@media (min-width:1080px) {
  body:has(#tiny:checked) main>div {display:grid;grid-template-columns:repeat(2,1fr);column-gap:22px}
  main>div>p,footer {grid-column:1/-1}
}
@media (max-width:720px) {
  h1 span {display:none}
  .strip {grid-template-columns:repeat(2,1fr)}
}
@media (max-width:540px) {
  body:has(#tiny:checked) .strip {grid-template-columns:repeat(2,112px)}
}
@media (max-width:390px) {
  h1 img {width:115px}
  .controls label:last-child {margin-left:3px;width:62px}
}
@media (max-width:320px) {
  .strip,body:has(#tiny:checked) .strip {grid-template-columns:minmax(0,1fr)}
  body:has(#tiny:checked) .strip {max-width:112px}
}`;

function view(records, locale) {
  const de = locale === 'de-DE';
  const lang = de ? 'de' : 'en';
  const sets = sizes.map((name, i) => {
    const group = records.filter(r => r.locale === locale && r.set === name);
    const [w, h] = group[0].size;
    const pictures = group.map(({ file, words }) => `
      <a href="${file}"><img width="${w}" height="${h}" src="${file}" alt="${escape(words.alt)}"></a>`).join('');
    return `<section><h2>${i ? 'Google Play' : 'App Store'} <small>${w} × ${h} px</small></h2>
      <div class="strip">${pictures}</div></section>`;
  }).join('');
  return `<div lang="${lang}">
    <p>${de ? 'Interner Entwurf · Bild öffnen, um das PNG in voller Größe anzusehen.'
      : 'Private draft · Open any screenshot to inspect the full PNG.'}</p>
    ${sets}
    <footer><a href="captions.md">${de ? 'Texte und Alternativtexte' : 'Captions and alt text'}</a>
      <a href="manifest.json">${de ? 'Bildnachweise' : 'Capture records'}</a></footer>
    <p>${de ? 'Die Bilder zeigen die Market-Vorschau mit Beispieldaten. Bitte vor einer Veröffentlichung mit der aktuellen App abgleichen.'
      : 'The Market preview uses sample data. Check against the shipping app before publication.'}</p>
  </div>`;
}

export function review(records, mark) {
  return page(`<!doctype html>
<html lang="en"><head><meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src file: data:; font-src data:; base-uri 'none'; form-action 'none'">
  <title>Snacklist · Store screenshots</title><style>/*STYLE*/</style></head>
<body><main><header>
  <h1><img alt="Snacklist" src="${mark}"><span lang="en">Store screenshots</span><span lang="de">Store-Bilder</span></h1>
  <div class="controls">
    <label><input id="en" type="radio" name="locale" aria-label="English" checked>EN</label>
    <label><input id="de" type="radio" name="locale" aria-label="Deutsch">DE</label>
    <label><input id="tiny" type="checkbox">112 px</label>
  </div></header>
  ${locales.map(locale => view(records, locale)).join('')}
  <template><!--LICENSES--></template>
</main></body></html>`, css, '');
}

export function captions(records) {
  return records.map(({ file, words }) => [
    '## ' + file, words.title.join(' '), words.line.join(' '), '### Alt text', words.alt,
  ].join('\n\n')).join('\n\n') + '\n';
}
