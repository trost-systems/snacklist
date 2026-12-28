// The launch story. All strings come from the same bilingual reader as the other stages.
// Inline the local drawing so its drop can move and the bottle can bleed out of the frame.
// Its entire meaning is in the adjacent heading and lead.
import { readFileSync } from 'node:fs';
import { kitchen } from './kitchen.mjs';

const lastDrop = readFileSync(new URL('./art/last-drop.svg', import.meta.url), 'utf8')
  .replace('<svg ', '<svg aria-hidden="true" focusable="false" ')
  .replace(/\s*<title>.*?<\/title>/, '')
  .trim();

export function marketHome({ locale, reader, demo, heroAction, stores, siri, alexa, listing, privacy, closing }) {
  const { el, md } = reader;
  const title = md('hero.title-launch').replace('? ', '?</span> <span>');
  // Keep the genuine app recordings and their captions available on demand. A closed
  // disclosure stays outside the demo player's viewport until the visitor opens it.
  const watch = (slot, extra = '') => `<details class="watch">
${el('summary', `watch.${slot}`)}
${extra}${demo(slot)}
</details>`;
  return `<section class="pitch scallops" aria-labelledby="hero-title">
<div class="pitch-inner">
<h1 id="hero-title" data-copy-id="hero.title-launch"><span>${title}</span></h1>
<div class="scene">${lastDrop}</div>
<div class="ask">
${el('p', 'hero.lead-launch')}
<a class="market-btn try-list" data-kind="primary" href="#example">${el('span', 'hero.try')}<svg viewBox="0 0 24 24" width="28" height="28" aria-hidden="true"><path d="m7 10 5 5 5-5" fill="none" stroke="currentColor" stroke-width="2.4"/></svg></a>
</div>
</div>
</section>
${kitchen(locale)}
<div class="hero-actions market-wrap">
${el('p', 'hero.badge-launch', 'class="chip"')}
${heroAction}
</div>
<section class="anywhere market-wrap market-spread" id="features" aria-labelledby="features-title">
<div class="market-intro">
${el('h2', 'features.title', 'id="features-title"')}
${el('p', 'features.lead')}
<img class="on-the-go" src="/market/lemon.svg" width="190" height="153" aria-hidden="true" alt="" loading="lazy">
</div>
<div class="ways">
<article aria-labelledby="feature-list">
${el('h3', 'feature.list.title', 'id="feature-list"')}
${el('p', 'feature.list.body')}
${watch('add-tick')}
</article>
<article aria-labelledby="feature-household">
${el('h3', 'feature.household.title', 'id="feature-household"')}
${el('p', 'feature.household.body')}
${watch('household-sync', el('p', 'feature.household.invite'))}
</article>
<article id="voice" aria-labelledby="voice-title">
${el('h3', 'voice.title', 'id="voice-title"')}
${el('p', 'voice.lead')}
${watch('voice-add', el('p', 'voice.app.body'))}
${siri}${alexa}</article>
</div>
</section>
<section class="itinerary scallops" data-market="whole" data-theme="pickle" aria-labelledby="feature-stores">
<div class="market-wrap market-spread feature">
<div class="market-intro">
${el('h2', 'feature.stores.title', 'id="feature-stores"')}
${el('p', 'feature.stores.body')}
${el('p', 'feature.stores.more')}
</div>
${stores}
</div>
</section>
<section class="supper market-wrap market-spread" aria-labelledby="supper-title">
<img src="/market/dinner.svg" width="360" height="260" aria-hidden="true" alt="" loading="lazy">
<div class="voice-grid">
<article class="assistant assistant--ai">
${el('p', 'voice.premium', 'class="premium-label"')}
${el('h2', 'voice.dinner', 'id="supper-title"')}
${el('p', 'voice.ai.body-launch')}
${watch('mcp-chat')}
</article>
${listing}</div>
</section>
<section class="trust market-wrap market-spread" id="privacy" aria-labelledby="privacy-title">
${privacy}
</section>
<section class="market-download" id="test" aria-labelledby="test-title">
${closing}
</section>
`;
}
