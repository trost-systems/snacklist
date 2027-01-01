// Where the launch stage's badges, QR codes and /get send people (job 82 ADDENDUM 8, job 370):
// the public store listings.
export const STORE_URLS = {
  appStore: 'https://apps.apple.com/app/id6832756448',
  googlePlay: 'https://play.google.com/store/apps/details?id=com.snacklist.app',
};

export const APP_STORE_CAMPAIGN = { pt: '128982820', mt: '8' };

export const POST_SLOTS = [
  'w1-founder-linkedin-1', 'w1-founder-x-1', 'w1-founder-linkedin-2',
  'w1-brand-x-1', 'w1-brand-linkedin-1', 'w1-founder-x-2',
  'w1-brand-x-2', 'w1-founder-x-3', 'w1-brand-linkedin-2',
  'w2-founder-linkedin-1', 'w2-founder-x-1', 'w2-founder-linkedin-2',
  'w2-brand-x-1', 'w2-brand-linkedin-1', 'w2-founder-x-2',
  'w2-brand-x-2', 'w2-founder-x-3', 'w2-brand-linkedin-2',
];

// Only pass complete campaign tags. Never copy the incoming query into a store URL.
export function campaignSlot(search) {
  const query = new URLSearchParams(search);
  const single = (key) => {
    const values = query.getAll(key);
    return values.length === 1 ? values[0] : '';
  };
  const source = single('utm_source');
  const medium = single('utm_medium');
  const campaign = single('utm_campaign');
  const content = single('utm_content');
  if (medium !== 'organic' || !POST_SLOTS.includes(content)) return null;
  const [, slotCampaign, slotSource] = content.split('-');
  return campaign === slotCampaign && source === slotSource ? content : null;
}

export function campaignLink(href, search) {
  return storeLink(href, campaignSlot(search));
}

export function storeLink(href, content) {
  if (!POST_SLOTS.includes(content) || (href !== STORE_URLS.appStore && href !== STORE_URLS.googlePlay)) return href;

  const url = new URL(href);
  if (href === STORE_URLS.appStore) {
    url.searchParams.set('pt', APP_STORE_CAMPAIGN.pt);
    url.searchParams.set('ct', content.replaceAll('-', ''));
    url.searchParams.set('mt', APP_STORE_CAMPAIGN.mt);
  } else {
    const [, campaign, source] = content.split('-');
    const tags = new URLSearchParams({ utm_source: source, utm_medium: 'organic', utm_campaign: campaign, utm_content: content });
    url.searchParams.set('referrer', tags.toString());
  }
  return url.href;
}

export function tagStoreBadges(page, search) {
  const slot = campaignSlot(search);
  if (!slot) return;
  for (const badge of page.querySelectorAll('a.store-badge')) {
    const href = badge.getAttribute('href');
    if (href === STORE_URLS.appStore) badge.setAttribute('href', '/go/apple?slot=' + slot);
    if (href === STORE_URLS.googlePlay) badge.setAttribute('href', '/go/google?slot=' + slot);
  }
}
