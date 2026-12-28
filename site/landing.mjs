// The landing pages /de and /en: copy from content/landing/copy.yml, illustrations and demo videos
// from public/media/ (media/README.md names the files). Every string carries its copy id in
// `data-copy-id`, so Snacklist PM finds it in the page and in COPY_NEEDED.md.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import yaml from 'js-yaml';
import MarkdownIt from 'markdown-it';
import QRCode from 'qrcode';
import { ALEXA_SKILL_URLS, APP_LINK, CHATGPT_LISTING_URL, STORE_URLS, WEB_APP_URL } from './config/stores.mjs';
import { marketHome } from './market-home.mjs';
import { signupForm } from './waitlist.mjs';

const LOCALES = ['de', 'en'];
const STATUSES = ['draft', 'reused'];
const COMPACT = '(max-width: 37.5rem)';

// The compact cuts reserve the top right. On wide screens only the two-list
// comparison needs the lower right for the app itself.
const TOGGLE = {
  'add-tick': { wide: 'br', compact: 'tr' },
  'household-sync': { wide: 'tr', compact: 'tr' },
  'voice-add': { wide: 'br', compact: 'tr' },
  'mcp-chat': { wide: 'br', compact: 'tr' },
};
const DARK = '(prefers-color-scheme: dark)';

export class CopyError extends Error {}

// id -> { de, en, status, source }. Both languages are required, so a page can't miss a string.
export function parseCopy(text, file) {
  const fail = (reason) => {
    throw new CopyError(`${file}: ${reason}`);
  };
  let data;
  try {
    data = yaml.safeLoad(text);
  } catch (error) {
    fail(`not valid YAML: ${error.message}`);
  }
  if (data === null || typeof data !== 'object' || Array.isArray(data)) fail('must map copy ids to entries');
  const copy = new Map();
  for (const [id, entry] of Object.entries(data)) {
    if (!/^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(id)) fail(`copy id "${id}" must look like section.name`);
    if (entry === null || typeof entry !== 'object') fail(`${id}: must have de, en, status and source`);
    const extra = Object.keys(entry).filter((k) => ![...LOCALES, 'status', 'source'].includes(k));
    if (extra.length > 0) fail(`${id}: unknown field ${extra.join(', ')}`);
    for (const field of [...LOCALES, 'source']) {
      if (typeof entry[field] !== 'string' || entry[field].trim() === '') fail(`${id}: "${field}" must be a non-empty string`);
    }
    if (!STATUSES.includes(entry.status)) fail(`${id}: "status" must be ${STATUSES.join(' or ')}, got ${JSON.stringify(entry.status)}`);
    copy.set(id, entry);
  }
  return copy;
}

const inline = new MarkdownIt({ html: false, linkify: false, typographer: false });

const escapeAttr = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

// Material Symbols (Apache 2.0), outlined, 24 px grid.
const ICONS = {
  check: 'M9.55 18 3.85 12.3l1.43-1.43 4.27 4.28 9.17-9.18 1.43 1.43Z',
  play: 'M8 19V5l11 7Z',
  pause: 'M14 19V5h4v14Zm-8 0V5h4v14Z',
  open: 'M5 21q-.82 0-1.41-.59T3 19V5q0-.82.59-1.41T5 3h7v2H5v14h14v-7h2v7q0 .82-.59 1.41T19 21Zm4.7-5.3-1.4-1.4L17.6 5H14V3h7v7h-2V6.4Z',
};
const icon = (name, cls = '') => `<svg${cls ? ` class="${cls}"` : ''} viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="${ICONS[name]}"/></svg>`;

// Width and height of a WebP (lossy, lossless or extended), for the img's size attributes.
export function webpSize(buffer) {
  const chunk = buffer.toString('ascii', 12, 16);
  if (buffer.toString('ascii', 0, 4) !== 'RIFF' || buffer.toString('ascii', 8, 12) !== 'WEBP') return null;
  if (chunk === 'VP8X') return [1 + buffer.readUIntLE(24, 3), 1 + buffer.readUIntLE(27, 3)];
  if (chunk === 'VP8 ') return [buffer.readUInt16LE(26) & 0x3fff, buffer.readUInt16LE(28) & 0x3fff];
  if (chunk === 'VP8L') {
    const bits = buffer.readUInt32LE(21);
    return [1 + (bits & 0x3fff), 1 + ((bits >> 14) & 0x3fff)];
  }
  return null;
}

// The shape each poster must have: demo slots and feature stills are 16:9 wide and 4:5 compact,
// the same frames as the demo videos (media/README.md); the hero has its own.
const RATIOS = { card: { wide: 16 / 9, compact: 4 / 5 }, hero: { wide: null, compact: null } };

// The files of one visual or demo slot in public/media/: posters per width and scheme, and, for a
// demo slot, the video in both widths and formats plus its captions. Posters are required; a video
// is all four files and its captions, or none of them (the slot then shows its poster).
export function mediaFor(publicDir, name, locale, { shape, video = false }) {
  const rel = (file) => `/media/${file}`;
  const path = (file) => join(publicDir, 'media', file);
  const has = (file) => existsSync(path(file));
  const base = `${name}-${locale}`;
  const size = (file, width) => {
    const dims = webpSize(readFileSync(path(file)));
    if (!dims) throw new CopyError(`public/media/${file} is not a WebP image`);
    const ratio = RATIOS[shape][width];
    if (ratio !== null && Math.abs(dims[0] / dims[1] - ratio) > 0.01) {
      throw new CopyError(`public/media/${file} is ${dims[0]}x${dims[1]}; a ${width} poster must be ${width === 'wide' ? '16:9' : '4:5'}`);
    }
    return dims;
  };
  const poster = (width) => {
    const light = `${base}-${width}.webp`;
    const dark = `${base}-${width}-dark.webp`;
    if (!has(light)) throw new CopyError(`public/media/${light} is missing (media/README.md lists the files)`);
    const dims = size(light, width);
    if (has(dark) && size(dark, width).join() !== dims.join()) throw new CopyError(`public/media/${dark} must be the size of ${light}`);
    return { light: rel(light), dark: has(dark) ? rel(dark) : null, size: dims };
  };
  const media = { posters: { wide: poster('wide'), compact: poster('compact') }, video: null };
  if (!video) return media;
  const files = ['wide.webm', 'wide.mp4', 'compact.webm', 'compact.mp4'].map((f) => `${base}-${f}`);
  const present = files.filter(has);
  if (present.length === 0) return media;
  const missing = [...files, `${base}.vtt`].filter((f) => !has(f));
  if (missing.length > 0) throw new CopyError(`public/media/: ${base} has ${present.join(', ')} but not ${missing.join(', ')}; a demo video needs all of them`);
  if (!readFileSync(path(`${base}.vtt`), 'utf8').includes('-->')) {
    throw new CopyError(`public/media/${base}.vtt has no cues; a demo video ships with its captions`);
  }
  media.video = { files: files.map(rel), captions: rel(`${base}.vtt`) };
  return media;
}

function picture({ posters }, alt, { className = '', eager = false, hidden = false } = {}) {
  const { wide, compact } = posters;
  const sources = [
    compact.dark && [`${COMPACT} and ${DARK}`, compact.dark, compact.size],
    [COMPACT, compact.light, compact.size],
    wide.dark && [DARK, wide.dark, wide.size],
  ]
    .filter(Boolean)
    .map(([media, src, [w, h]]) => `<source media="${media}" srcset="${src}" width="${w}" height="${h}">`);
  const [w, h] = wide.size;
  const loading = eager ? ' fetchpriority="high"' : ' loading="lazy"';
  return `<picture${className ? ` class="${className}"` : ''}${hidden ? ' aria-hidden="true"' : ''}>${sources.join('')}<img src="${wide.light}" alt="${escapeAttr(alt)}" width="${w}" height="${h}" decoding="async"${loading}></picture>`;
}

// The stores card: the household's stores (the demo household's, as on the hero) as numbered
// sections in the order the list shows them. A store button moves that store to the top and
// keeps the others in their order; the app lets you put your stores in any order. Supermarkt
// is selected as the page loads; stores.js switches the order.
const HOME_ORDER = ['market', 'bakery', 'supermarket', 'drugstore'];
export const STORE_ROUTES = Object.fromEntries(HOME_ORDER.map((store) => [store, [store, ...HOME_ORDER.filter((s) => s !== store)]]));
const SELECTED_STORE = 'supermarket';

const PRODUCTS = { market: 'tomatoes', bakery: 'bread', supermarket: 'milk', drugstore: 'paste' };

function storeRoutes({ el }, launch) {
  const route = STORE_ROUTES[SELECTED_STORE];
  const chips = Object.entries(STORE_ROUTES).map(([store, stops]) => {
    const pressed = store === SELECTED_STORE;
    return `<button type="button" class="hex hex--small store-chip" aria-pressed="${pressed}" data-route="${stops.join(' ')}"><span class="face">${el('span', `feature.stores.store.${store}`, `id="store-${store}"`)}</span></button>`;
  });
  const rows = route.map((c) => {
    const food = launch ? `<img src="/kitchen/${PRODUCTS[c]}.svg" aria-hidden="true" alt="" width="44" height="44" loading="lazy">` : '';
    return `<li class="hx" data-store="${c}"><span class="hxp step" aria-hidden="true"></span>${el('span', `feature.stores.store.${c}`)}${food}</li>`;
  });
  return `<div class="${launch ? '' : 'media-frame '}stores-demo" data-stores>
<div class="stores-layout">
<div class="store-pick" role="group" aria-labelledby="store-pick">
${el('p', 'feature.stores.pick', 'id="store-pick"')}
${chips.join('\n')}
</div>
<ol class="store-route" aria-labelledby="store-${SELECTED_STORE}">
${rows.join('\n')}
</ol>
</div>
</div>`;
}

// The copy of one locale for one page: `text` is the plain string, `md` its inline Markdown as
// HTML, `el` an element carrying its copy id; `used` collects the ids the page asked for.
export function copyReader(copy, locale) {
  const used = new Set();
  const text = (id) => {
    const entry = copy.get(id);
    if (!entry) throw new CopyError(`content/landing/copy.yml: copy id "${id}" is used by the landing page but missing`);
    used.add(id);
    return entry[locale];
  };
  const md = (id) => inline.renderInline(text(id));
  const el = (tag, id, attrs = '') => `<${tag} data-copy-id="${id}"${attrs ? ` ${attrs}` : ''}>${md(id)}</${tag}>`;
  return { text, md, el, used, inline: (markdown) => inline.renderInline(markdown) };
}

// The calls to action per stage (site/config/stage.ts, docs/WAITLIST.md): `waitlist` and `beta`
// send people to the sign-up form in the closing block, `launch` to the store badges, with the
// browser app as the second way under them.
export const STAGE_CTA = {
  waitlist: { id: 'waitlist.cta', anchor: { de: 'warteliste', en: 'waitlist' } },
  beta: { id: 'beta.cta', anchor: { de: 'warteliste', en: 'waitlist' } },
  launch: { id: 'launch.cta', anchor: { de: 'app', en: 'app' } },
};
export const STAGES = Object.keys(STAGE_CTA);

// A store URL as a QR code in inline SVG, drawn at build time: no script ships and no service sees the URL.
export function qrSvg(url, label) {
  const { modules } = QRCode.create(url, { errorCorrectionLevel: 'M' });
  const quiet = 4;
  const size = modules.size + quiet * 2;
  let path = '';
  for (let row = 0; row < modules.size; row++) {
    for (let col = 0; col < modules.size; col++) {
      if (modules.get(row, col)) path += `M${col + quiet} ${row + quiet}h1v1h-1z`;
    }
  }
  return `<svg class="qr" viewBox="0 0 ${size} ${size}" role="img" aria-label="${escapeAttr(label)}" shape-rendering="crispEdges"><rect width="${size}" height="${size}" fill="#fff"/><path d="${path}" fill="#000"/></svg>`;
}

function webAppLine({ el, text }) {
  return `<p class="web-app">${el('span', 'launch.web-app-lead')} <a class="link-strong" href="${WEB_APP_URL}" data-copy-id="launch.web-app">${escapeAttr(text('launch.web-app'))}</a></p>`;
}

// The launch stage's way to the app: both stores' official badges, linking to their listings.
// With `qr`, the badges and one QR code of APP_LINK are one group (the download card). A phone
// hides that code in CSS: there is nothing to scan on your own screen. The hero passes qr false
// and keeps the badges in a row, with the browser line under them. appStorePublished drops the
// App Store badge; the copy id is still read so the build keeps the string.
function getApp(locale, { text, el }, { qr, appStorePublished }) {
  const specs = [
    ['app-store', STORE_URLS.appStore, 'launch.app-store', `/media/badges/app-store-${locale}.svg`, 'width="120" height="40"', appStorePublished],
    ['play', STORE_URLS.googlePlay, 'launch.google-play', `/media/badges/google-play-${locale}.png`, 'width="155" height="60"', true],
  ];
  const cards = specs.flatMap(([key, url, badge, src, size, show]) => {
    const alt = text(badge);
    if (!show) return [];
    return [`<li class="store-card store-card--${key}">
<a class="store-badge" href="${escapeAttr(url)}" data-copy-id="${badge}"><img src="${src}" alt="${escapeAttr(alt)}" ${size}></a>
</li>`];
  });
  const badges = `<ul class="store-cards">\n${cards.join('\n')}\n</ul>`;
  if (!qr) return `${badges}\n${webAppLine({ el, text })}`;
  return `<div class="get-app-pair">\n${badges}\n<figure class="store-qr">${qrSvg(APP_LINK, text('launch.qr'))}${el('figcaption', 'launch.qr')}</figure>\n</div>`;
}

// Reuse store links, feature flags, privacy text, and media across the three layouts.
// `consent` is the form's text under the button, { version, markdown }.
export function renderLanding({ locale, copy, config, publicDir, stage, consent }) {
  const reader = copyReader(copy, locale);
  const { text, md, el, used } = reader;
  const cta = STAGE_CTA[stage];
  if (!cta) throw new CopyError(`unknown stage "${stage}"; site/config/stage.ts allows ${STAGES.join(', ')}`);
  const anchor = cta.anchor[locale];

  const demo = (slot) => {
    const media = mediaFor(publicDir, slot, locale, { shape: 'card', video: true });
    const alt = text(`demo.${slot}`);
    const play = escapeAttr(text('demo.play'));
    const pause = escapeAttr(text('demo.pause'));
    if (!media.video) {
      return `<figure class="media-frame demo" data-copy-id="demo.${slot}">${picture(media, alt)}</figure>`;
    }
    const [wideWebm, wideMp4, compactWebm, compactMp4] = media.video.files;
    const sources = [
      `<source media="${COMPACT}" src="${compactWebm}" type="video/webm">`,
      `<source media="${COMPACT}" src="${compactMp4}" type="video/mp4">`,
      `<source src="${wideWebm}" type="video/webm">`,
      `<source src="${wideMp4}" type="video/mp4">`,
    ].join('');
    const label = locale === 'de' ? 'Deutsch' : 'English';
    const toggle = TOGGLE[slot];
    if (!toggle) throw new CopyError(`demo slot "${slot}" has no play button place in TOGGLE (landing.mjs)`);
    return `<figure class="media-frame demo" data-demo data-copy-id="demo.${slot}" data-toggle-wide="${toggle.wide}" data-toggle-compact="${toggle.compact}">${picture(media, alt, { hidden: true })}<video muted loop playsinline preload="none" controls aria-label="${escapeAttr(alt)}">${sources}<track kind="captions" srclang="${locale}" label="${label}" src="${media.video.captions}"></video><button type="button" class="demo-toggle" hidden data-play="${play}" data-pause="${pause}" aria-label="${play}"><span class="demo-toggle-face">${icon('play', 'icon-play')}${icon('pause', 'icon-pause')}</span></button></figure>`;
  };


  // Shown only while their pages are published, but always part of the page's copy.
  const privacyMore = config.privacyPublished ? el('p', 'privacy.more', 'class="privacy-more"') : (text('privacy.more'), '');
  const helpLink = config.supportPublished
    ? `<a class="link-strong" href="${locale === 'de' ? '/support' : '/en/support'}" data-copy-id="test.help">${md('test.help')}</a>`
    : (text('test.help'), '');
  const tick = `<span class="tick hxp" aria-hidden="true">${icon('check')}</span>`;
  const launch = stage === 'launch';
  // Without the sign-up form at launch, the website line has no email address to explain.
  const privacyItems = ['privacy.frankfurt', 'privacy.consent', 'privacy.export', 'privacy.delete', launch ? 'privacy.website-launch' : 'privacy.website'];
  // The Snacklist skill for Alexa (Legal N-366): shown while config.json's alexaPublished is on.
  const alexa = config.alexaPublished
    ? `<article class="assistant assistant--alexa" aria-labelledby="voice-alexa">
<div class="assistant-head">
${el('h3', 'voice.alexa.title', 'class="title" id="voice-alexa"')}
</div>
${el('p', 'voice.alexa.body')}
<p class="assistant-links"><a href="${escapeAttr(ALEXA_SKILL_URLS[locale])}" data-copy-id="voice.alexa.store">${md('voice.alexa.store')}</a> <a href="${locale === 'de' ? '/de/anleitungen/alexa' : '/en/guides/alexa'}" data-copy-id="voice.alexa.guide">${md('voice.alexa.guide')}</a></p>
</article>
`
    : (['voice.alexa.title', 'voice.alexa.body', 'voice.alexa.store', 'voice.alexa.guide'].forEach(text), '');
  // Same card as Alexa. Shown only while BRAND_LIVE.md marks ChatGPT Live=yes
  // (build.mjs reads the file). The address stays in config/stores.mjs.
  const listingIds = ['voice.listing.title', 'voice.listing.body', 'voice.listing.link'];
  const listing = config.chatgptLive
    ? `<article class="assistant assistant--chatgpt" aria-labelledby="voice-chatgpt">
<div class="assistant-head">
${el('h3', 'voice.listing.title', 'class="title" id="voice-chatgpt"')}
</div>
${el('p', 'voice.listing.body')}
<p class="assistant-links"><a href="${escapeAttr(CHATGPT_LISTING_URL)}" data-copy-id="voice.listing.link">${md('voice.listing.link')}</a></p>
</article>
`
    : (listingIds.forEach(text), '');
  const siri = `<article class="assistant assistant--siri" aria-labelledby="voice-siri">
<div class="assistant-head">
${el('h3', 'voice.siri.title', 'class="title" id="voice-siri"')}
</div>
${el('p', 'voice.siri.now')}
</article>
`;
  const privacy = `<div class="section-head">
${el('h2', 'privacy.title', 'class="headline" id="privacy-title"')}
${el('p', 'privacy.lead', 'class="lead"')}
${privacyMore}
</div>
<ul class="checklist">
${privacyItems.map((id) => `<li>${tick}<span data-copy-id="${id}">${md(id)}</span></li>`).join('\n')}
</ul>`;
  const stores = storeRoutes(reader, launch);
  const heroMedia = mediaFor(publicDir, 'hero', locale, { shape: 'hero' });
  const heroAction = launch
    ? getApp(locale, reader, { qr: false, appStorePublished: config.appStorePublished })
    : `<a class="hex" href="#${anchor}"><span class="face" data-copy-id="${cta.id}">${md(cta.id)}</span></a>`;
  const closing = launch
    ? `<div class="wrap cta get-app" id="${anchor}">
<div class="get-app-copy">
<img class="apple-sign" src="/market/apple-full.svg" width="72" height="72" alt="" aria-hidden="true" loading="lazy">
${el('h2', 'launch.title', 'class="headline" id="test-title"')}
${el('p', 'launch.lead')}
</div>
${getApp(locale, reader, { qr: true, appStorePublished: config.appStorePublished })}
<div class="get-app-foot">
${webAppLine(reader)}
<div class="cta-actions">
<details class="get-app-visual">
${el('summary', 'launch.screenshot')}
${picture({ posters: { wide: heroMedia.posters.compact, compact: heroMedia.posters.compact } }, text('hero.image'))}
</details>
${helpLink}
</div>
</div>
</div>`
    : `<div class="wrap block block--honey cta">
${signupForm({ locale, reader, consent, anchor, ctaId: cta.id })}
<div class="cta-actions">
${helpLink}
</div>
</div>`;

  if (launch) {
    const html = marketHome({ locale, reader, demo, heroAction, stores, siri, alexa, listing, privacy, closing });
    return { html, used };
  }

  const html = `<section class="hero" aria-labelledby="hero-title">
<div class="wrap block block--cobalt hero-block">
<div class="hero-copy">
<p class="chip hx"><span class="dot hxp" aria-hidden="true">${icon('check')}</span><span data-copy-id="hero.badge">${md('hero.badge')}</span></p>
${el('h1', 'hero.title', 'class="display" id="hero-title"')}
${el('p', 'hero.lead', 'class="lead"')}
<div class="hero-actions">
${heroAction}
</div>
</div>
<div class="hero-visual" data-copy-id="hero.image">${picture(heroMedia, text('hero.image'), { eager: true })}</div>
</div>
</section>
<section class="section features" id="features" aria-labelledby="features-title">
<div class="wrap">
<div class="section-head">
${el('h2', 'features.title', 'class="headline" id="features-title"')}
${el('p', 'features.lead', 'class="lead"')}
</div>
<article class="feature block block--honey" aria-labelledby="feature-list">
<div class="feature-copy">
${el('h3', 'feature.list.title', 'class="title-l" id="feature-list"')}
${el('p', 'feature.list.body')}
</div>
${demo('add-tick')}
</article>
<article class="feature feature--flip block block--mist" aria-labelledby="feature-household">
<div class="feature-copy">
${el('h3', 'feature.household.title', 'class="title-l" id="feature-household"')}
${el('p', 'feature.household.body')}
${el('p', 'feature.household.invite')}
</div>
${demo('household-sync')}
</article>
<article class="feature block block--mint" aria-labelledby="feature-stores">
<div class="feature-copy">
${el('h3', 'feature.stores.title', 'class="title-l" id="feature-stores"')}
${el('p', 'feature.stores.body')}
${el('p', 'feature.stores.more')}
</div>
${stores}
</article>
</div>
</section>
<section class="section voice" id="voice" aria-labelledby="voice-title">
<div class="wrap block block--tomato">
<div class="section-head">
${el('h2', 'voice.title', 'class="headline" id="voice-title"')}
${el('p', 'voice.lead', 'class="lead"')}
</div>
<div class="voice-grid">
<article class="assistant assistant--app" aria-labelledby="voice-app">
<div class="assistant-copy">
${el('h3', 'voice.app.title', 'class="title" id="voice-app"')}
${el('p', 'voice.app.body')}
</div>
${demo('voice-add')}
</article>
<article class="assistant assistant--ai" aria-labelledby="voice-ai">
<div class="assistant-copy">
${el('h3', 'voice.ai.title', 'class="title" id="voice-ai"')}
${el('p', 'voice.ai.body')}
</div>
${demo('mcp-chat')}
</article>
${listing}${siri}${alexa}</div>
</div>
</section>
<section class="section privacy-section" id="privacy" aria-labelledby="privacy-title">
<div class="wrap block block--cobalt privacy">
${privacy}
</div>
</section>
<section class="section founder-section" aria-labelledby="founder-title">
<div class="wrap block block--mist founder">
${el('h2', 'founder.title', 'class="title-l" id="founder-title"')}
${el('p', 'founder.body', 'class="lead"')}
</div>
</section>
<section class="section test-section" id="test" aria-labelledby="wl-title">
${closing}
</section>
`;
  return { html, used };
}

export function readCopy(contentDir) {
  const file = join(contentDir, 'landing/copy.yml');
  return parseCopy(readFileSync(file, 'utf8'), 'content/landing/copy.yml');
}
