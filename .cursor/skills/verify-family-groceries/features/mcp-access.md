# MCP access (Zugänge)

**Market pilot.** With active personal Premium and the separate first trip off, open **More → Integrations & Access**. The copyable prompt and localized paste instructions come first. Opening the manual setup row reveals three optional steps. The ChatGPT listing link appears there only when available. The shopper completes installation, signs in to Snacklist and reviews access. **Copy setup instructions** / **Anleitung kopieren** copies a generic prompt for a compatible assistant, including `https://mcp.snacklist.app`. No list name, key or grant is copied. A paste cannot guarantee setup. Existing connections are below the guide. Keep scope changes explicit. Choosing individual lists leaves private-list creation off until the shopper checks it, even when every current list is selected. Only the broader choice includes all current and future lists. Paste only in an empty test chat and compare the clipboard to the visible prompt. Check Premium paused and a listing disabled in the fixture. Verified on 27 December 2026 at local commit `976fcaa031e1` (app library tree `2b9f16dc65c3`).

Open a single-list consent request from an older client. Check the selected list, decline, then repeat with approval. In Access, create a key, read the one-time value and revoke it. Use test credentials only. Check through 200% text. Last verified in the private Market pilot on 21 December 2026 at `5d21b541`.

Mehr → Zugänge shows the MCP server URL, the user's personal access tokens and the AI apps connected over OAuth. A token is shown once when it is created and works as a bearer token at the MCP endpoint (and the Siri endpoint). Revoking a token or disconnecting an app ends its access on its very next request, even though an OAuth access token is valid for an hour.

**Internal independent-list pilot.** Follow the [approval and revocation recipe](../../verify-snacklist/features/ai-assistants.md#check-list-permissions-in-the-internal-pilot) on a compatible local stack. Check the old single-list grant, selected lists, creation of a new private list, a later invitation and disconnect. Only the explicit future-lists choice follows the invitation. On the opt-in More screen open an app to read its permissions. Use the separate control to disconnect. Check cancellation, retry and the named confirmation. Verify that an existing key and a failed key read are both discoverable without opening Advanced. Last verified on 21 December 2026 at local commit `06ce69e8` with Flutter and local OAuth and MCP clients. Rechecked the Flutter permission choices on 21 December 2026 at local commit `4046463e`. Try each of one, two and three named lists with and without creation, then all current and future lists. Switching back to named lists must preserve the separate choice to create private lists. During each change read one set of instructions at a time.

## Independent lists pilot

On an isolated local stack, run
`scripts/verify.sh --only e2e -- tests/integration-lock.spec.ts -g "assistant creates"`.
The test enables both list switches, signs in at 358 px, confirms the
narrow default, opts into private list creation and reviews access and checks discovery.
A single `create_list` request creates a private list, a store and 100
items. Replaying the same request returns the same ID. A single
`add_items` call adds 100 more. Its retry reports 100 duplicates, leaving
exactly 200 items in the new list and none on the original default.
Open the new list and check the first product. The phone and the
assistant keep the same order within a walking position. Opening a list
must not request categories, store layouts or another order switch.
Also run
`scripts/verify.sh --only e2e -- tests/independent-lists.spec.ts -g "direct sharing"`
for single-list consent with an adopted list. The database gate covers
revocation, all three choices, editing 100 items, duplicate handling,
store order and rollback. See docs/MCP.md for the compact wire format.

## Sub-features for existing accounts

- `mcp-consent` is the page an AI app opens to connect (`/oauth/consent?authorization_id=…`, title "Zugriff erlauben?"; an unknown or expired request shows "Verbindung abgelaufen" with "Zurück zur Liste" and no server text, job 57): "Erlauben" approves, "Ablehnen" sends `access_denied` back to the app, and a signed-out user signs in on the way and lands back on it. After the decision (job 62) the page stays up while the app's callback loads: title "Verbunden" with "Fertig, du kannst zu <app> zurückkehren." (key `consent-done`), or "Nicht verbunden" with "Abgelehnt, du kannst zu <app> zurückkehren."; an app approved before gets "Verbunden" with "Fertig, du kannst zu deiner App zurückkehren." without the question.
- `mcp-tools` (17 tools: `list_households`, `list_lists`, `list_items`, `add_items`, `tick_items`, `untick_items`, `move_item`, `place_item`, `set_store_order`, `update_item`, `remove_items`, `get_item`, `merge_items`, `list_categories`, `list_recent`, `suggest_items`, `list_stores`; `tools/list` returned these 17 on 2026-11-23 on d023441d; five more, `create_list`, `rename_list`, `add_store`, `rename_store`, `set_store_layout`, only with the server switch `lists_stores` on). Tools take an optional `household` (`list_households` names them). A read-only access key (unified keys) calling a writing tool gets `isError` with `insufficient_scope`. `list_items` returns `counts` `{open, checkedLast24h}` for the list it reads, also with a `store` or `category` filter (job 62). `add_items` reads a count at either end of the name as the quantity ("Gurken 3", "2 Gurken"; a trailing one only 1 to 20 after a known name, so "Büroklammern 100" stays the name; job 61).
- `mcp-url` shows the endpoint with a copy button ("Kopiert"): `https://mcp.snacklist.app` in builds for the production project, `<API URL>/functions/v1/mcp` in builds for any other project, such as fg's local stack.
- `mcp-pat-create` creates a named token ("Token erstellen"), shows `fgp_…` once, then lists it after "Fertig" with the title `<name>` and the subtitle `…<last 4> · Erstellt am <date> · Noch nie benutzt` ("Zuletzt benutzt <date>" once it was used).
- `mcp-pat-revoke` revokes a token ("<name> widerrufen", then "Widerrufen"); the next MCP call with it gets 401.
- `mcp-apps` lists each OAuth app the user approved, with its device, „Verbunden am <date>“ and „Zuletzt aktiv <date>“.
- `mcp-disconnect` disconnects an app ("<app> trennen", then "Trennen"); the next MCP call with its unexpired access token gets 401.

- `api-keys` (job 73, behind the PostHog flag `public-api`; full for users since 2026-11-21, but off in fg's build, which sets no flag): with the flag on, a section "API" (key `api-section`) under the tokens with the API base URL (`api-url`, `<API URL>/functions/v1/api/v1`), a docs link (`api-docs`) and "API-Schlüssel erstellen" (`api-create`): a name and "Nur lesen" (`api-scope-read`, default) or "Lesen und schreiben" (`api-scope-write`), then the key once. Keys (`api-key-tile`) show "…<last 4> · Nur lesen" or "· Lesen und schreiben"; they are listed, revocable, also with the flag off, and never under the MCP tokens. Force the flag with `--dart-define=FLAGS_ON=public-api` (docs/ANALYTICS.md, "Feature flags"). verify-snacklist's features/ai-assistants.md has the full copy.
- `mcp-locked` (job 50, off by default): with `app_switches.integration_lock` on, `initialize` and `tools/list` work for a user without Snacklist Premium, every `tools/call` answers HTTP 200 with `isError: true` and "Dafür brauchst du einen anderen Snacklist-Tarif. Infos: <link>" (job 415: neutral, no price or call to action) (English by `Accept-Language`); the token stays valid. Then Zugänge (every build since job 328) shows the card `integration-premium` (`integration-buy`, or `integration-soon` / `integration-in-the-apps`) and every token and app as paused (`access-paused`, "Pausiert: braucht Snacklist Premium"); nothing is removed and new tokens can still be created. See features/purchases.md `iap-integration-lock`.
## How to get to it (user POV)

- Tap "Mehr" in the tab bar, then "Zugänge".
- An app appears under "Verbundene Apps" after the user approves it on the consent page. Supabase Auth sends the browser there, so only the web build shows it. On the Linux surface nothing opens that route, so the journey grants the app over HTTP as a precondition.

## Driving it with fg

Preconditions:

- Baseline from `features/README.md`; peter signed in on the list. One client is enough.
- For `mcp-apps` and `mcp-disconnect`: an approved OAuth client. `journeys/mcp-disconnect.sh` registers one dynamically and approves it as peter over HTTP: authorize, GET the authorization, POST the consent, then exchange the code with PKCE.

- **Consent page.** Not drivable with fg. Run `scripts/gates/e2e.sh --workers=1 tests/mcp.spec.ts tests/mcp-consent-wait.spec.ts`: the second shows "Fertig, du kannst zu Claude (E2E) zurückkehren." and "Verbunden" after "Erlauben"; the first approves on the page ("Erlauben"), denies ("denying consent sends access_denied back to the client") and signs in on the way ("a signed-out user signs in on the way to the consent page and lands back on it").
- **Open.** Run `fg tap --key tab-more` (once more if More reopened a subpage, see `features/README.md`), `fg marionette -- scroll-to --key more-access`, `fg tap --key more-access`, as `journeys/mcp-disconnect.sh` does. `fg wait --text "Verbundene Apps"` succeeds on `access-screen` (route `/more/access`; export and deletion are on the separate Konto page, `features/account.md`).
- **URL.** `fg wait --text "$(fg env | jq -r .apiUrl)/functions/v1/mcp"` succeeds. `fg tap --tooltip Kopieren` and `fg wait --text Kopiert` succeed.
- **Disconnect.** Run `fg tap --tooltip "<app> trennen"`, `fg wait --text "<app> trennen?"`, `fg tap --text Trennen` and `fg wait --text "<app>" --gone`. A `tools/list` POST to the MCP URL with the app's access token now returns 401. `fg db query "select count(*) from auth.sessions where oauth_client_id = '<client id>'"` returns 0.
- **Create a token.** Use a unique name, such as `N="Siri $(date +%s)"`. Run `fg tap --text "Token erstellen"`, `fg wait --label Name`, `fg type --label Name --input "$N"`, `fg tap --text Erstellen`. `fg wait --contains fgp_` returns the token. It reaches MCP (200). Then run `fg tap --text Fertig`; `fg find --contains "Noch nie benutzt"` shows its row.
- **Tools.** With that token as `$T`, POST to the MCP URL as `journeys/mcp-disconnect.sh` does (`curl -X POST "$(fg env | jq -r .apiUrl)/functions/v1/mcp" -H "authorization: Bearer $T" -H 'content-type: application/json' -H 'accept: application/json, text/event-stream'`) with `{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"add_items","arguments":{"items":[{"name":"Gurken 3"}]}}}`: the result text names Gurken with quantity "3", and `fg wait --text "3× Gurken"` succeeds on peter's app without a tap. Then `"name":"list_items","arguments":{"store":"dm"}`: `counts.open` equals `fg db query "select count(*) from items where status = 'active'" --as peter`.
- **Revoke a token.** Run `fg tap --tooltip "$N widerrufen"`, `fg wait --text "Token widerrufen?"`, `fg tap --text Widerrufen`, `fg wait --tooltip "$N widerrufen" --gone`. The token now gets 401 from MCP. `fg db query "select revoked_at from personal_access_tokens where name = '$N'"` is not null.
- **Proof.** Run `journeys/mcp-disconnect.sh`. It prints `PASS` with both status codes and the minutes the OAuth token had left, and saves `mcp-01-connected`, `mcp-02-disconnected` and `mcp-03-token-revoked` plus a recording.

## Gotchas

- Wait for each dialog's title before tapping. Taps sent during the open animation fail with `not_found`.
- Button labels inside dialogs ("Trennen", "Widerrufen", "Erstellen") are not listed by `fg find`. `fg tap --text` still finds them.
- The created token appears in `fg wait --contains fgp_` output. Keep that output out of committed logs.
- GoTrue only approves an authorization after the user has read it (GET `/auth/v1/oauth/authorizations/<id>`). A consent POST without it returns `oauth_authorization_not_found`.
- Grants and tokens pile up across runs (`fg up` keeps data). Use unique app and token names, as the journey does, or `fg up --fresh`; a second "Siri" token makes the tooltip "Siri widerrufen" ambiguous.
- The list of tokens and apps loads when the screen opens. Leave and reopen Zugänge to see a grant made over HTTP or a "Zuletzt benutzt" date.
