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
| Claude | yes | https://claude.ai/directory/snacklist | 2026-12-17 | Store build 1.0.4 (1701) live on the App Store and Google Play on 2026-12-17. Peter approved the in-app line. Same-day Ops S2.3 fresh-account check is pending, and Legal's SHA-bound GO is pending. Do not flip `app_switches.claude_listing` in production until both are done. | - | In-app line only (Mehr › Integrationen & Zugänge). Landing, store listings, the paywall and every marketing surface stay off until Anthropic's written OK for the exact wording. The in-app sentence keeps „mit Snacklist Premium“ and „je nach Claude- oder ChatGPT-Tarif und Land“ / "depending on your Claude or ChatGPT plan and country". |
| ChatGPT | yes | https://chatgpt.com/plugins/plugin_asdk_app_6b05de6be3e88191a49cf9e14c9d2724 | 2026-12-15 | Day-of check 2026-12-15, ChatGPT Free plan, Germany, Snacklist Premium test user; Snacklist Ops proof /workspace/snacklist/chatgpt-bn1/rerun-01..20; Legal Review check at head ac1e037c in /workspace/legal/reviews/2026-12-15-snacklist-pr857.md, site/content/landing/copy.yml sha256 2c7d1316bbaf15a1861a1d852ac0b2e038f81c831d2c0586ac8cfb536834fb2c | site/content/landing/copy.yml (landing card only) | Always with the plan and country qualifier („je nach ChatGPT-Tarif und Land“). |

## The in-app Claude line

Mehr › Integrationen & Zugänge can name Claude and ChatGPT together in one line. The sentence names both, so the line is on screen only when both halves are on. This section is the switch for the Claude half. The landing page is not this switch: Claude stays off every marketing surface until Anthropic's written OK.

Three values, and what the app does with them:

| | What it is | Claude today |
| --- | --- | --- |
| This file, Claude row, Live | The legal record (BN-1 point 1). Yes here is the in-app line only. Landing, store listings, the paywall and every marketing surface stay no until Anthropic's written OK. | `yes` (in-app line only) |
| `app_switches.claude_listing` | The server switch. Seeded off in `supabase/migrations/20261216120000_claude_listing_switch.sql`. Only the service role writes it. Signed-in clients read the boolean through `claude_listing()`. The table itself stays closed. | `false` (production stays off until Ops S2.3 and Legal GO) |
| `claudeBrandLive` in `app/lib/settings/chatgpt_listing.dart` | The value the app uses when that read fails, is still open, or the device is offline. Not the on switch. | `false` |

The app shows the line when the read returns true and ChatGPT's build constant `chatgptBrandLive` is true. `chatgptBrandLive` still has to match this file's ChatGPT row (`access_screen_test.dart`). It is not on the server switch: an unreadable ChatGPT switch would have to default on, and a pull would not hold while the page cannot read the server. Pulling ChatGPT still means a build that sets `chatgptBrandLive` to false, in the same change as this row's Live cell.

While this row says Live `no`, `access_screen_test.dart` fails if `claudeBrandLive` is true, and it fails if the last migration statement that sets `claude_listing` turns the switch on (every file in `supabase/migrations`, in filename order). The row now says Live `yes` for the in-app line only. The same test still fails if that last statement turns the switch on, and `claudeBrandLive` stays false: the production flip is the hand update below, not a migration, and it waits for Ops' same-day S2.3 fresh-account check on store build 1.0.4 (1701) and Legal's SHA-bound GO. Leave `claudeBrandLive` false so a failed read keeps hiding the line. A database flipped by hand can still show the line; do not run that update until both are done.

The page reads the switch each time it is opened. No store release. A device that cannot read it keeps the line hidden. PostHog flags are not this switch: without an analytics yes they are one shared evaluation, and the read is a request to the analytics host. This one is a Postgres boolean, the same path as `unified_keys` and `mcp_lists_stores`, and it adds no tracking.

### Turn the line on

Do this only after BN-1 point 1 holds for the in-app line: Ops ran the end-to-end check and saved dated proof, Engineering Lead confirmed in writing, and Legal Review recorded a hash-bound brand check for the exact text. The in-app line is setup, so it needs no written OK from Anthropic. The landing page, store texts, release notes, social and email still do.

Repo status on 2026-12-17: step 1 is prepared. This row is Live `yes` for the in-app line only, dated to store build 1.0.4 (1701). Step 2 has not been run. `app_switches.claude_listing` stays off in production until Ops finishes the same-day S2.3 fresh-account check on that build and Legal records a SHA-bound GO for this change. Do not run step 2 before both.

1. Set this file's Claude row to Live `yes` with the URL, the date, the proof and the texts that name Claude. Texts stay empty while no store listing file names Claude. Do not set `claudeBrandLive` to true. Do not add Claude to the landing page, a store listing, the paywall or any marketing surface.
2. On production (project `jdwqrallbpdbshrdhenk`), as the service role, in the dashboard's SQL editor or through the Management API:

```sql
update public.app_switches
set enabled = true, changed_at = now()
where key = 'claude_listing';
```

3. Open Mehr › Integrationen & Zugänge. The line is there after the read, in German and English, with the Claude and ChatGPT links. No app release.

### Pull the line

BN-1 point 7: a failed check sets Live to `no` the same day, and the brand leaves the line within one working day.

1. Set this file's Claude row back to Live `no`.
2. As the service role:

```sql
update public.app_switches
set enabled = false, changed_at = now()
where key = 'claude_listing';
```

3. The line is gone the next time the page is opened, on every build that contains this switch. Builds from before it already keep Claude off. No app release. A device that cannot read the switch stays off.
