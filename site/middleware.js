import { countClick, countVisit } from './counts.mjs';
import { campaignSlot, POST_SLOTS, STORE_URLS, storeLink } from './public/store-links.js';

export const config = { runtime: 'nodejs', matcher: ['/de', '/en', '/go/:path*'] };

// Same continuation response as next() from @vercel/functions.
function next() {
  return new Response(null, { headers: { 'x-middleware-next': '1' } });
}

export default async function middleware(request) {
  const { pathname, searchParams } = new URL(request.url);
  if (pathname === '/de' || pathname === '/en') {
    const slot = campaignSlot(searchParams);
    if (slot && request.method === 'GET') await countVisit(slot, pathname.slice(1));
    // Fall through to the original static response, including Vercel's headers.
    return next();
  }

  if (!pathname.startsWith('/go/')) return next();
  const store = pathname.slice(4);
  const slots = searchParams.getAll('slot');
  if ((store !== 'apple' && store !== 'google') || slots.length !== 1 || !POST_SLOTS.includes(slots[0])) {
    return new Response(null, { status: 404 });
  }
  const href = store === 'apple' ? STORE_URLS.appStore : STORE_URLS.googlePlay;
  if (request.method === 'GET') await countClick(slots[0], store);
  return new Response(null, {
    status: 302,
    headers: { location: storeLink(href, slots[0]), 'cache-control': 'no-store' },
  });
}
