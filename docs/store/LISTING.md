# Store listing copy

**Market copy for 1.0.8+1756.** The App Store and Google Play fields cover German (de-DE) and
English (en-US). Read them with the [Market artwork and delivery checklist](../STORE_SCREENSHOTS.md#market-listing).
Peter approved the exact Market copy and artwork, including the Play icon, on 2026-12-28.
The [listing plan](../../marketing/store-listings/README.md) binds those files to the build.
Changing them requires a new review. Publication goes through the protected release process.

## How to use

- Files are in fastlane deliver layout under `app/fastlane/metadata/`. One file is one field; the file's text
  is the field's value (a trailing newline is not part of it).
- iOS: `<de-DE|en-US>/{name,subtitle,keywords,promotional_text,description}.txt`.
- Android: `android/<de-DE|en-US>/{title,short_description,full_description}.txt`.
- In-app products: `iap/<de-DE|en-US>/{yearly,lifetime}.txt`, display name on line 1, description on line 2.
  Yearly is `com.snacklist.app.yearly` (auto-renewing, 1 year), Lifetime `com.snacklist.app.lifetime` (one-time).
- Check limits and Legal's word rules: `node app/fastlane/metadata/check.mjs` (exits 1 on a breach, prints the table below).
- The Play description has no Siri line (Siri is iPhone only) and names Google Play and the Google account for the
  subscription terms; the App Store description names Apple's EULA and the Apple account.

## What changed for Market

- The [independent list model](../INDEPENDENT_LISTS.md) replaces the old household promise. New lists
  start private. Each invitation covers one list. The four descriptions, two promotional texts and two Play
  short descriptions follow this model. The grocery example shows another shopper adding bread. The gift
  example stays private. No seconds-to-sync or exact aisle order is promised.
- Public samples showed different Apple subtitles and a different English name from the old text files.
  The proposal keeps the sampled names and subtitles, including “Snacklist: Grocery List” in English.
  Confirm the actual language record and fallback before changing any App Information field. The
  proposed Apple keywords also need review because they cannot be inventoried on public pages.
- Preserve the store-specific billing, renewal, privacy, terms and EULA lines. Review the current products
  and the purchase screen independently. The four IAP files are unchanged.
- The previous copy described assistant access without its plan condition. Omit that paragraph while
  the integration lock disclosure is held. There is no separate assistant, voice, or transcription promise.
  No third-party assistant is named, so there is no corresponding trademark notice in these drafts. Keep
  the notices with any future permitted mention, following BN-1 below.
- HP2 and N-355 still apply. The app retired prices, totals, trip mode and the separate purchase history
  in #957. Suggestions from previous purchases and recently used rows are distinct functions. No listing
  names categories, retailer chains, a price, an absolute “free” offer, a widget, a watch, push delivery,
  recipes or a third-party shopping service. Use `check.mjs` and the BN-1 checker together.
- Legal N-366 still applies. Any future Alexa line requires the Live=yes evidence and notice below.
  Describe what the skill does. No assistant logos, badges or device images. An example begins with
  “Alexa,” and must work as written in the certified skill. Store videos still require Amazon review for
  Alexa content. Neither Siri nor Alexa is a Premium benefit. Use the exact notices in BN-1 only for
  brands named in the text, with the localized equivalent where applicable.

## Brand rule BN-1

Peter approved BN-1 on 2026-11-27 08:57 Europe/Berlin. It replaces the 2026-10-31 "no assistant brand named" rule
(Legal N-80..N-86, "no marketing strings naming Claude; keep the brand-free AI line"). Copied verbatim from Legal Review
`2026-11-26-snacklist-715-release-notes.md`, section "LH4.2 Rule BN-1 (paste-ready)". Each brand's status is in
`docs/store/BRAND_LIVE.md`; `scripts/store-brands.ts` checks the listing texts against both (`--publish` on the day a
text goes public).

> **BN-1: naming other companies' products (Snacklist). Replaces the 2026-10-31 "no assistant brand named" rule when Peter approves. Applies to Siri (Apple), Alexa (Amazon), Claude (Anthropic), ChatGPT (OpenAI) and every future brand.**
>
> **1. Trigger (all must hold, checked on the day the text goes public).** The integration is public and works for an **ordinary user** (fresh account in Germany, not a tester or admin, on the plan the text names), in the countries the text covers. "In review", "approved but not published", "certified but not enabled" and "coming soon" do not count. Plans and countries that do not work must be named in the text or left out.
> **2. Who verifies, and how.** Ops runs the end-to-end check on the day and saves dated proof (URL, screenshot, account type, time); Engineering Lead confirms in writing; Legal Review records a hash-bound brand check for the exact text. The result goes into `docs/store/BRAND_LIVE.md` (one row per brand: URL, last verified date, proof path, texts that depend on it). Re-verify on each store release and weekly while a brand is named.
> **3. Surfaces.**
> - **Never, for any brand:** app name, subtitle, keywords field, promotional text, Play title and short description, screenshots, preview videos, captions and media file names, in-app purchase names and descriptions, paywall and Premium benefit lines, logos, badges, icons.
> - **Allowed for a brand that meets the trigger:** store release notes and long description (one plain mention per brand per text), website (landing, guides, support, FAQ), in-app setup and how-to screens (for example "connect Snacklist to Claude"), social posts (plain text, no @-tags or hashtags of the brand, no reposted brand artwork).
> - **Claude on marketing surfaces** (release notes, store description, landing, social, email) needs Anthropic's written OK for the exact wording first, because its Directory Terms bind us to its Trademark Guidelines. How-to guides, support and in-app setup need no OK.
> - **Premium benefit lines name the capability, not the brand**: "KI-Assistenten, die MCP unterstützen".
> **4. Phrasing.** Use only: "in [Brand]" / "available in [Brand]", "für [Brand]", "mit [Brand] nutzen" (Siri: "per Siri-Kurzbefehl" until the native device test has passed, then "mit Siri"); Alexa only as "Snacklist-Skill für Amazon Alexa" / "Snacklist skill for Amazon Alexa". Never: "Works with Alexa" (a certified badge), "works with" or "compatible with" for ChatGPT or Claude, "partner", "official", "certified", "recommended by", "powered by", "built with", "by [Brand]", "[Brand] app" for our own product, a brand inside a product or feature name, "Alexa-Snacklist", Alexa as verb, possessive or plural, a brand more prominent than "Snacklist", ™ or ®, translated brand names, a brand's slogans.
> **5. Trademark notices.** The imprint names every brand we name (Siri/Apple, Alexa/Amazon, Claude/Anthropic, ChatGPT/OpenAI, Google Play and Android). The App Store release notes and description carry the notice sentences for the brands named in that text: "Siri ist eine Marke von Apple Inc." / "Amazon, Alexa und alle zugehörigen Marken sind Marken von Amazon.com, Inc. oder seinen verbundenen Unternehmen." / "Claude ist eine Marke von Anthropic." / "ChatGPT ist eine Marke von OpenAI." (EN equivalents). Where space is short (Play release notes) the notice may stay in the listing and imprint. No ™ or ®.
> **6. Premium and plan qualifiers.** Every line that names an AI assistant or the API carries "mit Snacklist Premium" / "with Snacklist Premium" as long as the integration lock is on, and is used only while Premium can be bought. Lines for Siri and Alexa never mention Premium and must not share a sentence with the Premium line. A plan or country limit on the other side (for example ChatGPT plans) is named ("je nach ChatGPT-Tarif und Land") unless the day-of check shows it works for every plan and country the text covers.
> **7. Removal.** A brand comes out of every surface it is on **within one working day** (store texts at the next update, or at once on Play and the website) when: the listing, plugin or skill is delisted, rejected, paused or disabled; the brand owner objects; a plan, country or Premium change makes the claim untrue; or the weekly check fails. Engineering Lead owns the removal; Ops owns the weekly check; the `BRAND_LIVE.md` row is updated the same day.
> **8. Keyword and metadata ban.** No brand name in the App Store keywords field, app name, subtitle or promotional text, and none in the Play title, short description or tags (Apple 2.3.7; Play metadata policy). Brand names in URLs only in how-to slugs (for example `/guides/claude`), never in titles or paths of marketing pages.
> **9. Future brands.** A brand not named above is generic-only until Legal Review adds a row to this rule after checking (a) the owner's trademark and brand guidelines, (b) the platform or directory terms we accepted, (c) plan and region limits, (d) the notice sentence, (e) the live check. No new question to Peter is needed if the brand passes; a brand that fails stays generic.

## Snacklist Premium in the listing

A listing claims only what the release actually offers. Peter's pitch (P3a, `docs/PRODUCT_FEATURE_MAP.md`) also names an export, which the
app does not have as a Premium feature, so no field names one:

- History and the planned-and-paid comparison, the earlier Premium bullets, are off (HP2) and gone.
- AI assistants (MCP) and the API need the account's own Premium: the server switch `integration_lock` is on in production since
  2026-11-24 (testers keep access). The separate `integration-lock` disclosure hold in `releases/flags.json` remains unreleased.
  Until cleared, no field lists them under Premium (Legal N-354).
  `check.mjs` reads the hold: unreleased, a Premium paragraph naming MCP or the API fails; released, one without them fails.
- There is no Premium export. The account export „Meine Daten exportieren“ (`export_my_data`) is the GDPR copy everyone gets and is never a
  Premium benefit.
- Personal colour choices apply to each shopper’s view. They are separate from Premium. No photo feature is promised.
- Lifetime is a plan: the same features as the yearly plan, bought once.

Until the disclosure hold is released the Premium paragraph names the plans only. Keep the following
possible benefit lines for a separate, hash-bound review if that changes.

```text
Snacklist Premium gibt es jährlich oder als einmaligen Kauf (Lifetime, mit denselben Inhalten wie das Jahresabo). Es schaltet frei:
• KI-Assistenten, die MCP unterstützen, mit deiner Liste verbinden
• Eigene Automationen mit der Snacklist API
```

```text
Snacklist Premium comes as a yearly subscription or a one-time purchase (Lifetime, with the same features as the yearly plan). It unlocks:
• Connect AI assistants that support MCP to your list
• Your own automations with the Snacklist API
```

Any restored assistant paragraph must also state the plan requirement. Check the in-app benefit lines
`premiumBenefitAi` and `premiumBenefitApi` and the access path against that release.

## Character counts

| file | what | count | limit |
| --- | --- | ---: | ---: |
| `de-DE/name.txt` | chars | 24 | 30 |
| `de-DE/subtitle.txt` | chars | 29 | 30 |
| `de-DE/keywords.txt` | chars | 86 | 100 |
| `de-DE/promotional_text.txt` | chars | 121 | 170 |
| `de-DE/description.txt` | chars | 2065 | 4000 |
| `android/de-DE/title.txt` | chars | 24 | 30 |
| `android/de-DE/short_description.txt` | chars | 74 | 80 |
| `android/de-DE/full_description.txt` | chars | 1849 | 4000 |
| `en-US/name.txt` | chars | 23 | 30 |
| `en-US/subtitle.txt` | chars | 28 | 30 |
| `en-US/keywords.txt` | chars | 84 | 100 |
| `en-US/promotional_text.txt` | chars | 118 | 170 |
| `en-US/description.txt` | chars | 1927 | 4000 |
| `android/en-US/title.txt` | chars | 24 | 30 |
| `android/en-US/short_description.txt` | chars | 68 | 80 |
| `android/en-US/full_description.txt` | chars | 1759 | 4000 |
| `iap/de-DE/yearly.txt` | name | 26 | 30 |
| `iap/de-DE/yearly.txt` | description | 39 | 45 |
| `iap/de-DE/lifetime.txt` | name | 26 | 30 |
| `iap/de-DE/lifetime.txt` | description | 31 | 45 |
| `iap/en-US/yearly.txt` | name | 24 | 30 |
| `iap/en-US/yearly.txt` | description | 37 | 45 |
| `iap/en-US/lifetime.txt` | name | 26 | 30 |
| `iap/en-US/lifetime.txt` | description | 35 | 45 |

## What each file replaces

Reconcile these fields with the approved store records before using them.

| File | Console field it replaces |
| --- | --- |
| `<loc>/name.txt`, `subtitle.txt`, `keywords.txt`, `promotional_text.txt`, `description.txt` | App Store Connect, version page for the locale: Name and Subtitle (App Information), Keywords, Promotional Text, Description |
| `android/<loc>/title.txt`, `short_description.txt`, `full_description.txt` | Play Console, Main store listing for the language: App name, Short description, Full description |
| `iap/<loc>/yearly.txt`, `lifetime.txt` | App Store Connect, the product's localization (Display Name, Description), and Play Console, the product's name and description; the old English-only de-DE Lifetime text ("Unlocks premium for your household, once.") |

The in-app product texts say what Premium is tied to without naming the household: "Für dein Konto" / "For your account".
Reason: `docs/PURCHASES.md` "Per-user Premium" (job 185) has the buyer hold Premium in every household they are in.

## Review requirements

1. **Owner and scope.** Peter reviews both locales and the exact artwork and text digests. Confirm which
   main listings, translations, custom pages, experiments and inherited assets are in scope. Approval
   of a binary, release note, historic caption or a PR alone cannot authorize listing publication.
2. **Premium.** Keep N-348 to N-350 and N-362 to N-365 on account ownership. Verify actual availability
   and terms. Retain the LK1 Play listing check and `premium_offer` prerequisites
   ([paywall release](../PAYWALL_RELEASE.md), section 5.4). N-354 still gates any assistant or API
   benefit line. No release flags or product access change with this copy.
3. **Legal.** Check the exact hashes, subscription disclosure and trademark decisions on the intended
   date. L24-6 option A keeps the localized terms and Apple EULA lines directly after the privacy line.
   Keep the custom EULA field empty. Verify each privacy URL and the terms links in the release countries.
   The English lines read `Terms of Use: https://snacklist.app/en/terms` and
   `Apple’s Licensed Application End User License Agreement: https://www.apple.com/legal/internet-services/itunes/dev/stdeula/`.
   The German lines read `Nutzungsbedingungen: https://snacklist.app/nutzungsbedingungen` and
   `Standard-Lizenzvertrag von Apple (Licensed Application End User License Agreement): https://www.apple.com/legal/internet-services/itunes/dev/stdeula/`.
4. **Conditional holds.** Do not reuse the earlier 1.0.2 Siri wording or its last-line notice as a
   standing approval (#827). Any future voice claims still need device and locale verification. Keep
   N-187 to N-195 on captions and the blocked Play voice frames. Check ratings in both accounts. No
   age is advertised. Promotional text is reviewed with the rest of the copy even where editable separately.
5. **Release.** The owner of the release process reconciles actual draft records, approved locale
   hashes and the exact target build before delivery. No workflow, submission or live edit is part
   of this package. Recheck public pages and the store records after any separately authorized rollout.

## Store-upload gate list

- N-438 still excludes the historical English take and its derivatives. The replacement
  Market preview shows “Honey” at 4.6 seconds. Use only the video selected by the listing plan.
- Check the store records for any additional destinations, inherited art and custom pages.
  The publisher manages the German and English main listings only. Keep the product texts separate.
