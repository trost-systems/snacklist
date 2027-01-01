/// The version of the analytics consent text the app shows now
/// (`analyticsConsentBody` and the buttons in `app/l10n/app_*.arb`). Every
/// decision is stored with it, on the device and on the server
/// (`analytics_consents.consent_text_version`), so we can show which text a
/// yes was given under (Art. 7(1) DSGVO). A yes under an older or no version
/// counts as no decision yet: nothing is sent and the app asks again.
///
/// Bump both versions, archive both languages and ask again before any new
/// purpose (including advertising), recipient category, materially different
/// data category or new device storage or access, even for the same purpose
/// (§25 TDDDG). Send nothing under that consent until a new yes. Keep
/// refusals. Ask again for a new controller or joint controller relying on
/// consent, processor use for its own purposes, materially longer retention,
/// removal of a protective promise or a third-country transfer without
/// adequacy or appropriate safeguards. If unclear, ask again.
///
/// Update both policies and the §9 changelog before collection. This alone
/// suffices for another event within the same purpose, data and recipient
/// categories with no advertising or new device storage or access. A
/// same-category processor doing the same job may change this way if
/// retention is not materially longer and any new third-country transfer has
/// adequacy or safeguards (such as SCCs). Tell users about material changes.
///
/// Keep a version for spelling, grammar or style only if Legal confirms
/// unchanged meaning and the archive preserves both wordings in both
/// languages with exact effective times. The changelog and Git history must
/// identify the wording and policy live at each decision. Otherwise bump. See
/// docs/consent/README.md.
const consentTextVersion = '2027-01-01';
