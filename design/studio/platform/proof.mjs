import { ink, themes } from '../identity/marks.mjs';
import { page } from '../lettering/assets.mjs';
import { paper, signature, tile } from '../lettering/signatures.mjs';
import { readFileSync } from 'node:fs';

const img = (svg) =>
  '<img alt="" src="data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg) + '">';
const png = (data) => '<img alt="" src="data:image/png;base64,' + data + '">';
const vector = (body, frame = '18 18 72 72') =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${frame}">${body}</svg>`;
const example = (label, art, size = 84, style = '') =>
  `<figure><div style="--size:${size}px;${style}">${art}</div><figcaption>${label}</figcaption></figure>`;

export function proof(
  { foreground, monochrome, background, geometry, reverse, legacy, small },
  normal,
  tinted,
) {
  const { Tomato, Pickle, Berry } = themes;
  const adaptive = img(vector(background + foreground));
  const theme = (colour) => img(vector(monochrome.replace('#000000', colour)));
  const ring = 'border-radius:50%';
  const soft = 'border-radius:23%';
  const dark = 'background:' + ink;
  const safe = img(vector(
    `
    <path d="M0 0H108V108H0Z" fill="${Tomato.light.tint}"/>
    <path d="M18 18H90V90H18Z" fill="${paper}"/>
    <path d="M18 0V108M90 0V108M0 18H108M0 90H108" stroke="${ink}" opacity=".36" stroke-width=".4"/>
    <circle cx="54" cy="54" r="33" fill="none" stroke="${ink}" stroke-width=".65" stroke-dasharray="2 1.5"/>
    ${foreground}`,
    '0 0 108 108',
  ));
  const web = img(
    tile('maskable').replace(
      '</svg>',
      `<circle cx="60" cy="60" r="48" stroke="${ink}" stroke-width="1.25" fill="none" stroke-dasharray="4 3"/></svg>`,
    ),
  );
  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Snacklist · Launcher icons</title><style>/*STYLE*/</style></head>
<body>
<main>
  <header>
    ${signature('sprig', 'word-small')}
    <h1>Launcher icons</h1>
    <span>Private draft</span>
  </header>
  <div class="grid">
    <section class="guide">
      <h2>Android safe area</h2>
      <p>108 dp canvas · 72 dp view · 66 dp circle</p>
      <div class="diagram" role="img" aria-label="The leaves and fruit sit inside the dashed safe circle.">${safe}</div>
      <p>Safe radius · 33 dp</p>
      <b>Colour ${geometry.foreground.radius} dp · Mono ${geometry.monochrome.radius} dp</b>
    </section>
    <section class="apple">
      <h2>iOS artwork</h2>
      <p>1024 px sources · Sample masks and backgrounds</p>
      <div class="samples">
        ${example('Square', png(normal))}
        ${example('Default', png(normal), 84, soft)}
        ${example('Dark', png(reverse), 84, soft + ';' + dark)}
        ${example('Tint source', png(tinted), 84, soft)}
      </div>
    </section>
    <section class="launcher">
      <h2>Android masks</h2>
      <p>Two launcher shapes · Two system themes</p>
      <div class="samples">
        ${example('Circle', adaptive, 84, ring)}
        ${example('Rounded', adaptive, 84, soft)}
        ${
    example('Light theme', theme(Pickle.light.ink), 84, ring + ';background:' + Pickle.light.paper)
  }
        ${example('Dark theme', theme(Berry.cover), 84, ring + ';background:' + Berry.dark.paper)}
      </div>
    </section>
  </div>
  <section class="strip">
    <div><h2>Pixel check</h2><p>View at 100%</p></div>
    <div class="samples">
      ${example('Tab · 16', img(tile('tab')), 16)}
      ${example('Mono · 24', theme(Pickle.light.ink), 24, ring + ';background:' + Pickle.cover)}
      ${example('Round · 32', adaptive, 32, ring)}
      ${example('Legacy · 48', png(legacy.mdpi[0]), 48)}
      ${example('iOS · 60', png(small), 60, soft)}
      ${example('Web · 80% safe', web, 80)}
    </div>
  </section>
</main>
<footer><a href="Use.md">Usage guide</a><a href="Index.csv">File index</a><a href="Proof.png">Proof sheet</a></footer>
<template><!--LICENSES--></template>
</body></html>`;
  const colours =
    `:root{--ink:${ink};--paper:${paper};--cover:${Tomato.cover};--soft:${Tomato.light.tint};--green:${Pickle.cover}}`;
  const css = readFileSync(new URL('proof.css', import.meta.url), 'utf8');
  return page(html, colours + css, '');
}
