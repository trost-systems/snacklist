# Round AK: Integrations & Access progressive disclosure (23 December 2026)

Draft PR (this branch), labelled `do-not-merge`, never merge. No app, `supabase/` or
`alexa/` change. Mock data only. Changelog: `none`.

Peter (23 Dec 2026): use progressive disclosure. The page should mainly be about the
connectors Snacklist already has. First show a short guide for connecting an AI assistant
through the normal OAuth flow. Creating keys belongs under Advanced options as a fallback.
Connecting an AI over MCP should not require creating a key. API keys stay under Advanced.
Market redesign replaces the old design completely — every option is Market only, no
design-switch flag. K2 still applies: hide Create without Premium; existing keys stay
visible and revocable.

## Where

- Sandbox `docs/design/rounds/`, brought forward from round DM (`origin/job/496-dup-actions-proto`);
  rounds T, SR, FH, AE and DM keep their pages. Round AK is `src/ak/`, page `/access/ak/`, first
  card on the overview `/`.
- Controls: option, scenario (empty · Premium, connected, keys present, free · existing key,
  free · empty), light/dark, 100/200 % text, DE/EN. URL example:
  `/access/ak/?o=ak1&f=empty&theme=light&text=100&lang=de`.
- Phones are live: Connect / Advanced, copy MCP URL, create or revoke a key (Premium only),
  disconnect. Market (Pickle) tokens only.

## Options

| Label | Slug | In one line |
| --- | --- | --- |
| Today | `today` | Market access page: connected apps, Connect CTA, Siri, Advanced for MCP + keys |
| AK1 | `ak1-oauth-guide` | Three-step OAuth guide first + “no key needed”; Advanced for keys |
| AK2 | `ak2-connector-cards` | Named connector cards (ChatGPT, Claude, other MCP, Siri, Alexa) |
| AK3 | `ak3-two-layer-advanced` | Today’s connectors; Advanced has address then Keys & API |
| AK4 | `ak4-jobs-not-tools` | Job rows (“Connect ChatGPT”, …, “Use with code”); keys via that job |
| AK5 | `ak5-status-only` | Status + one Connect CTA; quiet “Advanced options” link |

## Measured

`scripts/verify-ak.mjs` in the built sandbox at 390×844. See the table on `/access/ak/`
(`src/ak/meta.ts`). K2 holds on every option. MCP URL and Create never appear before Advanced
on the primary path.

## Recommendation

**AK1** (short OAuth guide first). Runner-up **AK5**. Open questions AK-Q1–AK-Q10 with defaults
are on the page and below.

## Open questions (defaults in brackets)

1. AK-Q1: Which option should the app build? [AK1]
2. AK-Q2: OAuth guide on the page, or only inside the Connect sheet? [On the page, three short steps]
3. AK-Q3: Where does the MCP server URL live? [Only under Advanced (and “other assistant” sheet)]
4. AK-Q4: One Advanced layer, or two (AK3)? [One layer; address and keys together]
5. AK-Q5: Named connector cards, or one Connect CTA? [One Connect CTA; listings in the setup sheet]
6. AK-Q6: Confirm K2 (hide Create without Premium; keys stay visible)? [yes]
7. AK-Q7: “You don’t need a key” on the page or only in setup? [On the page above the steps]
8. AK-Q8: Flag, or straight on Market? [Straight on Market; no design-switch flag]
9. AK-Q9: Siri as its own section, or in connector cards? [Own section under connectors]
10. AK-Q10: Force Advanced open when keys exist? [Yes, as Today]

## Preview

`dpl_GTcVGpp9r5i4WXkznWCM3RDSiPgP` on `family-groceries-design` (SSO / Deployment Protection on;
no public domain added, protection not turned off):
https://family-groceries-design-cne2t5iwq-peter-trost.vercel.app/access/ak/
Share link (SSO cookie; expires ~23 h):
https://family-groceries-design-cne2t5iwq-peter-trost.vercel.app/access/ak/?_vercel_share=bAif6gMEvTaik01abGVF93BJG2neqUfM
