// Where the launch stage's badges, QR codes and /get send people (job 82 ADDENDUM 8, job 370):
// the public store listings.
export const STORE_URLS = {
  appStore: 'https://apps.apple.com/app/id6832756448',
  googlePlay: 'https://play.google.com/store/apps/details?id=com.snacklist.app',
};

export const GET_URL = 'https://snacklist.app/get';
// One QR code on the launch download card. vercel.json redirects this path by user agent
// (iPhone, iPad, iPod, then Android, then everyone else). Not /get: that function sends a
// desktop to the landing page, and this link sends it to the web app.
export const APP_LINK = 'https://snacklist.app/app';
// The browser app, linked in the launch stage's top nav and the catch-all for APP_LINK.
export const WEB_APP_URL = 'https://app.snacklist.app';

export const storeUrlSet = (url) => url.startsWith('https://');

// The Snacklist skill for Alexa (Legal N-366): its public page per site language, the one place
// the site takes them from (the landing page's Alexa card, `alexa-skill:<locale>` links in Markdown).
export const ALEXA_SKILL_URLS = {
  de: 'https://www.amazon.de/dp/B0HRTTRGZ2',
  en: 'https://www.amazon.com/dp/B0HRTTRGZ2',
};

// Public listings. Kept out of content YAML: the brand gate matches these hosts.
export const CHATGPT_LISTING_URL =
  'https://chatgpt.com/plugins/plugin_asdk_app_6b05de6be3e88191a49cf9e14c9d2724';

// Public directory page of the connector (signed out, 2026-12-15). The
// in-app link reads the same value in app/lib/settings/chatgpt_listing.dart.
// The landing page does not read this.
export const CLAUDE_LISTING_URL = 'https://claude.ai/directory/snacklist';
