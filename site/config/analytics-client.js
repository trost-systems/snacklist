import { campaignTags, STORE_URLS } from './store-links.js';

function storeForLink(href, userAgent) {
  const url = new URL(href);
  const listing = url.origin + url.pathname;
  if (listing === STORE_URLS.appStore) return 'apple';
  const play = new URL(STORE_URLS.googlePlay);
  if (listing === play.origin + play.pathname && url.searchParams.get('id') === play.searchParams.get('id')) return 'google';
  if (url.origin === location.origin && url.pathname === '/get') {
    // Match the phone redirects in api/get.mjs. Desktop stays on the site.
    if (/\b(iPhone|iPad|iPod)\b/.test(userAgent)) return 'apple';
    if (/\bAndroid\b/.test(userAgent)) return 'google';
  }
  return null;
}

function start({ key, host }, loadSdk) {
  if (!globalThis.fetch || [navigator.doNotTrack, globalThis.doNotTrack, navigator.msDoNotTrack]
    .some((value) => ['1', 'yes', 1].includes(value))) return;

  const current = location.origin + location.pathname;
  const tags = campaignTags(location.search);
  // Even with memory persistence, 1.444.0 probes localStorage for debug and
  // checks both stores for opt-out migration. Give the SDK only a clean URL,
  // and a completed document without cookies.
  const clean = new URL(current);
  const page = { location: clean, readyState: 'complete', createElement: () => new URL(current), addEventListener() {} };
  const context = { screen: {}, location: clean, document: page, navigator, addEventListener() {} };
  const ph = loadSdk(context, context, page, clean);
  ph.init(key, {
    api_host: host,
    persistence: 'memory',
    cross_subdomain_cookie: false,
    respect_dnt: true,
    person_profiles: 'never',
    autocapture: false,
    capture_pageview: false,
    capture_pageleave: false,
    capture_performance: false,
    capture_heatmaps: false,
    enable_heatmaps: false,
    disable_session_recording: true,
    disable_surveys: true,
    disable_external_dependency_loading: true,
    advanced_disable_flags: true,
    save_referrer: false,
    save_campaign_params: false,
    request_batching: false,
    disable_compression: true,
    before_send({ event, uuid, timestamp, properties }) {
      const props = {
        token: key,
        'distinct_id': properties.distinct_id,
        '$process_person_profile': false,
        '$current_url': current,
      };
      if (event === '$pageview') Object.assign(props, tags);
      else if (event === 'store_click' && ['apple', 'google'].includes(properties.store)) {
        props.store = properties.store;
        props.slot = tags?.utm_content ?? null;
      } else return null;
      // Send only the allowlist. Returning null prevents a second request via
      // the SDK (sendBeacon would include credentials on store navigation).
      const batch = [{ event, uuid, timestamp, properties: props }];
      void fetch(host + '/e/', {
        method: 'POST',
        mode: 'cors',
        credentials: 'omit',
        keepalive: true,
        referrerPolicy: 'no-referrer',
        headers: { 'Content-Type': 'text/plain' },
        body: JSON.stringify({ batch }),
      }).catch(() => {}); // Analytics is best effort, including when blocked.
      return null;
    },
  });
  ph.capture('$pageview');
  function click(event) {
    if (event.type === 'auxclick' && event.button !== 1) return;
    const link = event.target.closest?.('a[href]');
    if (!link) return;
    const store = storeForLink(link.href, navigator.userAgent);
    if (store) ph.capture('store_click', { store });
  }
  document.addEventListener('click', click, true);
  document.addEventListener('auxclick', click, true);
}

// The build supplies the validated configuration and local SDK loader.
start(analytics, loadSdk);
