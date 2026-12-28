// Private review aids live alongside the held, numbered exports. They are
// deliberately absent from the store file list. No remote fonts or scripts.
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { notices, page } from '../../../design/studio/lettering/assets.mjs';
import { signature } from '../../../design/studio/lettering/signatures.mjs';
import { fonts } from '../../../design/studio/listing/review.mjs';
import { esc, url } from '../kit.mjs';
import { sha256 } from './frame.mjs';

const labels = {
  'appstore-iphone69': 'App Store · iPhone 6.9″',
  'appstore-ipad13': 'App Store · iPad 13″',
  'play-phone': 'Google Play · Phone',
  'play-tablet7': 'Google Play · 7″',
  'play-tablet10': 'Google Play · 10″',
  'play-feature-graphic': 'Google Play · Feature graphic',
  'play-icon': 'Google Play · Icon',
};

function listingText({ locales, stores }, out) {
  const fields = { appstore: ['name', 'subtitle', 'keywords', 'promotional_text', 'description'],
    play: ['title', 'short_description', 'full_description'] };
  const entries = [];
  for (const locale of locales) {
    for (const store of stores) {
      for (const field of fields[store]) {
        const source = `app/fastlane/metadata/${store === 'play' ? 'android/' : ''}${locale}/${field}.txt`;
        const bytes = readFileSync(join(import.meta.dirname, '../../..', source));
        const value = bytes.toString('utf8').replace(/\n$/, '');
        const file = `copy/${locale}/${store}/${field}.txt`;
        mkdirSync(dirname(join(out, file)), { recursive: true });
        writeFileSync(join(out, file), bytes);
        entries.push({ locale, store, field, source, file, characters: [...value].length, status: 'on-hold',
          sha256: sha256(bytes), valueSha256: sha256(value) });
      }
    }
  }
  writeFileSync(join(out, 'text-manifest.json'), JSON.stringify({ fields: entries }, null, 2) + '\n');
  return entries;
}

function thumbnail(out, item) {
  const width = item.set === 'play-tablet10' ? 640 : item.width > item.height || item.set === 'appstore-ipad13' ? 480 : 358;
  const file = 'proofs/' + item.locale + '/' + item.set + '-' + item.order + '.png';
  mkdirSync(dirname(join(out, file)), { recursive: true });
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', join(out, item.file),
    '-vf', `scale=${width}:-1:flags=lanczos`, '-frames:v', '1', '-pix_fmt', 'rgb24', join(out, file)]);
  const bytes = readFileSync(join(out, file));
  return { file, width, height: bytes.readUInt32BE(20), sha256: sha256(bytes) };
}

async function sheet(out, frames, render, shelf) {
  const [{ locale, set, thumbnail }] = frames;
  const cols = shelf ? frames.length : Math.min(frames.length, set === 'play-tablet10' ? 2 : 3);
  const width = shelf ? 112 : thumbnail.width;
  const height = Math.round(width * thumbnail.height / thumbnail.width);
  const gap = shelf ? 6 : 12;
  const file = `proofs/${locale}/${set}${shelf ? '-112' : ''}.png`;
  const images = frames.map(f => `<img width="${width}" height="${height}" src="${url(join(out, f.thumbnail.file))}">`).join('');
  await render(`<!doctype html><style>body{display:grid;grid-template-columns:repeat(${cols},${width}px);
    margin:${gap}px;gap:${gap}px;background:#f8f4ec}</style>${images}`,
    [cols * (width + gap) + gap, Math.ceil(frames.length / cols) * (height + gap) + gap], join(out, file));
  return file;
}

function gallery(out, manifest, text) {
  const { source, scope, files, sheets } = manifest;
  const nav = scope.locales.map(locale => `<a href="#${locale}">${locale === 'de-DE' ? 'Deutsch' : 'English'}</a>`).join('');
  const wordmark = signature('sprig', 'horizontal-small');
  const storeCopy = field => `<details><summary>${field.field} · ${field.characters}</summary>
    <p>${esc(readFileSync(join(out, field.file), 'utf8'))}</p></details>`;
  const groups = scope.locales.map(locale => {
    const rows = sheets.filter(s => s.locale === locale);
    const jump = rows.map(({ set }) => `<a href="#${locale}-${set}">${labels[set].split(' · ')[1]}</a>`).join('');
    const sets = rows.map(({ set, file, shelf }) => {
      const row = files.filter(f => f.locale === locale && f.set === set);
      const cards = row.map(f => `<figure><a href="${f.file}"><img width="${f.thumbnail.width}" height="${f.thumbnail.height}"
        src="${f.thumbnail.file}" alt="${esc(f.alt).replaceAll('"', '&quot;')}"></a>
        <figcaption>${f.order} · ${esc(f.caption || f.alt)}</figcaption></figure>`).join('');
      return `<section id="${locale}-${set}"><h3>${labels[set]} <small>${row[0].width} × ${row[0].height}</small></h3>
        ${file ? `<a href="${file}">Sheet</a> · <a href="${shelf}">112 px</a>` : ''}
        <div class="row ${set}">${cards}</div></section>`;
    });
    const copy = scope.stores.map(store => `<h3>${store === 'play' ? 'Google Play' : 'App Store'}</h3>
      ${text.filter(t => t.locale === locale && t.store === store).map(storeCopy).join('')}`).join('');
    return `<article id="${locale}" lang="${locale}"><div class="jump"><b>${locale}</b>${jump}
      <a href="#${locale}-copy">Copy</a><a href="${locale}/contact-sheet.png">Overview</a></div>
      ${sets.join('')}<h2 id="${locale}-copy">Store copy</h2>${copy}</article>`;
  }).join('');
  const styles = fonts + `
    *{box-sizing:border-box}body{margin:0;background:#fff9ec;color:#29151c;font:16px/1.45 Inter,system-ui,sans-serif}
    main,nav{max-width:1240px;padding:16px 22px;margin:auto}header{background:#b3e976}
    nav,.jump,aside,strong{display:flex;align-items:center;gap:18px}nav,aside{flex-wrap:wrap}
    strong svg{width:136px}strong span{border-left:1px solid;padding-left:17px}
    .jump{position:sticky;top:0;background:#fff9ec;border-bottom:1px solid #29151c;overflow:auto;white-space:nowrap;padding:14px 0}
    .jump b{background:#29151c;color:#fff9ec;padding:4px 10px;border-radius:12px 4px}
    section,h2{scroll-margin:70px}section:target h3{text-decoration:underline;text-decoration-color:#ff6441;text-decoration-thickness:4px}
    aside{font-size:14px}aside b{background:#ffadd0;padding:5px 12px;border-radius:12px 5px}
    strong,h2,h3{font:800 24px/1.1 "Bricolage Grotesque",sans-serif}nav a,.jump a,aside a{font-size:14px;font-weight:650}
    strong{font-size:24px;margin-right:auto}a{color:inherit;text-underline-offset:3px}h2{font-size:32px;margin:36px 0 0}
    h3{margin:14px 0 6px}small{font:500 14px Inter,sans-serif}section{border-bottom:1px solid #d5c9b8;padding:12px 0 24px}
    .row{display:grid;grid-template-columns:repeat(3,1fr);gap:24px 12px;margin:14px 0}
    .play-tablet10{grid-template-columns:repeat(2,1fr)}.play-feature-graphic{display:block;max-width:660px}.play-icon{display:block;width:178px}
    figure{margin:0}img{background:#fff;display:block;width:100%;height:auto}figcaption{font-size:14px;margin-top:8px}
    details{padding:10px 0;border-bottom:1px solid #d5c9b8}summary{cursor:pointer}p{white-space:pre-wrap;overflow-wrap:anywhere;max-width:70ch}
    @media(max-width:700px){main,nav{padding:14px}nav,strong{gap:10px}strong svg{width:110px}
    strong span{font-size:19px;padding-left:10px}aside{gap:8px}h3{font-size:20px}.row{display:flex;overflow:auto;scroll-snap-type:x mandatory}figure{flex:0 0 88%;scroll-snap-align:start}}
  `;
  return page(`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
    <title>Snacklist · Market</title><style>/*STYLE*/</style>
    <header><nav><strong>${wordmark}<span>Market</span></strong>${nav}</nav></header>
    <main><aside><b>Private review · On hold</b><span>${esc(source.version || '')} · <code title="${source.commit}">${source.commit.slice(0, 10)}</code></span>
    <a href="manifest.json">Artwork manifest</a><a href="text-manifest.json">Text manifest</a><a href="CAPTIONS.md">Alt text</a></aside>
    <p>Owner, legal and release decisions pending. Confirm the store account inventory and N-438 before delivery.</p>
    ${groups}<footer><a href="fonts.txt">Typeface licenses</a></footer></main></html>\n`, styles, '');
}

export async function review(out, manifest, render) {
  manifest.sheets = [];
  for (const entry of manifest.files) entry.thumbnail = thumbnail(out, entry);
  for (const locale of manifest.scope.locales) {
    const frames = manifest.files.filter(f => f.locale === locale);
    for (const [set, row] of Map.groupBy(frames, f => f.set)) {
      const proof = { locale, set };
      if (row[0].capture) {
        proof.file = await sheet(out, row, render, false);
        proof.shelf = await sheet(out, row, render, true);
      }
      manifest.sheets.push(proof);
    }
  }
  const text = listingText(manifest.scope, out);
  writeFileSync(join(out, 'fonts.txt'), notices);
  writeFileSync(join(out, 'index.html'), gallery(out, manifest, text));
}
