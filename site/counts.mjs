import process from 'node:process';
import { POST_SLOTS } from './public/store-links.js';

async function capture(event, properties) {
  const key = process.env.POSTHOG_PROJECT_API_KEY;
  const host = process.env.POSTHOG_HOST;
  if (host !== 'https://eu.i.posthog.com' || !/^phc_[A-Za-z0-9_-]{8,64}$/.test(key)) return;
  if (!POST_SLOTS.includes(properties.slot)) return;

  try {
    await fetch(host + '/i/v0/e/', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'User-Agent': 'snacklist-site/1.0' },
      redirect: 'error',
      signal: AbortSignal.timeout(500),
      body: JSON.stringify({
        api_key: key,
        distinct_id: 'snacklist-site',
        event,
        properties: { ...properties, $process_person_profile: false, $ip: null, $geoip_disable: true },
      }),
    });
  } catch {
    // Drop failed or timed-out counts. Never retry or delay navigation further.
  }
}

export function countClick(slot, store) {
  if (store === 'apple' || store === 'google') return capture('store_click', { slot, store });
}

export function countVisit(slot, page) {
  if (page === 'de' || page === 'en') return capture('site_visit', { slot, page });
}
