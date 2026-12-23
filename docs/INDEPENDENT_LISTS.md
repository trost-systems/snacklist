# Independently shared lists

Status on 19 December 2026 — staged behind two switches, both off by default.
Installing the migrations converts no accounts. The [previous model](households/W3.md)
still serves older clients and groups awaiting conversion.

## The promise to a shopper

A new list starts private. Open its menu to share it. The owner and admins can
send a one-use link, code or QR valid for seven days. The three forms represent
the same invitation. Someone holding it can preview a title, an inviter's
first name when available, counts and unlock status. It is a bearer invitation,
so a forwarded link can reach the wrong person. Turn on approval when that
matters. Existing group links keep their original expiry and use limit.
There are no new group links on an independent list. When a manager
leaves or loses that role, their outstanding links and direct offers end.

A manager can also invite a named person they already shop with. Only people
with another shared list are candidates. The picker omits ambiguous and
unchosen display names. An addressed offer expires in seven days. It can be
declined or withdrawn. The recipient has to accept and the server rechecks
the relationship and manager role. The manager's direct invitation is the
approval. There is no email, username or global account search.

| Decision | Behaviour |
| --- | --- |
| Join | Explain the scope before sharing. Members can see and edit the items and use the list's previous purchases, usual quantities, frequent items, store order and history. Joining grants no other list. |
| Suggestions | The same list supplies the facts. One day on which the shopper added an item counts 1.5 times toward their ranking. Repeated adds that day give no further boost. Quantities, due dates and order stay shared. There is no cross-list profile or training import. |
| Ownership | Owners can appoint and remove admins. Managers can rename the list and remove ordinary members. Only the owner can remove an admin. Members can leave. The existing handover rule chooses the next owner when the owner leaves. |
| Last person | Confirm deletion including history and any old list-bound unlock. The server checks again under lock. If the last-person status changed, reload before deciding. |
| Personal choices | Opening a list never changes another shopper's view or anyone's capture target. Each person keeps their theme. |
| Capture | An owned first list starts as the default. Joining a first list as a guest requires a choice. Removal of a default pauses implicit input and shopping reminders until the shopper makes another choice. A name or ID must resolve unambiguously within the caller's permission. An unavailable or ambiguous target yields no write. |
| Product photos | The invitation warns that photos on this list will be shared. This change adds no photo storage. Before shipping photos, require current list membership for originals, thumbnails and downloads, expire links quickly and evict local copies on revocation. |

## Storage during the transition

The list UUID is the sharing identity. A member row references a specific
list and its current storage partition. The unique grant is the list and user
pair. A composite foreign key, pinned default and insert guard seal that
partition to its one list. New lists use the same UUID for both. In-place
adoption preserves both original IDs even when they differ.

This lets old item operations, catalog, classification, walk order, trips,
history, push filters, subscription checks and Realtime policies keep their
existing keys. A legacy client can read its one list and existing URLs keep
working. Trying to create a sibling in that scope fails on the server. An old
replace-on-join request or archive restoration cannot remove a list. A mixed account sees the
compatibility picker until all its memberships are eligible. Limits still
apply per partition, currently 20 per account.

New and converted lists use walking order from the first read. Conversion
preserves the store's known positions and seeds any missing ones from
the existing item order. An unfamiliar product follows known positions
until the shopper places it. The list-only app skips category and layout
requests and uses the stored positions directly. It does not need to
switch modes or reload the list to apply that order. Trip detection
retains its own controls. Older clients can still use the original catalog.

A removed shopper loses server access immediately. The user-only
`list_access_changes` channel prompts a fresh membership read, including on
reconnect. The device drops revoked snapshots and pending changes with
them. Offline data already delivered cannot be recalled until the device
learns about removal. Never retry a rejected write against another list.
Drain old queues before a split. A queued add or trip carrying a moved
list ID and the original partition is refused. The shopper can add it
again on the intended list. Older builds without a list field can still
use the sole list in the open partition.

The microphone in the app uses the open list for a plain sentence. A named
destination must agree with any separate list field. An exact match returns
the list ID, storage scope and parsed entries together. The phone verifies
membership again, reads the saved queue for that list and appends the new
changes there, leaving the current view alone. The older parser sees an
empty item array for a directed request so it cannot enqueue on the wrong
list. Lost, conflicting or ambiguous names add nothing.

Personal API and MCP keys retain their original scope and capabilities.
Existing approvals are snapshotted on the first independent membership.
Alexa keeps only its existing default group. Each remaining group ID is
exchanged for specific list grants during adoption. An invitation or
new group never expands those approvals. Leaving removes the grant.

The original OAuth picker names one list. With `independent_lists` and
`mcp_lists` on, and all memberships converted, a new assistant approval
can select several lists. `mcp_lists` is separate from
`mcp_lists_stores`, so enabling the list-only catalog does not expose
list and store tools to legacy connections. The default grants only the
checked lists. The shopper can also permit private lists created through
that connection, or explicitly grant all current and future lists,
including later invitations. Only this last option follows future
memberships. Leaving always ends access to
that list while the shopper is away. Personal keys cannot create lists.
The approval must match the current consent timestamp. If a browser
closes before saving the list choice, the new connection gets no list.
Disconnect and reconnect to choose again. A returning shopper with
only legacy groups left needs a list converted before approving a new
connection. OAuth tokens use the checked endpoints.
The PostgREST hook rejects connected-app tokens on the native data API.
The Realtime policies also refuse direct subscriptions with those tokens,
including older groups during a partial conversion.
Check for an existing hook before deploy. The migration stops on a conflict.
See [MCP](MCP.md), [API](API.md) and [backups](BACKUP.md).

## Rollout and recovery

1. Deploy migrations and functions together through the normal tested
   release path. Keep `app_switches.independent_lists` false and the
   `independent-lists` app flag off. Confirm the previous app can sign in,
   use an old link, add, sync and read. Verify a native session and an
   OAuth connection separately. Take a fresh backup and confirm a restore.
2. Inventory the complete set of memberships for each pilot shopper.
   Use a private operator connection with the UUID array in `SCOPES`.

   ```sh
   psql -X -v scope_ids="$SCOPES" -f scripts/lists/inventory.sql
   ```

   Omit `scope_ids` for totals across the database. Both forms use a single
   read-only snapshot and print counts. An explicit empty, unknown or
   repeated ID fails. An outside legacy membership means that shopper
   will still need the old picker after the batch. A consent can cover
   several lists, so compare list grants separately from consent counts.
   Review missing owners, broken partitions and ambiguous history before
   proceeding. A clean inventory alone cannot prove readiness.

   Recheck list IDs, owners, pending offers, invites, default destinations,
   remaining offline clients, personal keys, OAuth grants, trips, purchases
   and old promotional unlocks. Keep names and IDs out of logs and Git.
   Confirm any history with no list provenance belongs to the retained
   list. Adoption stops when stored events, trip sessions or undo snapshots
   point to a different or missing list, even if only one list remains.
   Check manual trip logs separately. Hold ambiguous groups for a decision.
3. Rehearse the exact selected batch using a privileged psql connection
   through the normal operator environment. The commands below assume
   connection settings are already provided privately. Review the counts
   and save the rehearsal's grant count and manifest in the private change
   record. Use that same pair for the approved run. Never generate a new
   manifest automatically at apply time.

   ```sh
   psql -X -v scope_ids="$SCOPES" -f scripts/lists/adopt.sql
   psql -X -v scope_ids="$SCOPES" -v expected_grants="$GRANTS" \
     -v expected_manifest="$MANIFEST" -v apply=true -f scripts/lists/adopt.sql
   ```

   A rehearsal rolls back. The manifest fingerprints the exact scopes,
   retained lists, members, roles, defaults, pauses, live invitations,
   pending joins, offers, keys, approvals, assistant permissions and
   entitlement bindings. It includes each affected shopper's other
   memberships because adoption freezes existing OAuth access on the
   first independent membership.
   Changes to names or groceries do not invalidate the review. The
   converter still checks the current history and split conditions.

   A mismatch stops the run before conversion. Re-inventory and review
   again. Each transaction also compares the actual member, role, capture
   and agent grants in both directions after conversion. For a retry,
   start with a fresh inventory including every new partition. A sealed
   partition is a no-op. A split child keeps its list ID as its new scope.

4. Adopt one pilot first. The populated list retains its catalog, order,
   existing links, item IDs and any legacy entitlement. Only a genuinely
   unused extra list of a sole owner can move to a fresh partition. Its
   list ID survives. The converter refuses shared or populated splits,
   uncertain activity, pending requests, live invites, fixed keys and old
   entitlements on a split. Resolve those cases explicitly. Never copy a
   group's shopping history onto every child to unblock a migration.
5. Confirm the synced app flag targets only the empty `independent-lists`
   tester group. Turn on the server switch for list creation and discovery,
   then add the reviewed pilot accounts to that group and refresh their
   flags. The `rollout` field controls changelog publication. Only the
   `tester_group` field sets this initial audience in PostHog.
   The server switch alone does not convert
   existing groups. It permits eligible signed-in accounts to invoke the
   new RPCs. The app flag controls presentation. Neither grants access to
   another person's data. Exercise the proof below with test accounts.
6. Roll out in reviewed batches. Once both stores carry the compatible
   app, include installs without analytics consent in the app flag rollout
   as described in [Analytics](ANALYTICS.md). Recheck deployed clients,
   RPC use, rejected writes and reconnects. Consenting telemetry alone
   cannot show that old versions have disappeared.
7. For rollback, disable the app flag and server switch. Refresh sessions.
   The compatibility picker can still use the sealed data. Compatible
   builds keep listening for removals and retain the voice pause and
   list sharing disclosure even with the picker switched off. Keep the
   permission checks and functions in place. Do not reopen old sharing
   boundaries or roll back to an endpoint that ignores grants. Restore
   damaged data only from the verified backup after reconciling new writes.

## Store review fixtures

Only for a confirmed, disposable reviewer. Keep its credentials and
promotional partition. Record every current household and list ID in a
private operator session and check the store's reviewer instructions.
Before applying a reset, recheck the most recent sign-in, item activity
and open reviews. Leave an active review on the compatible build until
it finishes. A disposable account can still be in use.
Run `scripts/lists/prepare-review.sql` before adopting that account.

```sh
psql -X -v review_id="$REVIEWER" -v keep_household="$PROMO" \
  -v scope_ids="$SCOPES" -v list_ids="$LISTS" -f scripts/lists/prepare-review.sql
```

By default it rolls back. Add `-v apply=true` only for the approved reset.
The script checks every ID and sole ownership, refuses pending joins,
purchase bindings or active OAuth connections, retains both types of
promotional grant and the login, revokes old test links and fixed keys,
and leaves one default list with three synthetic groceries. The deleted
fixture data can only be recovered from backup. Re-inventory before
adopting the remaining ID. Check both the old and new builds with the
review login, including add, tick, sync, Premium and reconnecting a key.

## Proof and retirement

- `scripts/verify.sh --only db` runs cross-list pgTAP, outsider checks,
  real voice and MCP integration tests, the operator rehearsals and a
  dump and restore. The rehearsals use randomly generated local users.
- `scripts/verify.sh --only e2e -- independent-lists.spec.ts` runs the two
  app modes from the current checkout. The tests share only a trip, check
  the exact assistant grant, decline a separate invitation and remove a
  guest with an offline change. They check the server and reloaded device.
- Before a pilot or compatibility change, also run the mixed-version proof.

  ```sh
  scripts/verify.sh --only e2e -- --list-upgrade
  ```

  This builds the household app from the recorded public 1.0.3 commit
  and the current checkout against one local test stack. A shallow clone
  fetches that exact commit if necessary. Only the guest tab starts on
  1.0.3. It joins via the old invitation, saves an add offline and stays
  open during adoption. The two apps exchange changes. The test delivers
  the queued write to Postgres, drops the reply and opens the new app
  on the same origin with the saved session and queue. Require the same
  operation ID, one item and one addition in history on the intended
  list, an empty queue after retry and no access to the private list.
  The on-demand equivalent is `scripts/ci-e2e.sh --spec '--list-upgrade'`.
  This is a local build from released source. It does not exercise a
  store binary or a production account.
- Check release builds on iOS and Android for universal links, native
  speech, personal themes, suspended-device reconnect and legacy
  reviewer accounts before opening the rollout.

### Before retiring household support

Record evidence for each step in the private rollout record. Keep the
compatibility path if a check fails or the evidence is missing.

1. Run the whole-database inventory. Reconcile all grants, pauses, pending
   joins, live links, approvals and purchases against the batch records.
   Resolve any archived groups and manual trip history. Require zero legacy
   groups, missing owners or lists, broken partitions and ambiguous histories.
2. Verify public availability on both stores and web. Check server traffic
   for legacy RPCs, old write formats, refusals and reconnects, including
   callers without analytics consent. Record the observed window and any
   gaps. A build predating the [update prompt](RELEASE_AUTOMATION.md#list-migration-and-supported-builds)
   can keep working past 90 days. Traffic alone cannot rule out an offline
   device with unsent work.
3. Keep a safe way to drain or recover old queues, including a device that
   upgrades after a long absence. Verify old links, fixed keys, OAuth and
   voice input still resolve only their approved lists. Test a restore and
   a return to the compatible picker with current data.
4. Require a separate reviewed retirement decision. The inventory, adoption
   script and rollout switches never authorize removal.

Once clients, queue formats and all integrations can address list IDs,
move the remaining catalog, memory, history, alerts and entitlement
references to list IDs in additive steps. Check effective grants and
history again. Then remove legacy writes, old picker and RPCs, followed
by the compatibility keys, tables and flags in separate releases.
The current change removes a navigation level for the shopper. The
storage adapter and two client paths remain until that retirement.
