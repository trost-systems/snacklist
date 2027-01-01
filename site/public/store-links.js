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
export function campaignLink(href, search) {
  if (!search || (href !== STORE_URLS.appStore && href !== STORE_URLS.googlePlay)) return href;
  const tags = campaignTags(search);
  if (!tags) return href;
  const url = new URL(href);
  if (href === STORE_URLS.appStore) {
    url.searchParams.set('pt', APP_STORE_CAMPAIGN.pt);
    url.searchParams.set('ct', tags.utm_content.replaceAll('-', ''));
    url.searchParams.set('mt', APP_STORE_CAMPAIGN.mt);
  } else {
    url.searchParams.set('referrer', new URLSearchParams(tags).toString());
  }
  return url.href;
}

export function campaignTags(search) {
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
  if (campaign !== slotCampaign || source !== slotSource) return null;

  return { utm_source: source, utm_medium: medium, utm_campaign: campaign, utm_content: content };
}

export function tagStoreBadges(page, search) {
  if (!search) return;
  for (const badge of page.querySelectorAll('a.store-badge')) {
    const href = badge.getAttribute('href');
    const link = campaignLink(href, search);
    if (link !== href) badge.setAttribute('href', link);
  }
}
