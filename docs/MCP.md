# MCP server

The shopping list is available to AI assistants (Claude, ChatGPT, any MCP
client) through a Model Context Protocol server. It runs as the Supabase edge
function `mcp` and speaks MCP over streamable HTTP.

| | |
| --- | --- |
| Endpoint (public) | `https://mcp.snacklist.app` (Vercel proxy, see [Public URL](#public-url-mcpsnacklistapp)); `https://mcp.hummlist.com` keeps working |
| Endpoint (hosted function) | `https://jdwqrallbpdbshrdhenk.supabase.co/functions/v1/mcp` |
| Endpoint (local stack) | `http://127.0.0.1:54321/functions/v1/mcp` |
| Protected Resource Metadata | `<endpoint>/.well-known/oauth-protected-resource` |
| Authorization server | Supabase Auth, `https://jdwqrallbpdbshrdhenk.supabase.co/auth/v1` |
| Credentials | OAuth 2.1 access token, or a personal access token (`fgp_…`); with the switch `unified_keys` on, any personal key with its scopes ([below](#scopes-one-key-for-mcp-and-the-api)) |
| Protocol versions | 2026-07-28 (`server/discover`, stateless) and 2025-11-25 down to 2024-11-05 (`initialize`), chosen per request by `MCP-Protocol-Version` |
| Authorization server, 2025-11-25 and older | Supabase Auth (dynamic client registration) |
| Authorization server, 2026-07-28 | `<endpoint>/oauth`, Supabase Auth behind a front that adds Client ID Metadata Documents ([below](#protocol-2026-07-28-client-id-metadata-documents)); dynamic registration works there too |

Open **More → Integrations & Access**. For independent lists,
**Connect an AI assistant** comes first. Copy the address, add it as
an MCP server in the assistant and sign in to Snacklist. OAuth needs no
personal key. Production builds show `https://mcp.snacklist.app` and
local builds show `<project>/functions/v1/mcp`.

## Public URL (mcp.snacklist.app)

`https://mcp.snacklist.app` is the public MCP URL, and `https://mcp.hummlist.com`
(the URL before the rename) serves the same. The Vercel project
`hummlist-mcp` serves it from [`mcp-proxy/`](../mcp-proxy/README.md): a
`vercel.json` that rewrites every request to the edge function, with no
build or secrets. A person who opens the URL in a browser gets a static
page instead, in German or English, that says what the address is for. The Lead created that project
([`NEEDS_LEAD.md`](NEEDS_LEAD.md#mcpsnacklistapp-set-up-as-mcphummlistcom)).

Both URLs reach the same function and stay valid. A client keeps the URL it
was set up with; one token works on both.

| | `https://mcp.hummlist.com` or `https://mcp.snacklist.app` | `…supabase.co/functions/v1/mcp` |
| --- | --- | --- |
| `resource` in the metadata | the host the client called | `https://jdwqrallbpdbshrdhenk.supabase.co/functions/v1/mcp` |
| `resource_metadata` in a 401 | `https://<host>/.well-known/oauth-protected-resource` | `<endpoint>/.well-known/oauth-protected-resource` |
| Authorization server | Supabase Auth on supabase.co | Supabase Auth on supabase.co |

How the function knows which host the client used: every rewrite adds a
query marker (`via=mcp-hummlist` or `via=mcp-snacklist`), which makes the
function advertise that public URL; anything else gets the supabase.co
values. (It would also accept `x-forwarded-host` for those same hosts, but
Supabase's gateway replaces that header.) Only the public hosts from
`MCP_PUBLIC_URL` (default both `https://mcp.hummlist.com` and
`https://mcp.snacklist.app`) can be advertised, so a spoofed signal cannot
point a client anywhere else (`docs/DECISIONS.md`, Job 26).

`scripts/mcp-smoke.sh <endpoint>` checks a host the way a client discovers
it: the 401, metadata on the same host, the authorization server metadata
and the hint-less `openid-configuration` fallback. When `MCP_SMOKE_TOKEN`
holds a token (a personal access token or an OAuth access token), it also
runs the handshake and `tools/list`. It never prints the token.

```bash
scripts/mcp-smoke.sh https://mcp.snacklist.app
scripts/mcp-smoke.sh https://jdwqrallbpdbshrdhenk.supabase.co/functions/v1/mcp
MCP_SMOKE_TOKEN=fgp_… MCP_PROTOCOL_VERSION=2026-07-28 scripts/mcp-smoke.sh <endpoint>
```

`MCP_PROTOCOL_VERSION` picks the protocol revision. The default is
`2025-11-25`, which most clients speak today. For it, `initialize` must
answer 200 with that `protocolVersion`, a `serverInfo.name` and
`capabilities.tools`. The script keeps an `mcp-session-id` if the server
returns one, and `notifications/initialized` must get 202. For `2026-07-28`
(the stateless revision, no `initialize`), `server/discover` must list the
version in `supportedVersions`, name the server in
`_meta["io.modelcontextprotocol/serverInfo"]` and offer
`capabilities.tools`. Every request then carries the `_meta` envelope and the
`mcp-method` header, as the SDK client does. In both revisions, `tools/list`
must return tools that each have a name, a description and an `inputSchema`
of type `object`, `add_items` among them. In `2026-07-28`, `tools/list` must
also carry `resultType: "complete"`, a whole `ttlMs` and a `cacheScope`, a
mismatched `Mcp-Method` and a `tools/call` without `Mcp-Name` must get 400
with `-32020`, and an unknown version `-32022` naming `2026-07-28`. Any other
version exits 2.

`MCP_SMOKE_CIMD=1` (2026-07-28 only) adds the authorization server front's
checks: `client_id_metadata_document_supported`, the same authorization
server when the well-known metadata is asked with the version header, and a
400 `invalid_client` without a redirect for an http client_id URL.
These only read. `MCP_SMOKE_CIMD_CLIENT=<document URL>` also sends that
client through the front's authorize endpoint, which fetches the document and
registers its client; use it against a local stack only, never production.

Where it runs: the `site-agent` gate probes `https://mcp.snacklist.app` in
both versions without credentials, so the 401 for `initialize` and for
`server/discover` and the metadata are hard checks on every PR. Production
runs main's last deploy, so the checks of what a branch changes run against
the branch's own server in `e2e/tests/mcp-smoke.spec.ts` (both versions,
with a throwaway household's token, `MCP_SMOKE_CIMD=1`). After every deploy
`scripts/smoke-remote.sh` runs both versions against the hosted function,
2026-07-28 with `MCP_SMOKE_CIMD=1`, read-only. A real document through the
hosted front is not part of it: that would register a client in production
(`NEEDS_PETER.md`, "Job 94").

`node --test scripts/mcp-smoke.test.mjs` runs the script against a fake
server (`scripts/mcp-smoke-fixture.mjs`) and shows that each check fails on
the breakage it exists for. `e2e/tests/mcp-smoke.spec.ts` runs it in both
revisions against the local stack, with a throwaway household's token.

Vercel's limits for the proxy are in
[`mcp-proxy/README.md`](../mcp-proxy/README.md#vercel-limits-docs-read-2026-10-28).
They matter for one case only: a tool call that sends no byte for 120 s
fails on mcp.snacklist.app (and mcp.hummlist.com) with `ROUTER_EXTERNAL_TARGET_ERROR`. The tools
answer in well under a second, and the supabase.co URL has no such limit.

## Limits

Per signed-in user, over all MCP requests after authentication (any household,
OAuth or access token): a token bucket of 20 requests refilled at 60 a minute,
and, since job 419, 1000 requests a UTC day per account that MCP and the API (`docs/API.md`)
share: one tool call (`tools/call`, each one of a batch) or one API request counts one;
`initialize`, `tools/list`, `ping` and notifications use the bucket only, and a tool call the plan
gate refuses (the locked answer) is given back. Over either limit, the function answers `429` with
`Retry-After` (seconds) and a JSON-RPC error `-32000` "Rate limit reached.
Retry later." without reading the request. A request while the account is
being deleted gets `503`. The numbers are `BURST`, `PER_MINUTE` and `PER_DAY`
in `supabase/functions/api/limits.ts`, one place for MCP and the API; `public.mcp_take` counts the bucket in
`public.mcp_rate` (one row per user, service only) and the day in `public.account_days` (one row
per user and day, shared with `api_begin`), and `purge_mcp_rate()`
deletes buckets unused for a day and days before yesterday (pg_cron `purge-mcp-rate`, 03:43 UTC). Before
job 336, 60 concurrent calls with one token were all served (job 331 F5).

## Tools

### Independent lists · MCP 2.0

A converted account sees a list-only catalog. Use `list_lists` to see the
approved names, IDs and default. An unqualified action requires an approved
default. If a name is missing or ambiguous, ask the shopper for a choice.
Never retry against another destination. The server checks the current
grant and membership again when it writes. Personal keys still have their
original list and scope. The [rollout guide](INDEPENDENT_LISTS.md) also
covers accounts partway through conversion.

See [Independent list approval](#independent-list-approval) for the picker and grant checks.

#### Create and fill a private list

When a shopper asks for a new list, call `create_list` once. The request
can omit items, provide an empty array or supply up to 100 items.
Mix plain strings and objects as needed. A store is optional. The store
on an item overrides the shared store. The new list includes the stores
named in the request.

```json
{"name":"Camping","requestId":"trip-2026-12-20-1","store":"Lidl","items":["Csirkemell","Lazac","2 Gurken",{"name":"Skyr","quantity":"500 g","store":"Edeka"}]}
```

Generate a fresh `requestId` (1–64 characters) for each intentional creation.
Reuse it with the same arguments after a timeout. The list, its grant, the
stores, items and retry record commit together. A replay returns the same
`id` and `alreadyCreated: true`, even if the shopper has since ticked items.
Conflicting reuse fails. The receipt contains hashes, list ID and consent
reference. It is scoped to the current approval. Creation leaves the default
and sharing settings of other lists untouched.

#### Shop and edit in batches

| Tool | Arguments and result |
| --- | --- |
| `list_items` | `list?`, `store?`, `details?`. Returns `open` and `sections` in store order. Each section has `store`, `count` and `items` in walking order. Unassigned items come last even with a store filter. Counts cover the returned items. Set `details:true` for IDs and individual fields. |
| `add_items` | `list?`, `store?`, `items` (1–100). Supply strings or objects with `name`, optional `quantity`, `brand`, `properties` and `store`. Existing lists require existing stores. A clean success returns only `{"added":100}`. Up to three exact duplicates appear under `alreadyOnList`. Larger repeats return a `duplicates` count. Similar names stay separate. Up to three pairs appear under `similar`, with `moreSimilar` if needed. |
| `update_items` | `list?`, `store?`, `items` (1–100). Use names or IDs for a shared move, or objects with `item` and the fields to change. Omit unchanged fields. Use `null` to clear store, quantity, brand or properties. A missing, ambiguous or conflicting edit cancels the batch. Returns `updated`. |
| `tick_items`, `remove_items` | `list?`, `items` (1–100 names or IDs). Use `tick_items` with `undo:true` to restore. Returns a count, up to three `notFound` entries and the number of additional misses in `moreNotFound`. |
| `suggest_items` | `list?`, optional `prefix`, `due`, `recent` and `limit` (1–50, default 10). Recent purchases include IDs for undo. |
| `merge_items` | `list?`, `keep`, `merge`. Ask the shopper before merging two open items. |
| `place_item`, `set_store_order` | `list?` and either `item` with one of `before` or `after` in the same store, or `store` and `items` in route order. New products follow known positions until the shopper teaches the route. |
| `list_stores`, `add_store`, `rename_store`, `rename_list` | List stores by name. Add by `name`, rename a `store` or `list` with `name`. Management requires the server switch described below. |

Products with a known place return to that position on the next shop.
New products follow them. Variants added together at the same position
keep their input order, including on the phone.

For a single correction across several products, use `update_items`.

```json
{"list":"Camping","store":"Lidl","items":["Skyr",{"item":"Lazac","name":"Lazacfilé","quantity":"400 g"}]}
```

#### Approval and rollout

When both `independent_lists` and `mcp_lists` are enabled for a
fully converted account, a new assistant connection offers three choices.
`mcp_lists` is separate from `mcp_lists_stores`: turning the list-only
catalog on does not expose list and store tools to legacy connections.

- **Choose lists** grants only the checked lists by default. Private list creation starts unchecked.
- **Selected lists + create new ones** also lets the
  assistant create private lists and work with the lists it creates.
  Lists created elsewhere or joined later stay private.
- **All current and future lists** requires an explicit choice. It includes
  lists shared with the shopper later and permits creation.

The base catalog has 11 tools. `mcp_lists` enables three more:
`rename_list`, `add_store` and `rename_store`. Only an OAuth connection
with creation permission sees the fifteenth, `create_list`. Existing
connections receive no new permission automatically. Disconnect and
reconnect to choose again. A new approval interrupted before the
selection is saved grants no lists. Earlier clients and Alexa keep
their restricted choice. Keep the privacy release hold on
`mcp_lists_stores` until the permission text has been cleared for
release. Do not turn `mcp_lists`, `mcp_lists_stores` or
`independent_lists` on in production from this change.

#### Size and latency checks

The local SDK integration test in
`supabase/functions/mcp/households_integration_test.ts` uses 100 Hungarian
and German products, then edits all 100 and adds a second batch. The
test logs each duration. Use a disposable local stack and run the test
serially because it changes the two rollout switches for its duration.
The target is under two seconds at p95 per operation. In 20 local runs
on 20 December 2026, p95 was 452 ms for creating a list with 100 items,
553 ms for adding 100 more and 50 ms for editing 100 quantities.
These timings cover the in-process MCP handler and the local database.
They exclude sign-in, plan checks, the hosted gateway and network latency.

The catalog target is 2,500 tokens including schemas and safety hints.
The clean add result should stay below 30 tokens and the simple 100-item
read below 1,000. Measure the minified `tools/list` result's `tools` array
and each tool's text payload separately, without JSON-RPC or transport
headers. On 20 December 2026 the full catalog measured 2,416 tokens
with `o200k_base` and 2,326 with `cl100k_base`. The 100-item read measured
383 and 412 respectively. A clean add used five tokens with either
encoding. The tests also check compact payload lengths without requiring
a tokenizer in the deployed function.

### Compatibility mode

Accounts without independent lists retain the original catalog below.
Their `add_items` also accepts strings, a shared store and batches of up
to 100. Original object-only calls of up to 50 keep their full response.
Explicit legacy category corrections also keep the original response.

A user can be in several households (job 169b). Without the optional
`household` argument every list tool acts in the default household: for an
OAuth connection the one the user picked in the app as "Standard für Siri,
Alexa & KI" (`household_members.is_default`, read per request), for a personal
access token the household it was made in. `household` takes a household's
id or its name in any case, as `list_households` shows them; one the user is not in
is a tool error that lists theirs, and a personal access token cannot leave
its own household. Items, categories and stores can be named loosely: case, umlauts and emoji are ignored ("kuehlregal"
finds "Kühlregal", "drogerie" finds "👶 Drogerie"), and a unique part of a
name is enough. An id works too.

A household has one or more lists (job 169b W3, e.g. "Wocheneinkauf" and
"Baumarkt"). Without the optional `list` argument the item tools act in the
caller's default list in the household (chosen in the app, else the first list;
job 207), where Siri and Alexa add too; `list` takes a list's id
or its exact name (any case) as `list_lists` shows them, in the chosen
household; another household's list is a tool error naming this one's lists.
`tick_items`, `move_item`, `place_item`, `set_store_order`, `update_item`, `remove_items`,
`untick_items`, `get_item` and `merge_items` without `list` find an item given by its id on
any list of the household (ids from `list_items` with `list`); names still
mean the default list. Items carry `listId`. Claims ("Ich bringe") are not exposed: they are a
person's promise, not an agent's.

| Tool | Input | What it does |
| --- | --- | --- |
| `list_households` | none | The user's households as `[{id, name, members, default}]` in joining order; `default` marks where calls without `household` go. A personal access token sees only its own household. Not behind the Premium lock: it lists only the user's own households, so a locked default can find an unlocked one. |
| `list_lists` | `household?` | The household's lists as `[{id, name, default}]` in their order; `default` marks the caller's default list (chosen in the app, else the first), where calls without `list` go. |
| `list_items` | `store?`, `category?`, `household?`, `list?` | Open items of one list (`list` in the answer names it). `order` in the answer says how they are sorted. A household with the learned order (`households.order_mode` `learned`, job 352) gets `"walk"`: store by store in the stores' order, then the items without a store, each in its walk order (`sort_key`, the store's learned and hand-set places). Every other household gets `"aisle"`, as before: aisle order of the categories, inside a category the household's walk order (`sort_key`), then by age. With `store`: that store's items plus untagged ones, in that store's order. Next to `items`, `counts: {open, checkedLast24h}` counts that whole list whatever the filter: open items, and items ticked in the last 24 hours (one query on `items_household_status_idx`). |
| `add_items` | `items: [{name, quantity?, brand?, properties?, category?, store?}]` (1–100), `household?`, `list?` | Adds items to the list through `public.add_list_item`, the add path Siri shares. The name is split by the parser (`public.parse_item`): "Windeln Pampers Größe 3" becomes name "Windeln", brand "Pampers", properties "Größe 3"; "2 Gurken" becomes name "Gurken", quantity "2". A non-blank `quantity` (max 40), `brand` (max 60) or `properties` (max 120, comma-separated) replaces the parsed value. The category comes from the household's learned corrections, then the German dictionary. The store comes from where the item was last bought, else a store brand's store (Balea: dm), else dm for drugstore items. Items already on the list come back under `alreadyOnList` instead of being duplicated: name, brand and properties are compared, so "Gurke" is "2 Gurken" but "Windeln Größe 5" is not "Windeln Größe 4". An explicit `category` is learned like a correction. A new item whose spelling variant or synonym is already open ("Karotten" with "Möhren", `public.similar_items`, job 32b) is still added and reported under `similarOnList: [{added, onList: [item], total}]`: `onList` holds at most three of the similar open items, oldest first, `total` says how many there are. Nothing is merged by itself: on the user's word, `merge_items` with `keep` the `onList` item and `merge` the new one does what the app's „Zusammenführen“ does. A call whose adds take longer than 5 seconds ends with a tool error and adds nothing. Calls of one user wait for each other; one that waited 5 seconds ends with the same tool error. |
| `tick_items` | `items: [name or id]` (1–50), `household?`, `list?` | Ticks items off; they move to "Zuletzt verwendet". Unresolvable or already ticked names come back under `notFound` with the reason, so a repeated call changes nothing. |
| `move_item` | `item`, `category?`, `store?` (`null` removes the store), `household?`, `list?` | Changes category and/or store through `public.move_item`. With the learned order the item takes its place in the new store (the place that store learned for it, else where its category starts); otherwise it goes to the end of its new group in the walk order. The household remembers both: the next `add_items` (or app add) of that item uses them. `store: null` removes the item's store and deletes every store the household remembered for it, with how often (`item_store_memory`, by the `items_learn` trigger): the next add of that item gets no remembered store. The item itself keeps its name, brand, properties and quantity. Moving it back to a store restores that store's remembered place, not the other stores or the counts. |
| `place_item` | `item`, `before?` or `after?` (exactly one, a name or id), `household?`, `list?` | Puts an open item right before or after another ("die Eier hinter das Mehl") through `public.place_item`. With the learned order it is a place in the store set by hand, kept until three trips in a row disagree; the other item must be in the same store, else a tool error naming `move_item`. With the categories order the item takes the other's store and category, like a drag in the app. Placing next to the same item again changes nothing. Names resolve like `move_item`'s. |
| `set_store_order` | `store`, `items: [name or id]` (1–200), `household?`, `list?` | Learned order only: the named items, open items of that store, come first in that order (places set by hand, `public.set_store_order`); the store's other open items keep their order after them. Returns `{store, items}` with the store's open items in their new order. A household with the categories order gets a tool error pointing to `place_item`. Repeating the call changes nothing. |
| `update_item` | `item`, `name?`, `quantity?`, `brand?`, `properties?` (each `null` or blank clears it), `category?`, `store?` (`null` removes the store and deletes its remembered stores, as in `move_item`), `toList?`, `household?`, `list?` | Edits an open item like the app's edit sheet, in one transaction: the given text fields first (the name is taken as it is, not split), then `toList` (moves it to that list, keeping its category and store), then category and store as in `move_item` (with the learned order a new store gives the item its place in that store). `list` says where to find the item, `toList` where it goes. With nothing to change the tool error is „Gib an, was sich ändern soll.“ A rename that would make the item the twin of another open item on its list (same name, brand and properties) is the tool error `„<name>“ steht schon offen auf der Liste.` and changes nothing. Returns the item. |
| `remove_items` | `items: [name or id]` (1–50), `household?`, `list?` | Removes open items from the list, found like `tick_items` finds them (names on the list, ids on any list of the household). Returns `{removed, notFound}`: `removed` holds the items as they were. A plain delete, like the app's: what the household taught Snacklist about an item (its category and store memory) stays for the next add, except what the add itself taught when the item is removed within 10 minutes of being added (`items_unlearn_delete`). A repeated call finds nothing and changes nothing. |
| `untick_items` | `items: [name or id]` (1–50), `household?`, `list?` | Puts ticked items back on the list. An id finds a ticked item on any list of the household (or on `list`); an open one comes back under `notFound` with `Eintrag „<id>“ ist nicht abgehakt.` A name looks among the list's ticked items, the most recently ticked row of each name, of the 50 most recently ticked names; open items are not candidates, and a name whose item is open on the list already comes back under `notFound` with `„<Name>“ steht schon offen auf der Liste.` (every purchase leaves a ticked row, so a repeat would otherwise bring back an older one). Returns `{unticked, notFound}`, so a repeated call changes nothing. |
| `get_item` | `item`, `household?`, `list?` | One item with `status` (`open` or `ticked`) and `addedAt`. An id finds it in any status on any list of the household (or on `list`); a name looks among the list's open items. |
| `merge_items` | `keep`, `merge`, `household?`, `list?` | Folds `merge` into `keep`, like the app's „Zusammenführen“, through `public.merge_items`. Both must be open items, found like `tick_items` finds them; usually `keep` is the `onList` item of a `similarOnList` and `merge` the new one. `keep` keeps its name; the quantities add up („2“ and „3“ make „5“, `public.merge_quantities`); brand and properties are `keep`'s, else `merge`'s; the `merge` row is deleted. Two items on different lists are refused as in the app, which merges only on the list it shows: „<keep>“ und „<merge>“ stehen auf verschiedenen Listen. Zusammengeführt wird nur auf einer Liste.“ One item for both is a tool error, and so is a merged quantity over 40 characters: „Die zusammengeführte Menge wäre zu lang (höchstens 40 Zeichen).“ Returns `{kept, merged}`, `merged` as it was before. |
| `list_categories` | `store?`, `household?` | Categories in aisle order. With `store`, every category in that store's walk order (the order `list_items` with `store` shows), each with `hidden` (the store does not carry it). |
| `list_stores` | `household?` | Stores. |
| `list_recent` | `limit?` (1–50, default 20), `household?`, `list?` | The app's „Zuletzt verwendet“ for one list (`list` in the answer names it): ticked items, newest first, one per thing (`canonical_key`, else the folded name; its newest purchase), none for a thing that is open on the list again. Each item carries `tickedAt`; its id works with `untick_items`. The same query as the API's `GET /v1/items/recent` (`recentItems` in `_shared/list.ts`), a port of the app's `recentlyUsed`. |
| `suggest_items` | `prefix?` (up to 60), `limit?` (1–50, default 10), `due?` (only the due ones, picked from all usuals, not from the first `limit` by rank: the app's "due again" set), `household?` | The household's usuals through `public.suggest_items`, the ranking the app's add sheet shows: `[{name, quantity, uses, lastUsed, due}]`, bought often and lately first, things open on a list left out; with `prefix`, names starting with it, then names with a word starting with it (the add sheet also matches inner text and typos on the device; this tool does not). `lastUsed` is the start of that day in Berlin, never the time of a tick (job 352). `due`: its usual interval since the last purchase is up. |
| `create_list` (switch) | `name` (1–60), `household?` | A new list after the others through `public.create_list`, the app's path. At most 50 lists per household: the 51st is the tool error „Der Haushalt hat schon 50 Listen, mehr gehen nicht.“ Returns `{id, name}`. |
| `rename_list` (switch) | `list` (id or exact name), `name` (1–60), `household?` | Renames a list through `public.rename_list`. Another household's list is not found. Returns `{id, name}`. |
| `add_store` (switch) | `name` (1–40), `household?` | A store by its plain name through `public.add_store` (dm, Lidl, Edeka and a Baumarkt get their layout); no chain, country or app field: an extra argument is dropped. A name the household has (any case, umlauts folded) returns that store with `created: false`. At most 50 stores this way („Der Haushalt hat schon 50 Läden, mehr gehen nicht.“). Returns `{id, name, created}`. |
| `rename_store` (switch) | `store`, `name` (1–40), `household?` | Renames a store through `public.rename_store`; a name another store has is the tool error „Ein anderer Laden heißt schon „<Name>“.“ and changes nothing. Returns `{id, name}`. |
| `set_store_layout` (switch) | `store`, `categories?`, `hidden?`, `household?` | A store's walk order through `public.set_store_layout`, like the store screen in the app: `categories` first in that order, the others after in their current order; `hidden`, when given, every category the store does not carry (else they stay). A category named twice is a tool error. With the learned order the walk order is only the default order for new items; the items' order in the store is what the household learned and what `place_item` and `set_store_order` set. Returns `{store, categories: [{id, name, hidden}]}`, the whole order. |

The five tools marked (switch) are served only while `app_switches.mcp_lists_stores` is on (job
345; migration `20261121222637_mcp_lists_stores_switch.sql`, seeded off). That switch belongs to
the compatibility catalog. Converted accounts use the list-only catalog only while
`app_switches.mcp_lists` is on (seeded off, separate from `mcp_lists_stores`). Privacy section 7
says a connected assistant reads and changes the entries of the list; lists and stores need its
new text first (NEEDS_LEAD "Job 345: Legal text for A8 MCP"). The function reads the switches once
per request (`readSwitches` in `mcp/handler.ts`; unreadable counts as off). Off, the tools are not
registered: `tools/list` leaves them out and a call is an unknown tool. Do not turn either switch
on in production until Legal's yes and a separate rollout. The API's list and store routes need no switch: section 7's API paragraph names lists and
stores.

Each tool tells the client what kind it is (MCP tool annotations). Since job 415 every tool
declares all four hints, explicit, in one table (`toolAnnotations` in `tools.ts`) that
`tools_test.ts` pins tool by tool, because the directories' reviews reject a tool that leaves one
to the spec's defaults. Since job 421 each entry also carries a short English `title`, published in
both `Tool.title` and `annotations.title` (the Claude portal flagged "Missing title annotation" when only the first
existed); keep both. `openWorldHint` is false everywhere: a tool reaches only the caller's
household. The `list_*` tools, `suggest_items` and `get_item` only read (`readOnlyHint: true`,
`destructiveHint: false`, `idempotentHint: true`). `add_items` and `create_list` add on every call
(`destructiveHint: false`, `idempotentHint: false`). `tick_items`, `untick_items` and `add_store` change the list and keep every
value the user typed, so repeating them changes nothing more (`destructiveHint: false`,
`idempotentHint: true`). `destructiveHint: true` is for a call that deletes or overwrites text the
user typed or replaces a store's whole order, or overwrites an item's store, category or hand-placed position (`move_item` resets the position, `place_item` overwrites the remembered place or the store and category): `remove_items`, `update_item`, `move_item`, `place_item`, the two renames,
`set_store_order` and `set_store_layout` (repeatable, `idempotentHint: true`), and `merge_items`
(not repeatable). A client may ask the user before a destructive call.

The server names itself `snacklist` with `serverInfo.version` `1.8.0` for compact batches in compatibility mode and `2.0.0` for independent lists (job 432: 1.6.0 made the descriptions English, 1.7.0 made move_item and place_item destructive; job 421 added the titles; job 415 made every annotation explicit; job 344 added five tools,
job 345 seven, job 352 two).
Clients cache `tools/list` for an hour; the version moves whenever the tools change, so a new
version says the list is worth fetching again.

Results are JSON text. Every item in a result carries `id`, `name`,
`brand`, `properties`, `quantity`, `category`, `store`, `position` and `listId`; `brand` and
`properties` are `null` when the item has none. `position` is the item's 1-based place among the
open items of its list in its store (or among those without a store) in the household's order,
`null` for a ticked item. Ticks through `tick_items` are marked as an agent's
(`item_events.source` `agent`): they never make a shopping trip and never teach the learned order. Errors that the assistant can fix (unknown or
ambiguous names) come back as tool errors (`isError: true`) with a German
message that lists the valid options. A call that arrives while its household is being changed
(a member leaves, a role changes, an account is deleted) and would write the Premium check's record
ends with a tool error that says nothing was changed and to try again (`busyNow` in `tools.ts`).
Any other failure is reported to error tracking and answered with a tool error that says nothing
was changed (`failedNow`); the failure's own text (a database message, say) never reaches the
client. Text arguments with U+0000, which Postgres cannot store, fail the input check like the
API's.

**Integration lock (job 50, on in production since 2026-11-24).** With the server switch `integration_lock` on, a user
without Snacklist Premium (neither their own plan nor a grant of the household the call acts in;
another member's plan does not count) can still discover the server, run OAuth, `initialize` and `tools/list`,
but every `tools/call` answers HTTP 200 with a tool result `{isError: true}` and, since job 415,
a neutral text that names no plan, price or action: "Dafür brauchst du einen anderen
Snacklist-Tarif. Infos: https://snacklist.app/de/anleitungen/ki-assistenten-tarif Es wurde nichts
gelesen oder geändert." (English for a client whose `Accept-Language` prefers it, with
`https://snacklist.app/en/guides/ai-assistants-plan`; `tools.ts` `premiumRequired` and
`planInfoUrl`), and `structuredContent: {error: "plan_required", details: {integration: "mcp",
info: <that URL>}}` for a client that acts on it. OpenAI's rule (section 5.1): a connector may say
a feature needs another plan and link to an information page, never show plans or prices, start a
purchase or promote an upgrade. The page is plain information with no checkout, and `tools_test.ts`
pins the text free of price and call-to-action words. Never 401 or 403: the client keeps its token or
PAT, and once the user has Premium the same connection works without signing in again. The
check (`requirePremium`, `_shared/premium.ts`, once per request and household, for the household
the call acts in) reads nothing else; a failing check is an error like any database failure. No change to
`mcp-proxy/vercel.json`. docs/PURCHASES.md, "Integration lock".

Changes made through MCP reach the app through Realtime like any other change:
an item added by an assistant appears on both phones within seconds (the
e2e test allows 3 s).

## Connecting a client

Use `https://mcp.snacklist.app` as the endpoint URL below; the supabase.co
URL works the same way. Two ways to authenticate:

- **OAuth (recommended).** The client discovers everything from the endpoint
  URL, registers itself (dynamic client registration) and opens the app's
  consent page. You sign in, see the client's name and what it may do, and
  tap **Erlauben**. Disconnect it later under **Zugänge → Verbundene Apps**.
- **Personal access token.** For clients without OAuth support, scripts and
  the Siri shortcut. Create one under **Zugänge → Token erstellen**. It is
  shown once; copy it then. Send it as `Authorization: Bearer fgp_…`. Revoke
  it under **Zugänge**; requests with it get `401` immediately. With one key
  for MCP and the API switched on, it is **Zugänge → Zugriffsschlüssel →
  Schlüssel erstellen**, with "Lesen und schreiben" for an assistant that
  should change the list ([Scopes](#scopes-one-key-for-mcp-and-the-api)).

### Independent list approval

The expanded Flutter client is a compatibility change. This design branch does not install the new MCP server, migrate a shopper, enable list or store management, or change the publishing and privacy holds. A first-trip Premium purchase may offer [instructions](../design/studio/entry/assistant/README.md) but does not itself approve an assistant.

For a new OAuth request the authorizing browser loads the shopper’s current choices from `my_list_grants()`. Use the expanded picker only with nonempty, valid independent lists, `mcp_lists` available and a positive `agent_creation_available(p_client)` for this client. That server check also requires the independent-list rollout and excludes Alexa. Do not decide from the appearance of the browser. Missing capability keeps the existing one-list path through `grant_agent_list`. Legacy accounts retain their existing flow. If a list is required and none is valid, there is no Allow button.

With support, approve the authorization, then persist `grant_agent_lists(p_client, p_lists, p_access)` before returning the authorization code. The request names one to twenty distinct list IDs. The server validates current membership. Failure to confirm a grant withholds the callback. Auth may already have recorded an approval. Review that connection under **Integrations & Access** and remove it before retrying.

| `p_access` | Ask the shopper for | Later changes |
| --- | --- | --- |
| `selected` | One or more named lists | Checking all visible boxes still grants only those lists. |
| `create` | Selected lists and permission to create private lists | Only private lists created through this connection are added automatically. |
| `all` | Explicit access to all current and future lists, with creation | Follows lists the user creates or joins, including shared lists. Pass the IDs reviewed at approval. |

Show existing names from `my_agent_lists()` and the effective mode from `my_agent_permissions()`. If the second RPC is absent on an older server, the visible lists are a fixed selection. If a permissions read fails, keep disconnect available and identify the uncertainty. Earlier grants and personal keys are never upgraded by the picker. Changing access requires disconnecting and approving again.

**Local contract check.** Use disposable accounts on an isolated compatible server. Approve a client per mode. Verify `list_lists`, create a private list and initial groceries with one `create_list` request, repeat its `requestId`, rename the list and check the original default. Only a client with creation may see that tool. Check `add_items` on the second selected list. Join a shared list and create another private one outside the client. Only the broad approval sees both. A non-admin still cannot rename another person’s shared list. Revoke that connection and verify the other two clients and the saved groceries. Also turn management off between review and approval on a test account. No callback or additional list grant should result.

**Checking the combined changes.** Keep the separate review step in the consent test. For a German single default, verify that **Private Listen erstellen** is unchecked, tap **Zugriff prüfen**, read the selected name, then tap **Erlauben**. No callback should precede that final tap. Check creation separately and confirm the review names that permission. The previous one-screen test remains appropriate for the old server.

In the same isolated build, leave the legacy category and learned-order experiments off. Send 100 different entries in one new private list with a store. Replay the request and verify its original list ID. Submit a second 100 with `add_items` and replay that batch. The second replay should add zero. Open the list in Flutter and compare the first two entries and the count with `list_items`. An independent list uses its walking positions without reading the old category catalogue or changing order mode. Verify the default list is unchanged. Check the [store prompt](../design/studio/entry/STORES.md#when-a-shop-comes-from-somewhere-else) separately from granting access.

### Scopes: one key for MCP and the API

Job 397 (AU1). While the server switch `app_switches.unified_keys` is on (seeded off;
docs/API.md, "One key for MCP and the API"), every personal key works on the MCP server and on
the [API](API.md), with the API's scopes: `read`, or `read` and `write`. MCP access tokens made
before are `read` and `write`, so they keep doing what they did. A `read` key may call the tools
marked `readOnlyHint` (`list_households`, `list_lists`, `list_items`, `get_item`,
`list_categories`, `list_stores`, `list_recent`, `suggest_items`); every other tool answers HTTP
200 with a tool result `{isError: true}`, "Dieser Zugriffsschlüssel darf nur lesen. Erstelle in
der Snacklist-App unter Mehr › Zugänge einen Schlüssel zum Lesen und Schreiben. Es wurde nichts
geändert." (English for an English `Accept-Language`, `tools.ts` `writeScopeRequired`),
and `structuredContent: {error: "insufficient_scope", details: {required: "write"}}`, before the
Premium check and without touching data. The table is `toolScopes` in `tools.ts`; a test keeps it
equal to the tools' `readOnlyHint`. `tools/list` still lists every tool. Rate limits stay per
surface: on MCP a key counts in its user's bucket (below), on the API in the key's own. OAuth
connections and the app's Siri credential have no scopes and are not limited by them.

### Claude (claude.ai, Desktop, mobile)

Add a custom connector with the endpoint URL and no client ID or secret.
Claude registers itself and opens the consent page. Not tested from this box
(it needs a Claude account and the hosted endpoint); the e2e test runs the
same flow with the official MCP SDK client.

The tester guide is on the site: `/de/anleitungen/claude` and
`/en/guides/claude` (`site/content/guides/*/claude.md`).

**The ~10 s wait after Erlauben (job 62, 2026-11-01).** Testers saw a blank
page for about 10 s after allowing Claude. Trace (`e2e`, local stack,
Chromium; production timings with curl from the Hetzner runner):

| Step | Time |
| --- | --- |
| Tap **Erlauben** → `POST …/oauth/authorizations/<id>/consent` answered | 20–50 ms |
| Answer → browser requests the client's `redirect_uri` | 1–7 ms |
| Production token endpoint (`/auth/v1/oauth/token`) | ~0.2 s |
| Production `POST https://mcp.hummlist.com` (401), cold / warm | 2.0 s / 0.35 s |
| `https://claude.ai/api/mcp/auth_callback` with an invalid code | 0.18 s, then 307 to `claude.ai/settings/connectors?step=…` |

Our side redirects within about 50 ms, so the wait is not ours. Claude's
callback exchanges the code and connects to the server before it answers,
then sends the window to its own connectors page; that is where the time
goes. While the callback is pending the browser keeps our page up (checked
in Chromium with a callback held for 6 s), so the consent page now says so:
after the server records the decision it shows „Verbunden“ and „Fertig, du
kannst zu Claude zurückkehren.“ (denied: „Nicht verbunden“, „Abgelehnt, du
kannst zu Claude zurückkehren.“) instead of the old „Weiterleitung …“ line
under disabled buttons. Once Claude's page loads, what it shows is Claude's.
Our only share of Claude's wait is the token call and a cold function start
(up to ~2 s).

### Claude Code

```bash
claude mcp add --transport http einkauf https://mcp.snacklist.app
# then run /mcp in Claude Code and choose "Authenticate"
```

With a personal access token instead:

```bash
claude mcp add --transport http einkauf https://mcp.snacklist.app \
  --header "Authorization: Bearer fgp_…"
```

### ChatGPT

Not an officially listed client. ChatGPT connects a custom MCP server only as
a connector you add yourself, and OpenAI offers full MCP (including write
tools such as `add_items` and `tick_items`) to Business and Enterprise/Edu
workspaces only; on those plans admins and owners (Enterprise/Edu: also
members granted the permission) add it under **Plugins → + → Add custom MCP
server**. Pro users can connect custom MCP servers with read/fetch
permissions only
([OpenAI Help: Connecting custom MCP servers in ChatGPT](https://help.openai.com/en/articles/12584461),
read 2026-10-31). Use the endpoint URL and OAuth authentication. If ChatGPT
asks for a client ID, leave it empty so it registers itself; the server
supports dynamic client registration. This path is not tested from this box
(it needs a ChatGPT Business or Enterprise account).

### Codex (power users)

Not an officially supported client: a path for people who already use the
Codex CLI, IDE extension or the ChatGPT desktop app, which share
`~/.codex/config.toml`. Codex speaks streamable HTTP and supports bearer
tokens and OAuth with dynamic client registration
([Codex MCP docs](https://developers.openai.com/codex/mcp),
[configuration reference](https://developers.openai.com/codex/config-reference),
read 2026-10-31).

With a personal access token (create it in the app under **Mehr → Zugänge →
Zugriffstoken → Token erstellen**, route `/more/access`):

```toml
# ~/.codex/config.toml
[mcp_servers.snacklist]
url = "https://mcp.snacklist.app"
bearer_token_env_var = "SNACKLIST_TOKEN"   # export SNACKLIST_TOKEN=fgp_…
```

The token stays in the environment, not in the file. Revoke it under
**Zugänge** when you stop using it.

With OAuth instead, leave out `bearer_token_env_var` and sign in once:

```toml
[mcp_servers.snacklist]
url = "https://mcp.snacklist.app"
```

```bash
codex mcp login snacklist   # registers itself, opens the consent page; tap Erlauben
codex mcp list             # Auth: "OAuth" (or "Bearer token" with the token)
```

The connected app then appears under **Zugänge → Verbundene Apps**, where
**Trennen** ends its access.

Tested on 2026-10-31 with Codex CLI 0.166.0 against `https://mcp.hummlist.com`
and a test account: both ways list the six tools and run `list_stores`
through Codex's own MCP client (`codex app-server`, `mcpServerStatus/list`
and `mcpServer/tool/call`). The OAuth login requested `openid email
offline_access` and stored a refresh token; a refresh after the one-hour
access token expiry was not observed. A full run with a model (which needs
an OpenAI sign-in) is untested.

### MCP Inspector and scripts

```bash
# Interactive UI, OAuth or a bearer header
npx @modelcontextprotocol/inspector

# CLI with a personal access token
npx @modelcontextprotocol/inspector --cli <endpoint> --transport http \
  --header "Authorization: Bearer fgp_…" --method tools/list
npx @modelcontextprotocol/inspector --cli <endpoint> --transport http \
  --header "Authorization: Bearer fgp_…" \
  --method tools/call --tool-name add_items --tool-arg 'items=[{"name":"Milch"}]'
```

Any other client works if it supports streamable HTTP and either the MCP
authorization flow or a custom `Authorization` header.

## How authentication works

The diagram shows a 2025-era client. A 2026-07-28 client gets the same flow
through the front at `<endpoint>/oauth` ([below](#protocol-2026-07-28-client-id-metadata-documents)).

```
client                         mcp function                Supabase Auth            app (/oauth/consent)
  | POST /mcp (no token)           |                            |                           |
  |------------------------------->| 401 WWW-Authenticate:      |                           |
  |<-------------------------------| Bearer resource_metadata=… |                           |
  | GET …/.well-known/oauth-protected-resource                  |                           |
  |------------------------------->| {resource, authorization_servers: [<project>/auth/v1]} |
  | GET /.well-known/oauth-authorization-server/auth/v1 -------->|                           |
  | POST /auth/v1/oauth/clients/register (DCR) ----------------->|                           |
  | browser: /auth/v1/oauth/authorize?…&code_challenge=…&resource=<endpoint>                 |
  |------------------------------------------------------------>| 302 <site>/oauth/consent?authorization_id=…
  |                                                             |-------------------------->|
  |                                                             |   approve (signed-in user) |
  | browser: redirect_uri?code=…&state=… <---------------------------------------------------|
  | POST /auth/v1/oauth/token (code + code_verifier) ----------->| ES256 access token        |
  | POST /mcp  Authorization: Bearer <token>                     |                           |
  |------------------------------->| verify via JWKS, then run the tool as the user         |
```

The tools' list operations live in `supabase/functions/_shared/list.ts`, which the
Snacklist API (`docs/API.md`) runs too, so both answer alike.

The function (`supabase/functions/mcp/handler.ts`):

1. Serves Protected Resource Metadata (RFC 9728) at
   `<endpoint>/.well-known/oauth-protected-resource` (and
   `<endpoint>/oauth-protected-resource`, the path Supabase's own helper uses).
   An edge function cannot serve the root `/.well-known/…` path of
   supabase.co, so clients find the document through the
   `WWW-Authenticate` header, which the MCP specification lists first. On
   mcp.snacklist.app and mcp.hummlist.com the proxy serves it at the root path as well.
   It also serves Supabase Auth's Authorization Server Metadata, unchanged,
   at `<endpoint>/.well-known/openid-configuration` and
   `<endpoint>/.well-known/oauth-authorization-server`, without a token.
   Some clients refresh without the `WWW-Authenticate` hint: they probe the
   RFC 9728 root path (`supabase.co/.well-known/oauth-protected-resource/functions/v1/mcp`),
   which Supabase's gateway answers with 401 (no apikey), then treat the MCP
   URL as the authorization server and probe those paths. Until 2026-10-31
   that last probe got 401 too, so such a connector on the supabase.co URL
   lost access about an hour after connecting (access tokens live one hour)
   and could not start a new sign-in either. The public hosts
   never had this problem (their root `/.well-known/oauth-protected-resource`
   works), so `https://mcp.snacklist.app` stays the URL to connect with.
2. Answers requests without a valid credential with `401` and
   `WWW-Authenticate: Bearer resource_metadata="…", scope="openid email"`,
   plus `error="invalid_token"` when a token was sent but rejected. A valid
   user without a household gets `403`.
3. Rejects browser requests whose `Origin` is not the project's host, the
   public hosts (`mcp.snacklist.app`, `mcp.hummlist.com`), localhost, or listed in the `MCP_ALLOWED_ORIGIN_HOSTS` secret
   (comma-separated hostnames).
4. Authenticates (`supabase/functions/_shared/auth.ts`, shared with the Siri
   endpoint):
   - **OAuth access token.** A JWT verified against the project's JWKS
     (ES256 or RS256), with `iss` equal to the project's Auth URL,
     `aud = "authenticated"`, an unexpired `exp`, `role = "authenticated"`
     and a `client_id` claim. That claim marks a token issued to an OAuth
     client.
   - **Session check (both JWT kinds).** The token's `session_id` must
     still exist in `auth.sessions` for that user and OAuth client (one
     primary-key lookup per request). Supabase cannot revoke an issued JWT,
     but disconnecting an app deletes its sessions, so this check ends access
     on the next request. See [Disconnecting and revoking](#disconnecting-and-revoking).
   - **App session token** (no `client_id`). Accepted by `authenticate()`
     for the app's own calls (the voice endpoint), but refused by the MCP
     endpoint, so a token issued to the app cannot be replayed at it.
   - **Personal access token** (`fgp_` + 43 base64url characters). Its
     SHA-256 hash is looked up with `public.authenticate_key` (job 397;
     before it `authenticate_access_token`, which older function versions
     still call), which returns the key's scopes, and API keys too while
     `unified_keys` is on. The lookup fails when the
     token is revoked or its creator has left the household, and it records
     `last_used_at`.
5. Runs every tool in one database transaction as the user
   (`supabase/functions/_shared/db.ts`, `asUser`): role `authenticated` and
   `request.jwt.claims.sub` = the user. Row level security, the items
   triggers and `classify_item` therefore behave exactly as they do for the
   app. Another household's rows are invisible. The function never writes
   with the service role.

### Protocol 2026-07-28: Client ID Metadata Documents

The 2026-07-28 revision deprecates dynamic client registration in favour of
[Client ID Metadata Documents](https://modelcontextprotocol.io/specification/2026-07-28/basic/authorization/client-registration#client-id-metadata-documents)
(CIMD): the client's `client_id` is an HTTPS URL of a JSON document with its
name and redirect URIs (Claude's is
`https://claude.ai/oauth/mcp-oauth-client-metadata`). Supabase Auth 2.197
does not resolve such a `client_id` and does not advertise
`client_id_metadata_document_supported` (supabase/auth issue 2850). The
function puts a front in front of it (`mcp/oauth.ts`, `mcp/cimd.ts`,
`mcp/cimd_clients.ts`):

| Path below the endpoint | What it does |
| --- | --- |
| `/.well-known/oauth-protected-resource/cimd` | Protected Resource Metadata naming `<endpoint>/oauth` as authorization server; a 2026-era 401 points here |
| `/.well-known/oauth-protected-resource` | The same for a request with `MCP-Protocol-Version: 2026-07-28` or later (a client rediscovering without the hint), else Supabase Auth as before (`Vary: mcp-protocol-version`) |
| `/oauth/.well-known/oauth-authorization-server`, `/oauth/.well-known/openid-configuration`, `/.well-known/oauth-authorization-server/oauth`, `/.well-known/openid-configuration/oauth` | Supabase Auth's metadata with issuer `<endpoint>/oauth`, its own authorize and token endpoints and `client_id_metadata_document_supported: true`; `registration_endpoint` stays Supabase's |
| `/oauth/authorize` | A `client_id` URL: fetch and check the document, map it to its Supabase client, check `redirect_uri` against the document, then 302 to Supabase's authorize. Any other `client_id`: 302 to Supabase's authorize unchanged |
| `/oauth/token` | A `client_id` URL becomes its Supabase client id; everything else is forwarded unchanged to Supabase's token endpoint |

Each document URL maps to one Supabase OAuth client for good
(`public.oauth_cimd_clients`, service connection only), registered through
Supabase Auth's admin API with the function's secret key. Refresh tokens
belong to that client, so a changed document updates it (name, redirect URIs,
`client_uri`) instead of registering another. A document is fetched again
after its `Cache-Control` max-age, at least 5 minutes and at most a day.
Consent, codes and tokens stay Supabase's: the consent page shows the
document's `client_name` and, under it, the origin of the document URL (the
one host the fetch proved; a document's own `client_uri` is ignored, so a
document calling itself "Claude" from another host shows that host). Tokens
are the same ES256 JWTs as before. An id_token (scope `openid`) still names
Supabase Auth as issuer; MCP clients do not check it.

The fetch only goes to hosts whose every address is public (no loopback,
private, link-local, CGNAT, 6to4, Teredo or mapped addresses), follows no
redirect, stops after 5 KB and 5 s (DNS 3 s), and answers every fetch failure
with the same message. The document must name its own URL as `client_id`, a
`client_name` and `redirect_uris` that are https, http on the loopback
interface or a private-use scheme with a dot, carry no secret, and use
`token_endpoint_auth_method` `none`; its authorization requests must use
PKCE with S256. Hourly limits (`public.oauth_cimd_rate`): 30 document
fetches per host and 600 in all for URLs that are not a client yet, 5 new
clients per host and 100 in all (authorize answers 503 beyond them), 120
token requests per client address (429), since Supabase sees every forwarded
token request from the function's address. The address is
`x-vercel-forwarded-for` through mcp.snacklist.app (there `X-Real-IP` is
Vercel's) and `X-Real-IP` on the supabase.co URL.

A URL that is a client already has its own count (`fetch:<url>`), outside the
host's and the overall one, so strangers who use those up cannot keep its
users from signing in. The count bounds fetches that fail in a row: after 30
in an hour without one that worked, authorize answers 503 for that client
until the hour ends, also when its document can be fetched again. A fetch
that works starts the count again, so there is no fixed number of fetches
while a document is stale. Sign-ins that arrive together each fetch it; 30 can
be under way before the first one finishes, and requests that saw the stale
document before that pass in further rounds (on the local stack, 1,500
requests at about 5 per ms made 44 fetches with an immediate answer and 122
with one after 500 ms). No limit covers these fetches in all: each one answers
a request to authorize and goes to a URL that has served a valid document
naming itself. Whoever registers such URLs on names of their own (5 an hour
per host, 100 in all) can point the names elsewhere later and have each
fetched there, one fetch per request they send: 30 times in a row, or, with
one working fetch in between to start the count again, about 29 times every
5 minutes (a document is stale again after 5 minutes at the least), which is
about 350 an hour for each URL.

2025-era clients keep Supabase Auth as their authorization server: the 2026
spec makes a client re-register when the authorization server changes, which
would have meant a new consent for every connected Claude and ChatGPT.
Supabase's authorization response carries no `iss` (checked on the local
stack, Supabase Auth 2.197), so a client that checks `iss` against the
front's issuer finds nothing to reject; the integration test fails if that
changes.

### Disconnecting and revoking

Both take effect on the client's next request; no access token keeps
working until it expires.

- **OAuth app** (Zugänge → Verbundene Apps → Trennen). The app calls
  `auth.oauth.revokeGrant(clientId)`. Supabase marks the consent revoked,
  deletes the client's sessions and invalidates their refresh tokens
  ([revokeGrant reference](https://supabase.com/docs/reference/javascript/oauth-server-revokegrant)).
  The access token itself is a signed JWT that Supabase cannot revoke (its
  discovery document has no revocation or introspection endpoint), so the
  function checks the session per request and answers `401
  error="invalid_token"`. A client then has to ask for consent again.
- **Personal access token** (Zugänge → `<name>` widerrufen). Every request
  looks the token up by hash, so a revoked token gets `401` at once.
- **Signing out** of the app deletes that session, so its token stops
  working at the voice endpoint the same way.

Personal access tokens live in `public.personal_access_tokens` (migration
`*_personal_access_tokens.sql`). Only the hash is stored, plus the last four
characters for the list in the app. `create_personal_access_token(p_name)`
returns the plaintext once, and only to the app's own sign-in: an OAuth client's
token, or a call without a `session_id`, gets `session_required` (job 389). Clients can read their own rows except the hash,
and can only set `revoked_at`, which a trigger keeps from being cleared (and
stamps with the server's `now()`, whatever time the client sends). At
most 20 active tokens exist per user.

### Retention

Every access key, kind `pat` or `siri`, is deleted 30 days after it ended
(privacy policy §7; Legal Review 2026-11-01, N-4 (b);
`supabase/migrations/20261101100000_access_key_retention.sql`). A key works
while all of these hold (`authenticate_key`): `revoked_at` is null,
its creator is a member of the key's household (for `siri`: of any household),
and for `siri` its session
is in `auth.sessions` and `not_after` has not passed. It has ended once one
fails, and `revoked_at` records when:

- **Revoked** (Zugänge, the 5-key Siri cap, a replaced Siri key): set at the
  time.
- **Creator left the household:** the `household_members_end_access_tokens`
  trigger sets it when the membership row goes. Leaving ends a key for good;
  rejoining the same household no longer revives it. When the household or
  the account is deleted, the keys go with it by cascade instead. A Siri key
  is per user and device and acts in the user's default household at request
  time (job 169b): it ends only when its user leaves their last household, and
  otherwise moves on to the default so a deleted household does not take it.
- **Siri session ended** (sign-out deletes it; `not_after` passes): there is
  no event to hook in `auth.sessions` (Supabase's table), so the daily job
  sets it, at most a day late.

`purge_access_tokens()` runs daily (pg_cron `purge-access-tokens`,
03:23 UTC). It first ends every active key that fails the membership or
session rule (the session rule, and a backstop for the trigger), then deletes
keys with `revoked_at` more than 30 days ago. Zugänge lists only working
keys; the data export (`access_tokens`) lists every key still stored, so a
key leaves the export when it is deleted. Check on production:
`select jobname, schedule, active from cron.job where jobname = 'purge-access-tokens';`

## Configuration

**Local stack** (`supabase/config.toml`):

```toml
[auth.oauth_server]
enabled = true
authorization_url_path = "/oauth/consent"
allow_dynamic_registration = true

[functions.mcp]
verify_jwt = false   # the function checks OAuth tokens and PATs itself
```

The CLI signs tokens with a built-in ES256 key, so the JWKS path is the same
as in production. Supabase redirects the browser to
`<site_url>/oauth/consent`. Locally that is the web dev server (`scripts/dev.sh`).

**Hosted project** `jdwqrallbpdbshrdhenk`, set on 2026-10-22 through the
Management API (`PATCH /v1/projects/{ref}/config/auth`):
`oauth_server_enabled = true`, `oauth_server_allow_dynamic_registration = true`,
`oauth_server_authorization_path = "/oauth/consent"`. The project already
signs with an ES256 key (`in_use`; the legacy HS256 key is
`previously_used`). The consent page needs the web app at the project's Site
URL; until the web app is hosted, the Site URL is `http://localhost:3000`
(`NEEDS_PETER.md`).

## Research notes (2026-10-22)

Sources read for this design:

- Supabase OAuth 2.1 server:
  [getting started](https://supabase.com/docs/guides/auth/oauth-server/getting-started),
  [OAuth flows](https://supabase.com/docs/guides/auth/oauth-server/oauth-flows),
  [MCP authentication](https://supabase.com/docs/guides/auth/oauth-server/mcp-authentication),
  [token security](https://supabase.com/docs/guides/auth/oauth-server/token-security).
- Supabase guide for MCP servers on edge functions:
  [BYO MCP](https://supabase.com/docs/guides/ai-tools/byo-mcp).
- Management API: [OpenAPI document](https://api.supabase.com/api/v1-json).
- MCP specification, latest revision 2026-07-28:
  [authorization](https://modelcontextprotocol.io/specification/latest/basic/authorization),
  [authorization server discovery](https://modelcontextprotocol.io/specification/2026-07-28/basic/authorization/authorization-server-discovery),
  [security considerations](https://modelcontextprotocol.io/specification/2026-07-28/basic/authorization/security-considerations),
  [streamable HTTP](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http),
  [versioning](https://modelcontextprotocol.io/specification/2026-07-28/basic/versioning),
  and the previous [2025-11-25 transports](https://modelcontextprotocol.io/specification/2025-11-25/basic/transports).
- Source code: [supabase/auth](https://github.com/supabase/auth),
  [supabase/cli](https://github.com/supabase/cli),
  [supabase-flutter](https://github.com/supabase/supabase-flutter),
  [supabase-js](https://github.com/supabase/supabase-js).

Findings that shaped the implementation. Each was checked against the local
stack or the hosted project, not only the docs:

- **Endpoints.** Under `<project>/auth/v1`: `oauth/authorize`, `oauth/token`,
  `oauth/userinfo`, `oauth/clients/register` (only with dynamic registration
  on), `.well-known/jwks.json`, `.well-known/openid-configuration`,
  `.well-known/oauth-authorization-server`. The hosted project also answers
  the RFC 8414 path-inserted URL
  `/.well-known/oauth-authorization-server/auth/v1`; the local stack does not
  (404), so local clients fall back to `/auth/v1/.well-known/openid-configuration`.
- **Consent.** `oauth/authorize` redirects to
  `<site_url><authorization_path>?authorization_id=…`. The page calls
  `GET /oauth/authorizations/{id}` and `POST …/{id}/consent`
  (`{"action":"approve"|"deny"}`) with the user's session. Both return a
  `redirect_url` that the page must navigate to; `gotrue` 2.27.3 (Dart)
  exposes them as `auth.oauth.getAuthorizationDetails`,
  `approveAuthorization` and `denyAuthorization`, plus `listGrants` and
  `revokeGrant` for the settings screen. A consent call with an `Origin`
  header must come from the Site URL or an allowed redirect URL.
- **Tokens.** ES256 JWTs with `iss = <project>/auth/v1`,
  `aud = "authenticated"`, `role = "authenticated"`, `client_id` and `scope`.
  Supported scopes: `openid email profile phone offline_access`; Supabase
  rejects any other scope, so the server advertises no custom scopes.
- **Audience.** Supabase accepts the RFC 8707 `resource` parameter, checks
  that the token request repeats it, but never puts it into `aud`. A strict
  `aud == <endpoint>` check is therefore impossible without a custom access
  token hook. The MCP spec allows "otherwise verify"; the function requires
  the project's issuer and signature plus a `client_id` claim.
- **MCP 2026-07-28 is a breaking revision.** It drops `initialize` and
  sessions, adds `server/discover`, and requires `MCP-Protocol-Version`,
  `Mcp-Method` and `Mcp-Name` headers. Deployed clients mostly still speak
  2025-11-25. The function uses `createMcpHandler` from
  `@modelcontextprotocol/server` 2.3.1, which serves both eras from one tool
  definition and answers `GET`/`DELETE` with `405` (stateless).
- **Client registration.** The 2026-07-28 spec prefers Client ID Metadata
  Documents and keeps dynamic registration for backwards compatibility.
  Supabase supports pre-registration and dynamic registration only; since
  job 94 the function's front adds CIMD for 2026-07-28 clients
  ([above](#protocol-2026-07-28-client-id-metadata-documents)).

## Tests

- `mcp/tools_test.ts` (Deno): the tool list, each tool's annotations and the Premium refusal's
  `structuredContent`.
- `mcp/lists_stores_integration_test.ts` (db gate): `list_recent` once per thing and not what is
  open again, `suggest_items` against the household's history, the list and store tools with
  their caps and another household's list or store not found, a chain argument dropped, the walk
  order `list_items` then shows, and the switch: off, the five tools are unknown and change
  nothing; production reads `app_switches.mcp_lists_stores` per request.
- `mcp/item_ops_integration_test.ts` (db gate, `FG_DB_TEST=1`): per item operation the happy
  path, another household's id not found, a rename onto an open twin refused, learning kept after
  a remove, the merged quantity („2“ and „3“ make „5“), untick by name picking the latest ticked
  row.
- `supabase/tests/personal_access_tokens.test.sql` (pgTAP): hashing, one-time
  plaintext, owner-only visibility, cross-household isolation, one-way revoke,
  token death on leaving the household.
- `supabase/functions/_shared/auth_test.ts`, `mcp/handler_test.ts`,
  `_shared/list_test.ts` (Deno): signature, expiry, audience, issuer and role
  checks; PAT lookup; 401/403 challenges; Origin rules; name matching.
- `mcp/protocol_test.ts` (Deno): both protocol eras through the handler and
  the MCP server, the requests `scripts/mcp-smoke.sh` sends.
- `mcp/cimd_test.ts`, `mcp/oauth_test.ts` (Deno): client_id URLs, documents
  (Claude's, VS Code's and MCPJam's real ones included), the fetch's host and
  size rules, which metadata each era is pointed at, and the front's
  authorize and token mapping.
- `mcp/cimd_integration_test.ts` (db gate): the official MCP client in
  2026-07-28 signs in with a document URL against the local stack's
  Supabase Auth, uses the tools, refreshes and gets its client updated; a
  2026 client without a document registers dynamically through the front.
- `supabase/tests/mcp_cimd_clients.test.sql` (pgTAP): no client role reads
  or writes the document mapping.
- `e2e/tests/mcp.spec.ts` (Playwright with the MCP SDK client against the
  local stack and the Flutter web build):
  - the full OAuth flow: 401 → metadata → discovery → dynamic registration →
    PKCE through the consent page → token → tools, with the changes
    appearing live in the app;
  - deny returns `access_denied`;
  - a signed-out user signs in on the way and lands back on the consent page;
  - disconnecting the app under Zugänge gives the very next call `401`
    (the access token is still ~1 h from expiry) and the refresh token is
    refused;
  - a category and store corrected with `move_item`, or an explicit
    category on add, are used on the next `add_items`; "Gurke" is
    recognised as "2 Gurken";
  - a PAT created in the app works over both protocol eras, and the first
    call after revocation gets `401`;
  - another household's token can neither see nor change the list;
  - app session tokens and forged tokens get `401`.
