// snacklist.app/get, the launch stage's smart link (job 82 ADDENDUM 8; vercel.json rewrites /get
// here): a phone goes to its store, everything else, and every phone while its store URL is still
// a TODO, to the landing page in the browser's language, which shows both badges.
import { STORE_URLS, storeUrlSet } from '../config/stores.mjs';
import { countClick } from '../counts.mjs';
import { campaignSlot, storeLink } from '../public/store-links.js';

export function storeFor(userAgent, urls = STORE_URLS) {
  if (/\b(iPhone|iPad|iPod)\b/.test(userAgent) && storeUrlSet(urls.appStore)) return urls.appStore;
  if (/\bAndroid\b/.test(userAgent) && storeUrlSet(urls.googlePlay)) return urls.googlePlay;
  return null;
}

function redirect(request, urls) {
  const slot = campaignSlot(new URL(request.url).search);
  const store = storeFor(request.headers.get('user-agent') ?? '', urls);
  const landing = /^\s*de/i.test(request.headers.get('accept-language') ?? 'de') ? '/de' : '/en';
  const response = new Response(null, {
    status: 302,
    headers: { location: store ? storeLink(store, slot) : landing, 'cache-control': 'no-store', vary: 'user-agent, accept-language' },
  });
  return { response, store, slot };
}

export function getApp(request, urls = STORE_URLS) {
  return redirect(request, urls).response;
}

export async function GET(request) {
  const { response, store, slot } = redirect(request, STORE_URLS);
  if (store && slot && request.method === 'GET') {
    await countClick(slot, store === STORE_URLS.appStore ? 'apple' : 'google');
  }
  return response;
}
