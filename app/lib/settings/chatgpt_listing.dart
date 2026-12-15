/// Whether Mehr › Integrationen & Zugänge names ChatGPT.
///
/// The site build reads docs/store/BRAND_LIVE.md. This const is that file's
/// ChatGPT Live cell for the app: `access_screen_test.dart` fails when the
/// two differ. Off while the row says no.
const chatgptBrandLive = false;

/// Whether that line names Claude. Same file, the Claude Live cell.
const claudeBrandLive = false;

/// Public listing. A constant here, never an ARB value: the brand gate
/// matches this host.
const chatgptListingUrl =
    'https://chatgpt.com/plugins/plugin_asdk_app_6b05de6be3e88191a49cf9e14c9d2724';

/// Public directory page of the connector. Same value as CLAUDE_LISTING_URL
/// in site/config/stores.mjs. An empty string hides the Claude link.
const claudeListingUrl = 'https://claude.ai/directory/snacklist';
