// The analytics consent text version the app shows now: the same value as consentTextVersion in
// app/lib/analytics/consent_version.dart (app/test/analytics/consent_version_test.dart checks it), the texts in
// docs/consent/<version>.md. A server event (Alexa add, purchase, voice, integration lock) goes
// out only while the user's newest answer is a yes to this version (Legal Review 2026-11-01,
// addendum 12:35; migration 20261101123500_consent_text_version.sql).
// Bump both versions, archive both languages and ask again before any new purpose
// (including advertising), recipient category, materially different data category
// or new device storage or access, even for the same purpose (§25 TDDDG).
// Send nothing under that consent until a new yes. Keep refusals.
// Ask again for a new controller or joint controller relying on consent, processor
// use for its own purposes, materially longer retention, removal of a protective
// promise or a third-country transfer without adequacy or appropriate safeguards.
// If unclear, ask again.
//
// Update both policies and the §9 changelog before collection. This alone suffices
// for another event within the same purpose, data and recipient categories with
// no advertising or new device storage or access. A same-category processor doing
// the same job may change this way if retention is not materially longer and any
// new third-country transfer has adequacy or safeguards (such as SCCs).
// Tell users about material changes.
//
// Keep a version for spelling, grammar or style only if Legal confirms unchanged
// meaning and the archive preserves both wordings in both languages with exact
// effective times. The changelog and Git history must identify the wording and
// policy live at each decision. Otherwise bump. See docs/consent/README.md.
export const CONSENT_TEXT_VERSION = '2027-01-01';

// Only the current yes authorizes server events.
export const CURRENT_CONSENT_TEXT_VERSIONS: readonly string[] = [CONSENT_TEXT_VERSION];
