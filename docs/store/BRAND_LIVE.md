# Brands named in Snacklist texts (BN-1)

One row per brand that Legal's rule BN-1 covers (`docs/store/LISTING.md`, "Brand rule BN-1"). The
columns are BN-1 point 2's, plus "Live" and "Wording until then".

- **Live** is `yes` only when the BN-1 point 1 trigger holds for an ordinary user on the day: Ops ran the
  end-to-end check and saved dated proof, Engineering Lead confirmed in writing, and Legal Review recorded
  a hash-bound brand check for the exact text. For Claude, a marketing surface (store texts, release
  notes, landing page, social, email) also needs Anthropic's written OK for the exact wording first.
- **Last verified** is the date of that check (`YYYY-MM-DD`, Europe/Berlin). Verify again on each store
  release and every week while a brand is named. A failed check sets Live to `no` the same day, and the
  brand leaves every text listed in its row within one working day (BN-1 point 7).
- **Texts that depend on it** lists every store listing file that names the brand.

`scripts/store-brands.ts` reads this table. In CI, a store description may name a brand only while its
row says Live `yes` and lists the file. On the day a text goes public, run
`deno run --allow-read scripts/store-brands.ts --publish`: every brand named must then be verified
that same day. The 2026-11-27 Siri line, still in the Kurzbefehl wording that predates BN-1 point 4, is in
`scripts/store-brands.baseline.json`, with the reason for each entry. `--publish` ignores that file.
Native Siri is a feature of the app with no page of its own, so its row needs no URL.

| Brand | Live | URL | Last verified | Proof | Texts that depend on it | Wording until then |
| --- | --- | --- | --- | --- | --- | --- |
| Siri | yes | - | 2026-12-03 | Peter's voice tests 2026-12-03 21:36 and 21:39 Europe/Berlin in Snacklist PM's chat (his words checked in that transcript) on build 1652 (commit 73670072, ships as 1.0.2): Shortcuts and native Siri in German and English. 2026-12-02 21:55 on the same build: "Add X to Snacklist" shows a Snacklist-or-Notes card. | `app/fastlane/metadata/de-DE/description.txt`, `app/fastlane/metadata/en-US/description.txt` | Today: the shortcut phrases "Snacklist add", "Snacklist what's on the list", "Open my Snacklist" and „Snacklist, füge etwas hinzu“, „Snacklist, was steht drauf“, „Öffne meine Snacklist“ may be named, in German and English, and the Siri Shortcut works in German and English. The natural phrases ("Add to Snacklist", "Add milk to Snacklist", "What's on my Snacklist?", "Show my Snacklist", „Füge etwas zu Snacklist hinzu“, „Füge Milch zu Snacklist hinzu“, „Was steht auf meiner Snacklist?“, „Zeig meine Snacklist“) may be named only once the 1.0.2 build (1652 or later, with #815) is live in the App Store, confirmed by Snacklist Ops' read-back. No text promises them before that. On "Add X to Snacklist" (and the German item phrases), iOS may show a Snacklist-or-Notes card the user has to tap. First use still needs one Allow / Turn On tap. Do not name phrases that are not in that catalog. |
| Alexa | no | - | never | - | - | Only ever „Snacklist-Skill für Amazon Alexa“ / "Snacklist skill for Amazon Alexa". |
| Claude | no | - | never | - | - | Off every marketing surface until Anthropic's written OK for the exact wording. Guides, support and in-app setup need no OK. |
| ChatGPT | yes | https://chatgpt.com/plugins/plugin_asdk_app_6b05de6be3e88191a49cf9e14c9d2724 | 2026-12-15 | Day-of check 2026-12-15, ChatGPT Free plan, Germany, Snacklist Premium test user; Snacklist Ops proof /workspace/snacklist/chatgpt-bn1/rerun-01..20; Legal Review check at head ac1e037c in /workspace/legal/reviews/2026-12-15-snacklist-pr857.md, site/content/landing/copy.yml sha256 2c7d1316bbaf15a1861a1d852ac0b2e038f81c831d2c0586ac8cfb536834fb2c | site/content/landing/copy.yml (landing card only) | Always with the plan and country qualifier („je nach ChatGPT-Tarif und Land“). |
