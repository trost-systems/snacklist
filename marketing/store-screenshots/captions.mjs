// captions.yaml read and checked once: the words of a locale for one store, and the rules no
// caption may break (docs/STORE_SCREENSHOTS.md, "Checks").
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parse } from 'yaml';
import { LOCALES, MARKET_SETS, MARKET_SHOTS, SETS, SHOTS, plan } from './sets.mjs';

const FILE = join(import.meta.dirname, 'captions.yaml');
const ALT_MAX = 140;

/** AI assistants and their makers (Legal N-80..N-86): never in a caption or on a shown screen. */
export const AI_BRANDS = /\b(chatgpt|openai|claude|anthropic|gemini|copilot|perplexity|mistral|llama|grok)\b/i;

// What no caption, alt text or sticker may say. Brand and chain names match whole words.
const FORBIDDEN = [
  [/premium/i, 'Premium'],
  [/[€$£]|\bpreis|\bprice|\bkostenlos|\bgratis|\bfree\b/i, 'a price or "free"'],
  [/\b(beste[nrs]?|best|nr\.? ?1|no\.? ?1|#1|top|neu|new)\b/i, '„beste“, „Nr. 1“, „Top“ or „Neu“'],
  [/\b(lidl|aldi|edeka|rewe|kaufland|penny|netto|rossmann|dm|norma|globus|tegut|walmart|target|kroger|costco|safeway|publix|whole foods|trader joe'?s|amazon fresh|instacart)\b/i, 'a retailer'],
  [AI_BRANDS, 'an AI brand'],
  [/humm/i, 'the old product name'],
  [/alexa/i, 'Alexa (N-187: the skill is not live)'],
  [/\bapi\b|automation|\bmcp\b/i, 'the API, automations or MCP (N-194)'],
  [/\bhey siri\b|\beinfach\b|\bohne einrichtung\b|\bjust (say|ask)\b|\bno setup\b/i, '"Hey Siri" or a no-setup claim (N-189)'],
  [/[™®©]/, 'a trademark sign (N-189)'],
  [/\b\d+ (listen|lists)\b|\b(maximal|max\.?|bis zu|up to|limit)\b/i, 'a list cap'],
  [/\b(bier|wein|sekt|prosecco|vodka|whisk(e)?y|likör|schnaps|alkohol|tabak|zigarette[n]?|beer|wine|liquor|alcohol|tobacco|cigarette[s]?)\b/i, 'alcohol or tobacco (age 4+)'],
  [/snack[\s­-]+list|snackl\b/i, 'a split or shortened "Snacklist"'],
];

const all = parse(readFileSync(FILE, 'utf8'));

/** Every rule a text breaks on a store; `premium` lets the Premium label through. */
export function textProblems(text, { store, premium = false } = {}) {
  const problems = FORBIDDEN.filter(([re, what]) => re.test(text) && !(premium && what === 'Premium')).map(([, what]) => `names ${what}`);
  if (store === 'play' && /\bsiri\b/i.test(text)) problems.push('names Siri on Play (Android has no Siri)');
  return problems;
}

const strings = (value) => (typeof value === 'string' ? [value] : Object.values(value ?? {}).flatMap(strings));

const STATUSES = ['draft', 'approved', 'blocked', 'on-hold'];
const twoLines = (value) => Array.isArray(value) && value.length === 2 && value.every(Boolean);

function marketProblems(locale) {
  const words = marketCaptionsFor(locale);
  const ids = Object.keys(words);
  if (ids.join() !== MARKET_SHOTS.join()) return [`${locale}: market shots are ${ids.join(', ')}, sets.mjs has ${MARKET_SHOTS.join(', ')} (store order)`];
  return Object.entries(words).flatMap(([id, c]) => {
    const where = `${locale} market ${id}`;
    return [
      !(twoLines(c.h) && twoLines(c.s)) && `${where}: needs h and s as two lines each`,
      (!c.alt || c.alt.length > ALT_MAX) && `${where}: alt text missing or over ${ALT_MAX} characters`,
      !STATUSES.includes(c.status) && `${where}: status must be draft, approved, blocked or on-hold`,
      // The four covers go to both stores, so every word has to pass both stores' rules.
      ...['play', 'appstore'].flatMap((store) => strings({ h: c.h, s: c.s, alt: c.alt }).flatMap((t) => textProblems(t, { store }).map((p) => `${where} (${store}): "${t}" ${p}`))),
    ].filter(Boolean);
  });
}

/** Every problem in captions.yaml, for every locale, store and variant. */
export function captionProblems() {
  const problems = [];
  for (const locale of Object.keys(LOCALES)) {
    const doc = all[locale];
    if (!doc) {
      problems.push(`${locale}: missing`);
      continue;
    }
    const ids = Object.keys(doc.shots ?? {});
    if (ids.join() !== SHOTS.join()) problems.push(`${locale}: shots are ${ids.join(', ')}, sets.mjs has ${SHOTS.join(', ')} (store order)`);
    for (const store of ['play', 'appstore']) {
      const words = captionsFor(locale, { store });
      for (const [id, c] of Object.entries(words)) {
        const where = `${locale} ${id} (${store})`;
        if (id !== 'feature' && (!Array.isArray(c.h) || c.h.length !== 2 || !c.s)) problems.push(`${where}: needs h as two lines and s`);
        if (!c.alt || c.alt.length > ALT_MAX) problems.push(`${where}: alt text missing or over ${ALT_MAX} characters`);
        if (!STATUSES.includes(c.status)) problems.push(`${where}: status must be draft, approved, blocked or on-hold`);
        for (const t of strings({ h: c.h, s: c.s, alt: c.alt, tagline: c.tagline })) problems.push(...textProblems(t, { store }).map((p) => `${where}: "${t}" ${p}`));
        if (c.premium) problems.push(...textProblems(c.premium, { store, premium: true }).map((p) => `${where} premium label: "${c.premium}" ${p}`));
        if (c.sticker && Object.values(c.sticker).some((v) => v === null || v === undefined)) problems.push(`${where}: a sticker key without a value (quote text with commas)`);
        for (const t of strings(c.sticker)) problems.push(...textProblems(t, { store }).map((p) => `${where} sticker: "${t}" ${p}`));
      }
    }
    problems.push(...marketProblems(locale));
  }
  return [...new Set(problems)];
}

/**
 * The words of a locale's shots for one store: a shot's `appstore:` (Siri, N-195) or `play:` fields replace its own
 * on that store's set only. `feature` holds the feature graphic's words.
 */
export function captionsFor(locale, { store }) {
  const out = {};
  for (const [id, { appstore, play, ...base }] of Object.entries(all[locale].shots)) out[id] = { ...base, ...(store === 'appstore' ? appstore : play) };
  out.feature = { ...all[locale].feature };
  return out;
}

/** The words of a locale's Market covers (`--market`), the same for both stores. */
export function marketCaptionsFor(locale) {
  return all[locale].market ?? {};
}

const HELD = {
  'de-DE': { blocked: 'BLOCKED: needs a real-device German capture' },
  'en-US': { blocked: 'BLOCKED: needs a real-device English test after #487' },
};

/** CAPTIONS.md: every caption, alt and held note per locale, set and frame, straight from captions.yaml. */
export function captionsDoc({ locales, stores, premiumLabel = false }) {
  const rows = [];
  for (const locale of locales) {
    const byStore = Object.fromEntries(stores.map((store) => [store, captionsFor(locale, { store })]));
    for (const { set, shot } of plan({ locales: [locale], stores })) {
      const s = SETS[set];
      const c = byStore[s.store][shot];
      const caption = s.text ? [...c.h, c.s, ...(premiumLabel && c.premium ? [c.premium] : [])].join(' / ') : '(no text, spec D4-B)';
      rows.push([locale, set, shot, caption, c.alt ?? '', HELD[locale]?.[c.status] ?? c.status ?? '']);
    }
    if (stores.includes('play')) {
      const f = byStore.play.feature;
      rows.push([locale, 'play-feature-graphic', 'feature-graphic', f.tagline, f.alt ?? '', f.status ?? '']);
    }
  }
  return `${[
    '# Every caption per frame and locale', '',
    'Siri appears on the App Store voice frame only; no Alexa, API, automations, free, AI brand, alcohol or tobacco anywhere (Legal N-187 to N-195, job 252).', '',
    '| Locale | Set | Frame | Caption (headline / subline) | Alt text | Status |', '| --- | --- | --- | --- | --- | --- |',
    ...rows.map((r) => `| ${r.join(' | ')} |`),
  ].join('\n')}\n`;
}

/** CAPTIONS.md of a `--market` run. */
export function marketCaptionsDoc({ locales, stores }) {
  const rows = locales.flatMap((locale) => MARKET_SETS.filter((set) => stores.includes(SETS[set].store)).flatMap((set) =>
    Object.entries(marketCaptionsFor(locale)).map(([shot, c]) => [locale, set, shot, [...c.h, ...c.s].join(' / '), c.alt, c.status])));
  return `${[
    '# Every Market caption per frame and locale', '',
    'The Market preview: the flag market-quick-add is off, so none of these go to a store yet.', '',
    '| Locale | Set | Frame | Caption (headline / subline) | Alt text | Status |', '| --- | --- | --- | --- | --- | --- |',
    ...rows.map((r) => `| ${r.join(' | ')} |`),
  ].join('\n')}\n`;
}
