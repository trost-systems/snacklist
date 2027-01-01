// Where the launch stage's badges, QR codes and /get send people (job 82 ADDENDUM 8, job 370):
// the public store listings.
export const STORE_URLS = {
  appStore: 'https://apps.apple.com/app/id6832756448',
  googlePlay: 'https://play.google.com/store/apps/details?id=com.snacklist.app',
};

export const APP_STORE_CAMPAIGN = { pt: '128982820', mt: '8' };

// Only pass complete campaign tags. Never copy the incoming query into a store URL.
export function campaignLink(href, search) {
  if (!search || (href !== STORE_URLS.appStore && href !== STORE_URLS.googlePlay)) return href;
  const query = new URLSearchParams(search);
  const single = (key) => {
    const values = query.getAll(key);
    return values.length === 1 ? values[0] : '';
  };
  const source = single('utm_source');
  const medium = single('utm_medium');
  const campaign = single('utm_campaign');
  const content = single('utm_content');
  if (!['x', 'linkedin'].includes(source) || medium !== 'organic' ||
      !['founder', 'brand'].includes(campaign) || !/^[a-zA-Z0-9_-]{1,32}$/.test(content)) return href;

  const url = new URL(href);
  if (href === STORE_URLS.appStore) {
    url.searchParams.set('pt', APP_STORE_CAMPAIGN.pt);
    url.searchParams.set('ct', `${source}-${campaign}-${content}`.slice(0, 40));
    url.searchParams.set('mt', APP_STORE_CAMPAIGN.mt);
  } else {
    const tags = new URLSearchParams({ utm_source: source, utm_medium: medium, utm_campaign: campaign, utm_content: content });
    url.searchParams.set('referrer', tags.toString());
  }
  return url.href;
}

export function tagStoreBadges(page, search) {
  if (!search) return;
  for (const badge of page.querySelectorAll('a.store-badge')) {
    const href = badge.getAttribute('href');
    const link = campaignLink(href, search);
    if (link !== href) badge.setAttribute('href', link);
  }
}
