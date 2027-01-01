# Analytics consent texts

One file per version of the analytics consent screen, DE and EN, word for word as the app showed
it, so we can show which text a decision was given under (Art. 7(1) DSGVO; EDPB Guidelines 05/2020
Rn. 108). The app stores the version with every decision (`consentTextVersion` in
`app/lib/analytics/consent_version.dart`), on the device and in `analytics_consents`.

| Version | File | Stored as | Shown by |
| --- | --- | --- | --- |
| 2027-01-01 | [2027-01-01.md](2027-01-01.md) | `2027-01-01` | Layered consent, optional survey and Play Install Referrer (current) |
| 2026-12-12 | [2026-12-12.md](2026-12-12.md) | `2026-12-12` | Snacklist: 2026-11-18, and after sign-in the account id (the same one used for a purchase, not an e-mail) is the PostHog id |
| 2026-11-18 | [2026-11-18.md](2026-11-18.md) | `2026-11-18` | Snacklist (job 270): 2026-11-14 with connected apps, MCP and API keys among the examples (Legal N-251); the server stopped counting its yes with 2026-12-12 |
| 2026-11-14 | [2026-11-14.md](2026-11-14.md) | `2026-11-14` | Snacklist (job 216): 2026-11-11 with Siri among the examples (Legal N-146); the server stopped counting its yes with 2026-11-18 (N-251) |
| 2026-11-11 | [2026-11-11.md](2026-11-11.md) | `2026-11-11` | Snacklist (job 178): 2026-11-10 with examples of the usage data; the server stopped counting its yes with 2026-11-14 (N-146) |
| 2026-11-10 | [2026-11-10.md](2026-11-10.md) | `2026-11-10` | Snacklist (job 174): 2026-11-01 with the new name; the server stopped counting its yes with 2026-11-11 (N-125) |
| 2026-11-01 | [2026-11-01.md](2026-11-01.md) | `2026-11-01` | Hummlist, from the release after PR "Consent text version and re-ask" on; the server stopped counting its yes with 2026-11-11 (N-125) |
| PR #165 text | [2026-11-01-pr165.md](2026-11-01-pr165.md) | nothing (no version field yet) | builds with #165, before this version field |
| 2026-10-30 | [2026-10-30.md](2026-10-30.md) | nothing (no version field yet) | builds up to b5d0fee |

A yes without a version, or with any version but the current one, counts as no decision: the app
sends nothing (no events or identifying flag requests), deletes the install id and the SDK's data on the device, as
on a no, and asks again. The server sends no event for it either (`analyticsSubject`).

A refusal or withdrawal stays off. Shared feature requests remain independent of consent.
After sign-in the server keeps the latest decision per installation for up to 20 installations.

## Changes after 2027-01-01

Bump both versions, archive both languages and ask again before any new purpose
(including advertising), recipient category, materially different data category
or new device storage or access, even for the same purpose (§25 TDDDG).
Send nothing under that consent until a new yes. Keep refusals.
Ask again for a new controller or joint controller relying on consent, processor
use for its own purposes, materially longer retention, removal of a protective
promise or a third-country transfer without adequacy or appropriate safeguards.
If unclear, ask again.

Update both policies and the §9 changelog before collection. This alone suffices
for another event within the same purpose, data and recipient categories with
no advertising or new device storage or access. A same-category processor doing
the same job may change this way if retention is not materially longer and any
new third-country transfer has adequacy or safeguards (such as SCCs).
Tell users about material changes.

Keep a version for spelling, grammar or style only if Legal confirms unchanged
meaning and the archive preserves both wordings in both languages with exact
effective times. The changelog and Git history must identify the wording and
policy live at each decision. Otherwise bump.

Keep old archives. Set the same date in `app/lib/analytics/consent_version.dart` and
`supabase/functions/_shared/consent_version.ts`. Record the policy revision and the date,
change and re-consent decision in §9. Consider cumulative changes from a reader's perspective.
For new device operations, refer any §25(2) exception to Legal. The public promise to
ask again for new analytics storage or access still applies. Consult an IT law specialist
before any advertising use of acquisition data or adding a controller relying on consent.
