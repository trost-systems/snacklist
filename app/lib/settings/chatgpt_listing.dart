/// Whether Mehr › Integrationen & Zugänge names ChatGPT.
///
/// The site build reads docs/store/BRAND_LIVE.md. This const is that file's
/// ChatGPT Live cell for the app: `access_screen_test.dart` fails when the
/// two differ. On while the row says yes.
///
/// Left as a build constant. The Claude line moved to
/// `app_switches.claude_listing` because an unreadable read must stay off.
/// ChatGPT's unreadable default is on, so the same switch could not pull it
/// while the page cannot read the server (docs/store/BRAND_LIVE.md).
const chatgptBrandLive = true;

/// What Mehr › Integrationen & Zugänge does with Claude when
/// `claude_listing()` cannot be read (offline, error, the read still open).
///
/// Fail closed: false. `access_screen_test.dart` fails if this is true.
/// It is not the on switch. A successful read of
/// `app_switches.claude_listing` decides the line. Leave this false while
/// docs/store/BRAND_LIVE.md marks Claude Live yes for the in-app line, so a
/// failed read still hides the line. The production switch stays off until
/// the hand flip in that file.
const claudeBrandLive = false;

/// Public listing. A constant here, never an ARB value: the brand gate
/// matches this host.
const chatgptListingUrl =
    'https://chatgpt.com/plugins/plugin_asdk_app_6b05de6be3e88191a49cf9e14c9d2724';

/// Public directory page of the connector. Same value as CLAUDE_LISTING_URL
/// in site/config/stores.mjs. An empty string hides the Claude link.
const claudeListingUrl = 'https://claude.ai/directory/snacklist';
