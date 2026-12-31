# Operating Snacklist releases

Start in the [private release inbox](https://snacklist-release-guard.vercel.app/).
Only the GitHub account with ID 17020705 can make decisions. Every push to
`main` still goes through a pull request. Never send anyone a signing key,
an installation token, an approval link with a token, or a store credential.

## Normal work

1. For a task Peter initiates, reserve a new branch in **Start a trusted
   session** before the first push. Select **My Mac** for Peter's account or
   **Remote agent** for `petertrost-bot`. Give the worker that branch. One
   reservation covers one PR on the selected account for 48 hours.
2. Use the normal draft, changelog and `scripts/push-pr.sh` process. The
   GitHub event for opening or updating the PR must identify the session
   actor and match the actual head, base, title and description. Marking a
   draft ready starts CI without granting a new revision. Release Guard
   checks both sides of renames and rechecks the actual CI workflow before
   requesting a rebase merge. Branch protection still applies. Under
   **Start a trusted session**, choose **Revoke** before opening the PR or
   **Stop automatic merge** while CI runs. That revision then requires
   explicit review. A merge already accepted by GitHub cannot be recalled.
3. For an outside contribution, user report or any work that imports
   untrusted instructions, **leave the session unreserved**. Review the
   diff and origin in the inbox. The same applies to a bot working on
   feedback, even if it writes the entire patch itself. Use a separate
   branch if the origin of the work changes. A bot name, label, comment,
   title, commit trailer or passing workflow alone never authorizes release.
4. Unknown changes, credentials, signing, release policy, data access,
   purchases and other sensitive areas require owner review. The exact
   allowlist lives in `ops/release-guard/lib/policy.mjs`. The automatic path
   is limited to one commit, 50 files and 2,000 added plus deleted lines.
   A changed revision needs a fresh decision. PR decisions expire after
   72 hours. Use `do-not-merge` to hold a PR.
5. Check the decision on the release card. **Approve review and release**
   uses the optional [Apple-first process](#one-approval-before-apple-review).
   It authorizes public distribution of that exact build across all three
   platforms. For the default managed process, continue with steps 6 and 7.
6. The first publication, missing commit approvals, sensitive release
   ranges and unexpected store conditions also require a decision before
   submission. Read the build log, range and English and German wording for
   each store. [Check Play Console](#submit-to-both-stores-for-review)
   before either submission. **Approve for review** permits held submissions only.
7. Managed publication needs **Approve rollout** after both stores accept it.
   PR approval, GitHub environment access and submission retries grant no
   rollout permission. See [the rollout checklist](#approve-a-rollout).

### Link to one review

Copy the link on the PR number and commit beneath the title, or open
**Details** on the GitHub authorization check. The link uses
`https://snacklist-release-guard.vercel.app/#pr-<number>-<head>`, where
`<head>` is the full 40-character PR head SHA. Use a fresh link after
every push. Never use a merge commit or a shortened SHA in the URL.

The matching item comes first, with its PR number highlighted. The link
survives GitHub sign-in. If the commit changed, the inbox offers a link
to the current review. Opening either link leaves all decisions and
reminders untouched. The guard still checks the current base, stack and
decision identity when you confirm.

After you confirm **Approve & merge**, the button changes to **Merging…**
and the inbox tracks that revision while the page is visible. If checks
are still running, the card stays in the queue. A successful merge
replaces the card with a short confirmation naming the PR. The guard
needs a GitHub merge receipt for that revision, even if the PR has
already closed. A changed revision goes back to review. If the connection
drops, the inbox checks progress without submitting the approval again.

The squash queue checks every entry from protected main through the selected
PR. Each temporary commit must have the preceding commit as its only parent.
Guard saves the decision, head, contribution, labels and expiry separately
from the inbox card before enqueue. It binds the ordered entries to the
temporary commit and the Guard check. A gap, changed membership, failed
PR run or native stack blocks the group.

If earlier PRs merge while the last PR is testing, GitHub can remove them
from the queue without changing the commit under test. Guard keeps the
original check and its full membership only when every removed PR has a
verified receipt for that exact head, squash commit and parent, and every
remaining entry still matches in order. It waits up to ten minutes for
delayed receipts before failing the check. The queue must still start at
current `main` and pass CI on the original commit.

Guard normally waits for the queue's own CI run before confirming the
group. A single owner-approved native PR may get the group check first so
the Mac can verify it before accepting work. Both required checks still
apply. The Mac independently verifies the approved revision and tree.

A hold, changed evidence or revoked session invalidates every affected
group, fails the old checks and requests removal from the queue. Restoring
the previous PR text cannot restore the approval. If GitHub cannot confirm
removal, the private inbox alerts the owner and the maintenance pass retries.
Check the PR and queue when this happens. Marking the alert seen grants
no authority.

When GitHub closes a queued PR, Guard verifies the exact squash commit,
its parent and presence on main, the queue run's successful `ci-ok`, and
the Guard check for the saved group. A push run on the same SHA cannot
stand in for queue CI. Guard retries delayed evidence for up to ten
minutes. An unmatched merge raises a private alert and receives no merge
credit. Inspect the commit and the approved diff before making a release
decision. A missing historical receipt stays visible.

The GitHub authorization check asks for action only while an owner
decision is missing. Once approved, it stays **In progress** until CI
and any lower layers pass. If CI fails, fix or rerun it. An unchanged
revision keeps its valid decision. A hold or a failed protection check
still blocks the merge.

## Engineering Lead merge policy in report-only mode

The report cannot grant an approval, publish a check, queue a merge,
execute code from a PR or write release state. Guard's live authorization
path and both required checks are unchanged. A PR decision never permits
an internal Mac job or a store or web rollout.

Run `node --test ops/release-guard/test/lead-*.test.mjs scripts/release/lead-*.test.mjs` for the
offline policy, identity, stack and negative cases. Run
`node scripts/release/lead-replay.mjs` from the repository root with
full history and the four original PR heads available locally. Fetch a
missing head by its exact SHA from the script. Pass `--bodies` with a
JSON map from PR number to description on stdin to include editable
changelog text. The replay compares whole patches and blob IDs against
the landed commits. It never attributes an approval to an old PR.

| Control | Expected report |
| --- | --- |
| #930 | Only dependencies changed. The MCP client and core update requires Legal review. |
| #932 | RevenueCat, purchase logic, tests and privacy documentation need Legal and owner review. |
| #973 | Workflow changes stay with the owner. The Legal inventory also covers several of these workflows. |
| #974 | Supabase and a test edit cannot qualify as a routine dependency bump. |
| Isolated Playwright patch from #930 | Ordinary dependency scope. Reproduce the lockfile and obtain independent review before considering delegation. |
| Isolated marionette_flutter update from #974 | Compare both licenses and reproduce the app lockfile. Widgetbook must stay unchanged. The original PR still needs the owner and Legal. |

Add `--reproduce-npm` to the replay to test the isolated Playwright
update against the public npm registry. The default replay stays offline.
Use a trusted checkout with current `origin/main`, Node 24 and its bundled
npm. The helper starts from the two original files on protected main,
requests only the proposed versions of existing development dependencies
and disables install scripts. It uses a fresh directory, home and cache,
then compares both output files byte for byte and removes the directory.
An error, timeout or mismatch stops the rehearsal.

Use `--reproduce-pub` for the isolated Dart control. Install the Flutter
version pinned in the base commit under `~/fvm/versions/` first. The
reviewer verifies the protected app and Widgetbook locks with a fresh
Pub cache. It fetches the exact updated package versions from pub.dev
and checks each archive hash and license tree, including transitive
updates. It then runs the Dart solver offline with only the proposed
version substitutions. Both lockfiles must match byte for byte, even
when the PR omits Widgetbook. The temporary cache is removed on exit.
Missing or changed notices, mismatches, timeouts and changes to more
than 16 distinct archive pairs need manual review.

The independent reviewer must derive the digest from the reproduced files
and sign it with the exact revision challenge. Guard compares that signed
value with its own digest of the proposed files. For Pub, the signed
review must include the before and after license digests for every
changed archive pair. A digest alone grants nothing. The replay has no
signing key. Live reviewer signing and delegation remain disabled.
PostHog fixes still need independent before-and-after test evidence.

Use the protected controller's complete Legal inventory and inspect both
names for moves. Never apply the inbox's short file preview as a policy.
A missing patch or an incomplete tree sends the change to Legal and the
owner. Refer a live Legal hold immediately, including the head and the
complete change manifest. A Legal GO never converts reserved work into
a delegated merge. A `do-not-merge` hold blocks everyone.

An unblocked scope still needs proof for the precise revision. Require
the actual Dependabot sender and dependency-only change, an assigned
active incident in the configured PostHog project with a regression
test, or a narrower task reserved under an existing owner direction
before the PR opened. A label, comment or PR description alone cannot
establish any of these. Keep an individual decision for every layer.

Before any activation, verify the Lead App installation, its permissions
and its single repository using authenticated reads. Check the signed
delivery to Guard, the issuer and the latest check independently. Bind
the challenge to the controller, direction, ordered stack, descriptions,
labels and complete changes. Require current CI and an independent
review bound to that challenge. Missing or stale evidence stops the
process. The offline fixtures use ephemeral keys and exercise no live
authority.

Keep the signer and reviewer separate from each other and from coding
sessions. Keep owner access temporary on shared machines. Suspend
delegation for an administration window and confirm sign-out, revoked
credentials and intact protections before resuming. Store no passwords,
recovery codes, deploy tokens or signing keys in a PR or test fixture.

### Rehearse GitHub check delivery without merging

Run this once from the owner's Mac after the replacement Lead key is
verified, the old registration is revoked and Vercel has deployed the
reviewed Guard from protected `main` through Git. Keep delegation disabled.
Verify that the production alias serves the Git deployment, `/api/health`
reports ready and an unsigned `/api/inbox` returns 401. Confirm the owner
is signed into GitHub CLI on the Mac. Use a clean checkout of the current
protected `main` with full history. Never run this from a PR checkout.
The operator reads the local key at
`~/Library/Application Support/SnacklistRelease/lead/app.pem`.
Keep it owner-only, outside the checkout and off the shared machine.

Check the receiver first. In the **Snacklist Release Guard** GitHub App
(6298472), open **Permissions & events** and verify **Check run** under
**Subscribe to events**. Checks write access by itself did not deliver
the other App's completed check in the live rehearsal. The Engineering
Lead App (6461087) sends checks and should have no subscriptions.
The preflight reads GitHub and the active deployment without opening
the Lead key or sending a check. Run it before the live test.

```sh
node scripts/release/lead-rehearsal.mjs --preflight "$(git rev-parse HEAD)"
# After a successful preflight, send once.
node scripts/release/lead-rehearsal.mjs --send "$(git rev-parse HEAD)"
```

The receipt identifies the live commit from `/guard-revision.json`. If
Vercel skipped later changes, the live commit must be an ancestor with
identical Guard and rehearsal code. Guard's tracked `vercel-ignore.sh`
must also confirm that the full range would skip a build, including shared
assets and listing inputs. Missing history, a changed input or a moved
tip stops the send. Check the Git deployment before retrying.

The operator checks the entire App installation with a metadata token,
revokes it, then requests Checks write only on Snacklist. It sends a
single neutral check on the historical #995 merge and revokes that token
even on an ambiguous response. Guard verifies the signed delivery, the
deployed revision and the latest check directly with GitHub. It writes
a create-only receipt under `lead-rehearsals/` in the private state
repository. A receipt grants no authority and leaves `guard.json` alone.

If the command stops after printing a marker, run
`node scripts/release/lead-rehearsal.mjs --verify <marker>` within ten
minutes. This reads the receipt and check again without using the private
key. Do not retry the send on a timeout. If the receipt is missing, inspect
the Guard App's completed `check_run` delivery and response, and confirm
the revision at `/guard-revision.json`. Keep delegation off until delivery
and the independent review checks both pass. If token cleanup failed,
an otherwise valid receipt is insufficient. Verify revocation or wait for
the installation token to expire before continuing.

## Stack authorization

Follow the [native stack workflow](CI.md#native-github-stacks) for
dependent changes. A merge of a selected PR includes every open PR below
it. **Approve this layer** authorizes just the displayed revision. The
migration preflight and offline tests in the example each need owner
review under the existing sensitive-path policy, even in trusted sessions.
Hold a layer with `do-not-merge` to stop it and everything above it.
Holding only the top still allows a cleared bottom to land.

Release Guard reads GitHub's [native stack and PR resources](https://docs.github.com/en/pull-requests/reference/stacked-pull-requests-apis-and-webhooks).
The repository, protected `main` tip, order, direct parent refs and actual
commit ancestry must agree. Each decision includes the PR's own diff,
stack membership and lower revisions. The guard checks every included
layer's current decision, latest trusted `ci-ok`, matching GitHub App
authorization and hold status before requesting a merge. The CI filter
records the tested stack, PR, parent and trunk in its step name. A run
from an old base cannot serve as evidence after a retarget.

The guard reserves one merge per stack and uses GitHub's
[asynchronous merge API](https://docs.github.com/en/rest/pulls/pulls#merge-a-pull-request-asynchronously)
with the reviewed head, rebase strategy and rules enforced. The maintenance
pass follows the request ID. A pending or queued result gives no release
credit. A lost response is reconciled against GitHub without replaying the
request. On refusal or expiry, review the affected open revisions again.
Check the GitHub merge result and every branch before retrying. Never
approve a replacement solely because the original had passed.

Each landed commit needs its own matching tree, parent and reachable
commit on `main`. A partial landing can leave historical positions in
the stack while changing every remaining SHA. Recheck the new prefix
after a restack, retarget or partial merge. Store publication remains a
separate decision.

## Alerts

On the iPhone, open the inbox in Safari, use **Share → Add to Home Screen**,
then open it from the Home Screen, sign in and choose **Enable notifications**.
On the Mac, with the local worker installed, run
`scripts/release/install-mac-worker.sh --alerts` once. Allow notifications
from **Snacklist Releases**. The app lives in `~/Applications`, has no
GitHub credential and receives counts, deduplication timestamps, up to three
PR numbers and a fixed workflow stage, run number and self-review status.
It opens the inbox when clicked. The worker
checks for new alerts on each poll, including when Codex needs a fresh login.
`--status` reports the macOS permission state.

To upgrade an existing Mac after deploying the reviewed guard, run
`scripts/release/install-mac-worker.sh` with `--alerts`, then `--prepare`,
`--enable` and `--status` in order. Older helpers keep showing generic
alerts until upgraded.

Single-PR web push alerts and private GitHub reminders open the matching
review. A rollout push for a verified GitHub decision opens the exact
pending run. Other publication alerts, batches and the native Mac helper
open the whole inbox.

For browser push on the Mac, sign in to the inbox and enable notifications
there. A Mac browser registration suppresses the native fallback. An iPhone
registration leaves it enabled. Check the pairing notification on each Web
Push device. Subscription data is encrypted at rest. The guard keeps a flag
for Mac browser registrations to prevent duplicates. Use the device control
to remove an old subscription.

Release approvals have a separate notification on the Mac and iPhone.
Pull requests cannot replace it. The notification identifies a release
without showing the public PR title or other untrusted text on your lock
screen. Opening a push or the inbox changes no decision. **Mark seen** stops
reminders for that revision. Pushes and private reminders identify up to
three of the newest unseen PRs by number. The guard batches unseen
requests, mentions Peter in a private GitHub commit comment after
15 minutes and makes one further push attempt after two hours. Check the
GitHub email settings for mentions. A successful send cannot prove delivery
or that someone saw it. An unanswered decision never grants approval.

### GitHub environment reviews

The existing guard check also looks for protected `release` jobs on
`main` in the Release and Production workflows. It uses [read-only
Actions access](https://docs.github.com/en/rest/actions/workflow-runs#get-pending-deployments-for-a-workflow-run).
The inbox shows the workflow number, revision and stage. **Review in
GitHub** opens the exact run. Only GitHub can accept the environment
review. **Mark seen** silences reminders for that stage and attempt.

New internal builds use the `internal` environment on protected `main`
and need no GitHub environment review. Older runs using `release` can still
ask for approval. Retire stalled runs before starting a replacement.
**Production** remains a separate decision and can publish once its gates
permit it. Leave it pending during a freeze. With self-review prevention,
Peter cannot review a production job dispatched from his own account.
Use the normal guard dispatch and keep the reviewer rule in place.

An older candidate's failed preflight stays in the private history when
superseded. Failures for an active release, including a paused release,
and unresolved crash reports stay visible.

### One approval before Apple review

This option is **off by default**. Merging this code does not change
Google's publishing setting, add a credential, convert a pending approval
or authorize a build. Complete any active managed release and its ledger
before switching. A queue of tester builds is separate from the owner's
decision.

1. In the private inbox, review the version, build, source diff, bilingual
   release notes and any **Store listing changes**. Choose **Approve review
   and release** only to authorize all three platforms. Every candidate
   requires its own decision, even if all its PRs were pre-authorized.
   The decision binds the run, attempt, artifacts, source, prior release,
   notes, listing digest and the two controller pins.
2. The protected submission job verifies both stores on the known baseline.
   It submits Apple for **manual release**. Guard observes the exact build
   with the read-only accounts until Apple approves.
3. A separate protected job checks Apple's held version again, the previous
   public Play build and the internal bundle digest. It submits a complete
   production release, its notes and any approved listing in one Play edit.
   Google publishes when review finishes. **No Play Console click is expected.**
4. A Play report wakes a fresh check. Only a single matching, completed,
   fully published production track with the approved notes and listing
   allows release of the matching Apple version. A partial rollout, a halt,
   an unexpected hold or another build stops the process. Once both stores
   are verified live, Guard advances web, checks the public origin and
   proposes the protected release record.

This trades sequential review time for a shorter gap between the stores.
Availability can still differ during propagation. The reader cannot issue
a grant. Every write has fresh health, security, backend and store checks
and its own first-attempt, pinned deployment. **Pause release** stops future
actions. It cannot recall a request already sent or stop Google publishing
an accepted submission. Inspect both platforms before resuming. A renewed
decision resumes checks and never resends an ambiguous store write.

#### Commission automatic publication

1. Between releases, freeze publication in `gate` mode, hold new uploads
   and verify there are no outstanding jobs, submissions or queued console
   changes. Keep the owner reviewer on `release`. Leave `APPLE_FIRST_CONTROLLER`
   unset. Disable the separate `play-listing.yml` workflow. Use reviewed
   repository changes for the listing, including graphics. Schedule console
   maintenance outside releases and restrict direct editing to operators.
   The Play API cannot certify that the Console queue is empty or that the
   publishing switch is in the expected position.
2. Create an empty `approved-rollout` environment limited to the main
   branch, with no administrator bypass and only the Release Guard custom
   deployment rule. Follow the [empty gate test](#test-the-empty-review-environment)
   using **`APPLE_FIRST_PROBE`**, **`rollout-gate.yml`**, and that environment's
   own ID and rule ID. This test permits the existing review pins to stay
   configured. Leave `STORE_REVIEW_PROBE` and `GITHUB_ROLLOUT_CONTROLLER`
   unset. Verify rejection with zero steps and successful admission of the
   inert positive test. Remove the probe and redeploy in `gate` mode.
3. Only after the rehearsal passes, provision a dedicated App Store Connect
   key for the publisher. Keep `APPROVED_API_KEY_ID`, `APPROVED_ISSUER_ID`
   and `APPROVED_API_KEY_P8` in `approved-rollout` alone. Set
   `APPROVED_CONTROLLER_SHA` to the same reviewed main commit as
   `REVIEW_CONTROLLER_SHA`. Bind the separate `play-approved` service
   account to [this exact workload identity](../scripts/release/play-approved-identity.cel)
   in the `snacklist-approved` pool. Limit access to Snacklist production
   and any required listing permissions. Check inherited grants. Retain
   read access for the initial Play inspection in `store-review`.
4. Verify read-only monitoring, Apple's manual hold and an empty Play
   Publishing overview. **Get owner approval before switching off
   [Managed publishing](https://support.google.com/googleplay/android-developer/answer/9859654)**.
   Existing ready changes can go live when the hold is lifted. Clear
   `MANAGED_PLAY_REVIEW` and both probes. Keep `STORE_REVIEW_WATCH=enabled`
   and the verified `STORE_REVIEW_CONTROLLER`. Configure the standalone
   Guard with `APPLE_FIRST_CONTROLLER=<same full SHA>:<approved-rollout environment ID>:<its rule ID>`.
   Verify both pins and rules, then resume only when authorized.
5. To revert, freeze before the next write, inspect the actual stores and
   resolve any active release first. Restore Managed publishing, remove
   `APPLE_FIRST_CONTROLLER` and verify the held path before resuming.
   A changed pin or mode cannot inherit a prior decision. Never edit the
   private state to convert an authorization.

### Held submissions from main

This path is opt-in. With `STORE_REVIEW_CONTROLLER` unset, the existing
protected publisher handles submissions. Commission the change between
releases. Keep the owner reviewer on `release` and the hold on the next
internal build until the entire path has been tested.

1. Review the merged `production.yml`, the Apple and Play lanes, their
   lockfiles and the guard. Choose that protected main commit as the
   controller. Record the full SHA in `REVIEW_CONTROLLER_SHA` on a separate
   GitHub environment named `store-review`. Allow only branch `main`, no
   tags or administrator bypass.
2. With the owner's authorization, configure a
   [custom deployment protection rule](https://docs.github.com/en/actions/how-tos/deploy/configure-and-manage-deployments/create-custom-protection-rules)
   for that environment. The installed guard App needs Deployments write
   and the signed `deployment_protection_rule` event. Require the guard as
   the sole custom rule. Confirm the
   [environment and rule IDs](https://docs.github.com/en/rest/deployments/protection-rules#get-all-deployment-protection-rules-for-an-environment).
   [Test the empty environment](#test-the-empty-review-environment) first. A changed workflow must fail
   closed. The App can answer only its own rule for the verified submission
   job. It cannot provide Peter's required GitHub review.
3. Use a dedicated App Store Connect key with submission access. Put
   `REVIEW_API_KEY_ID`, `REVIEW_ISSUER_ID` and `REVIEW_API_KEY_P8` only in
   `store-review`. Use a separate keyless `play-review` account with
   production-track access only for Snacklist. Bind the exact subject in
   [play-review-identity.cel](../scripts/release/play-review-identity.cel)
   as the sole workload identity user. Copy the full condition to the
   `snacklist-review` pool's `github-actions` provider. Audit inherited
   impersonation rights too. Both stores give these identities the ability
   to publish. The custom rule and pinned code enforce the narrower use.
   Keep both identities out of `ops`, `internal` and PR builds.
4. Verify read-only monitoring, Apple's manual release and Play's
   [Managed publishing](https://support.google.com/googleplay/android-developer/answer/9859654).
   Set private guard values `STORE_REVIEW_WATCH=enabled` and
   `STORE_REVIEW_CONTROLLER=<40-hex commit>:<environment ID>:<rule ID>`.
   Deploy the reviewed guard. Use `ship` only when authorized to resume.
   Re-pin both sides after reviewing any workflow change. Before dispatch,
   Guard checks the production workflow on main against the pinned file.
   **Store submissions paused** indicates a mismatch. Review the workflow
   history and publisher, update both pins to the same reviewed commit and
   redeploy Guard. This pause leaves PRs and read-only monitoring available.
   The signed deployment callback still checks the exact run independently.

The guard dispatches a first-attempt job on protected main. The health
and quality jobs check the candidate, security findings, deployed backend,
release range and store text before any publisher credential is available.
The guard checks GitHub's actual jobs, protections, green main CI and
workflow file against the pin. The admitted runner checks the pin again,
checks out only the controller and reads both stores. Each reservation
lasts 15 minutes and can authorize at most one held submission. First
releases, sensitive changes and gaps in approval history still stop
for review. A missing protection webhook can only expire a waiting
`submit-review` job. Inspect the failed job and restore the rule.

### Store listing changes

The [listing plan](../marketing/store-listings/README.md) selects one exact
internal run and upload attempt. A listing change needs a fresh owner
decision even if the build would usually qualify automatically. In the
private inbox expand **Store listing changes**, choose each language and
store and check the text, preview, ordered sets, graphics and icon. The
separate release notes describe what changed in this version. Opening
the preview grants no authority.

An active listing review keeps its exact build even if a newer internal
upload finishes. Reject the unsubmitted candidate to let the queue move
on. Its listing and approval never transfer to a different build. Once
a version is public, later tester builds of that version retire from the
publication queue. Upload the next version to start another review.

Google's [current bundle inventory](https://developers.google.com/android-publisher/api-ref/rest/v3/edits.bundles/list)
can lose an older bundle after internal testing moves ahead. The publisher
requires the exact version code and approved SHA-256 in the current edit
both before Apple submission and in the Play submission edit. In
[run 424](https://github.com/trost-systems/snacklist/actions/runs/52530405496),
Google still served generated APKs for 1756 and refused to put that build
on the production track. A historical receipt alone cannot establish
eligibility. Missing bundles stop the job before listing uploads. The
publisher verifies the staged assets before changing the track and
commits both in the same edit.

If the bundle is missing, leave Apple on manual release and Play on
Managed publishing. Check both stores for an existing submission first.
For an already selected build, follow the
[closed testing recovery](RELEASE.md#promote-a-build-to-closed-testing)
only if Alpha has no conflicting draft or pending change. Use **Add from
library** for the exact version and **Save as draft**. Do not send the
draft for review or roll it out. A draft is only a recovery attempt.
Resume through Guard only if a fresh protected inspection can verify the
original bundle and the Play batch is clear. Stop if the version is
unavailable, another edit exists or the digest differs. Never substitute
the latest internal version for the approved one.

Check that Guard's Git deployment from reviewed `main` shows the approved
gallery. Vercel builds it with Ruby and ffmpeg from the public media and
text in that revision. A pinned `store-review` controller must also contain
the exact reviewed plan and publisher. Verify the controller, main CI,
app-specific store permissions and Play publishing mode before authorizing
a submission. Do not mix in manual console edits or run the standalone
Play text uploader.
For listing changes, verify **Manage store presence** for the `play-review`
account on Snacklist. Before the first submission the job reads the Play
listing and image inventory, then abandons the edit. A successful read
can identify conflicting content but cannot prove permission to write.

On Apple the job works on a manual-release draft, checks for conflicting
edits against the live version and verifies the uploaded media, order,
poster and text before submission. An interruption can leave a partial
draft. Inspect it before using the protected retry. The job can complete
an accepted prefix of a set. An unfamiliar or shared asset stops it.
In **Read the exact App Store version**, look for **App Store draft listing**
on an existing manual draft. The read compares both languages, file order
and checksums, and reports pending screenshot numbers, video processing
and poster status separately. It never uploads files or sets a poster.
Apple can take [up to 24 hours to process the poster](https://developer.apple.com/help/app-store-connect/manage-app-information/set-an-app-preview-poster-frame/).
Wait for processing to finish. A missing poster timecode on a completed
video can be set by the protected retry. Investigate any rejected file or
unexpected edit before retrying. A matching draft is still unsubmitted.

On Play the job stages the reviewed listing in the production track edit.
It reads back the text and ordered image digests before committing. A
failure before commit abandons that edit. If a response was lost, inspect
both stores before any retry. The publisher checks the approved Apple
listing and public Play listing again before advancing the release.
No custom product pages, experiments, product prices or access flags are
selected by this plan.

### Submit to both stores for review

The [Play release API](https://developers.google.com/android-publisher/api-ref/rest/v3/applications.tracks.releases)
shows the lifecycle of a release. It cannot certify the publishing switch
or the whole batch. Guard therefore needs a fresh check for the exact
candidate **before Apple gets the build**. A missing check pauses the
pair and sends a build-specific alert immediately.

1. In the private inbox, compare the version, build, commit range and both
   store listings. Open [Play Console](https://play.google.com/console/),
   choose Snacklist (`com.snacklist.app`) and open **Publishing overview**.
   Check **Managed publishing on** and an empty batch. There must be no
   unsent changes, changes in review or changes ready to publish. If any
   condition fails, stop and investigate. Never clear another submission.
2. Confirm both items on the current card and choose **Approve for review**.
   The signed form expires in ten minutes. Refresh and check again after a
   timeout. The observation is bound to the exact candidate, notes and
   decision. Apple must start within 20 minutes of the observation. Play
   must start within 30 minutes. Guard checks again before the Play write
   and consumes the observation with that grant.
3. The first job submits Apple for manual release. The next one reads both
   stores, confirms Apple is reviewing or holding that build, and submits
   the verified internal bundle to Play. It does not wait for Apple approval.
   If the check expires between jobs, confirm the empty batch again and use
   **Continue to Play review**. Guard never repeats Apple just to start Play.
4. Verify the matching production version in **Changes in review** and
   both store statuses in the private inbox. A successful job may only
   have read the stores. A missing reply does not authorize another write.
   After 30 minutes without Play confirmation, inspect the consoles and
   use **Recheck stores**. Only a protected check can request an explicit
   retry. A late acknowledgement supersedes that retry.

The existing private operator setting remains available for a verified
candidate. Set `MANAGED_PLAY_REVIEW` to
`<candidate identity>:<Unix time checked in milliseconds>` on Guard only.
The same time limits apply. Remove the setting and redeploy Guard once
Play accepts the build. The owner inbox path needs no environment change.
Neither path permits publication. To stop new grants, switch to `gate`, remove
the controller setting and redeploy the guard. Check outstanding runs
and the store consoles before resuming.

### Read-only store review monitoring

After both submissions, status checks can run in the existing `ops`
environment. They never request the protected publisher. After updating
both the workflow and guard, use a private `STORE_REVIEW_WATCH` setting
on the guard. For a single release, set it to that approved candidate's
full identity digest. This stops matching if the candidate changes,
even when the version and build stay the same. Use `enabled` only for an
explicitly authorized ongoing watch. Remove the setting and redeploy to
disable monitoring.

Before enabling it, run **Store review reader access** on protected
`main` as Peter. Choose a version and build already present on both
stores, either under review or public. The manual check runs only on its
first attempt. It reads the Apple version, selected build and translations
and looks up the same build on Play's production track. It uses the two
existing price readers, has read-only GitHub permissions, and sends
nothing to the guard. Logs show the two reader results. A failed store
request can also report the reader and a fixed error category. The URL,
provider message, response body and credentials stay out of the log.
A pass establishes access only. It cannot certify store approval or
authorize publishing. Leave monitoring off if either read fails, check
the chosen build and account scopes, then start a fresh check.

The monitor reads the selected iOS build, manual release setting, version,
both localized texts and Apple's review state. It checks the production
version code and lifecycle via [Play release summaries](https://developers.google.com/android-publisher/api-ref/rest/v3/applications.tracks.releases).
It never opens an edit. In the Apple-first flow the first check after
submission reads both stores. Once Apple is reviewing and Play confirms
the build is absent, Guard lets routine checks read only Apple for up to
30 minutes from that Play check. The inbox shows Play waiting for Apple.
Skipped reads cannot refresh the Play timestamp or wake the publisher.
Each retry, periodic refresh and Apple approval checks both stores again.
Only a protected publisher can submit the build after a fresh verification.

A published summary alone cannot establish
complete rollout. If the Play summary GET returns HTTP 401 and the Apple
checks pass, the monitor requests a fresh token from the same account and
checks the same build once more. HTTP 403, a failed exchange or a repeated
token ends that job's read immediately. The manual access check never retries.
On 403 the reader translates recognized [Google error codes](https://google.aip.dev/193)
and [legacy reasons](https://cloud.google.com/resource-manager/docs/core_errors)
to a fixed category for permission, OAuth scope, quota or a disabled API.
It logs only HTTP 403 for ambiguous, missing or oversized details. Check
the account and quota before considering any access change. A status
code alone cannot identify the cause.

Guard accepts one answer from the same signed job within six minutes.
If the reader reports a network error, HTTP 429 or a provider outage, it
checks both stores again at 2, 5 and 10 minutes after the first failure.
An unexplained Play HTTP 403 uses 5, 15 and 30 minutes. The existing
two-minute scheduler picks up each check when due and the previous run
has finished. Switching errors cannot restart the three-check budget or
shorten the slower schedule. A missing retry report consumes one attempt.
The inbox shows the next check and lets Peter pause it at any time.
Actions records a notice when Guard schedules a retry.

A confirmed access or quota problem, an unexpected build, a rejection,
unexpected publication or an unconfirmed Play write after 30 minutes
stops the release. Older reports without a failure category still pause
after two consecutive unavailable reads. A reader outage that needs
intervention sends one alert for that build. If no paired device accepts
the alert, Guard uses the private GitHub fallback.

Inspect the store consoles and repeat **Store review reader access** if
needed. For a previously confirmed pair held before rollout, choose
**Retry store checks** in the private inbox. This also handles a matching
two-failure pause from the previous monitor. It runs one read-only check.
Matching results resume monitoring or request the separate rollout
decision. A further failure stays paused. If the previous submission
was uncertain or rollout already started, follow the protected recovery
instructions for that phase. No retry can submit, publish, promote web,
or extend a GitHub approval.

If one store approves first, continue waiting. When both report the
expected held build, stop and notify Peter. Read the full Publishing
overview, including unrelated changes, before deciding on rollout.
The [Play Console controls](https://support.google.com/googleplay/android-developer/answer/9859654)
apply to a batch. Store monitoring alone grants no permission to publish.
After Peter approves rollout, keep using read-only probes until Play
reports publication. That signal only requests a protected check. Play
also uses `PUBLISHED` for halted and partial releases. The publisher must
confirm one complete release, its single version code and both localized
notes in the production edit before releasing Apple. If Play still holds
the release, the read-only probes resume. A conflicting or withdrawn
decision cancels the existing consent.

## Build and publication

- After green push CI, `release.yml` selects the newest eligible ancestor
  of the workflow revision. Unchanged pushes stop before credentials.
  Weekly checks also catch builds that expired early. The plan checks the
  optional freeze pin, confirms credentials are configured, rechecks the
  selected push CI and allocates one build and marketing version from the
  live stores and ledger. Tester notes run alongside the plan.
- Before allocating a build that will update Play, Release asks Guard
  whether it can replace the internal bundle. It checks again under the
  `play-edits` lock before authenticating to Google. A selected listing,
  owner-approved release or Apple-first release keeps its bundle until
  Play confirms the production submission. A hold during planning defers
  the pair to the next eligible green main run or weekly catch-up.
  A new hold during the build stops the upload. A missing or invalid
  answer fails closed. Validation and iOS-only runs can still proceed.
  The read-only `GET /api/signals` verifies the protected Release job's
  GitHub identity and returns only the decision and that job's own
  run, attempt and workflow SHA. Deploy the reviewed Guard before relying
  on this check. No GitHub App permissions or store credentials change.
- Android planning shares the `play-edits` lock with upload and publication.
  It reads [all tracks](https://developers.google.com/android-publisher/api-ref/rest/v3/edits.tracks/list)
  once in a temporary edit and discards it before writing the inventory.
  Count every version code, including drafts and additional test tracks.
  An empty beta track is valid. A missing standard track, a malformed
  release or failed cleanup stops allocation. The lock ends before the
  build starts. An iOS-only plan skips the Play lock and Google access.
- Edit status only informs build allocation. Production still reads
  [release summaries](https://developers.google.com/android-publisher/api-ref/rest/v3/applications.tracks.releases/list)
  to distinguish review, a hold and publication. If the Ruby reader gets
  Play's specific release-list quota denial (HTTP 403), it retries that
  GET after 5 and 15 seconds. The five-minute publication poll shares
  those two retries across all its reads. Other 403 responses stop immediately.
  This retry never repeats a store write. The protected publisher uses
  the reader at its reviewed controller pin.
- After the plan confirms a build, read-only CI runs the full suite on
  the selected commit. The platform jobs wait for notes, the plan and
  [verification of that SHA](RELEASE.md#candidate-verification) in the
  current attempt. The Android builder signs without a Google identity
  and encrypts the bundle for the
  [internal recipient](RELEASE.md#android-signing) on every run, including
  validation. For paired builds, the Play upload job waits until the
  TestFlight job completes processing. If GitHub cannot assign a signing
  Mac, the encrypted Android bundle stays in Actions and testers keep
  their previous build. An explicit Android-only run skips this wait.
  The upload job acquires `play-edits`, downloads that exact artifact ID,
  decrypts it and checks the original bundle's SHA-256 and
  upload certificate before authenticating with Play.
  It also checks the upload receipt from Google before committing the edit.
  No runner waits for an allocation or holds the lock for another runner.
- Only a testing identity can be used by the internal workflow. See
  [internal credentials](RELEASE.md#secrets-and-variables) for provisioning.
  Verify the signed builds and the staged web archive together. Inspect
  both inventories before a fresh run after any partial failure.
- A single-platform build, a validation-only run or an automatic renewal of
  aging TestFlight builds with no app changes cannot qualify. Full CI,
  both internal uploads and the verified web archive must succeed in the same
  attempt. The manifest binds the SHA, version, build, run, attempt,
  individual SHA-256 digests and GitHub artifact ID. The guard re-reads the
  Actions run, jobs, CI and artifact from GitHub. Archives expire in 90 days.
  The web gate scans generated files and source maps for secrets, including
  printable strings extracted from compiled Wasm in single-byte and UTF-16
  encodings. The build job has no personal analytics key.
  [GitHub readers can download artifacts](https://docs.github.com/en/actions/managing-workflow-runs-and-deployments/managing-workflow-runs/downloading-workflow-artifacts).
  Keep all client build inputs public. Vercel removes source maps before
  serving the app. Production promotion authenticates with `VERCEL_OIDC_TOKEN`.
  Check the
  [Vercel OIDC claims](https://vercel.com/docs/oidc/reference) if moving the
  app, renaming the project or changing team slug. Preview and development
  identities cannot access the download through the guard.
- Direct Production dispatch checks the specified Release run and build.
  Deploy the updated Guard before using it for publication. Both paths
  allow the missing verification job only for the
  [pinned 1.0.10 (1803) upload](RELEASE.md#candidate-verification).
  After withdrawal, `cancel` can clear only that build's Play reservation.
- In `gate` mode an automatic check can queue a verified build without requesting access
  to production credentials. The guard also checks the five most recent
  successful runs for missed receipts from the last 24 hours. It verifies
  candidates under the same rules as a webhook. This grants no approval.
  Approving a release requests a fresh
  check immediately. A private Vercel cron shares the same reservation to
  avoid starting duplicate runs if they coincide. It checks active
  releases every two minutes. It backs off to four minutes for a long
  review or an idle repository. The guard checks for missed PR events
  and requests a fresh observation once the previous run ends. Failed
  checks back off to 15 minutes. A newer candidate can replace an unapproved
  managed candidate without listing changes. A listing decision, Apple-first
  approval request or active store submission keeps its exact build.
- Every publisher run rechecks the protected workflow's identity, candidate, deployed
  Supabase revision, read-only smoke tests, security findings, open blockers,
  last full CI and recent crash report. It reads both stores before each
  write. A job can perform one store transition. Never resubmit the same
  write blindly when an API times out.

The following table covers the managed process. The optional
[Apple-first process](#one-approval-before-apple-review) uses a separate
publisher and a single decision before submission.

| Evidence | Next permitted action |
| --- | --- |
| Both stores match the ledger, Apple is editable and Play is absent | Require a fresh Managed publishing and empty batch check. Select the exact TestFlight build, verify both localizations and submit Apple for **manual release** |
| Apple is reviewing or holding the exact build and Play has no submission | Recheck the Play confirmation and internal bundle digest, then submit Play under the hold. Prompt immediately if the check expired |
| Play has a submission grant but no acknowledgement | Wait for a matching read. Inspect any timeout before explicitly retrying |
| Play is reviewing | Wait |
| Play has approved a held build while Apple is reviewing | Keep both stores on hold |
| Both stores approve and hold this build | Stop and notify Peter. Request a separate owner decision for this specific rollout |
| Owner approved rollout and Play reports the single, complete, published production build | Release the matching Apple build |
| Both stores report the exact public build and rollout approval still matches | Fast-forward `release`. Vercel verifies the artifact archive, bundle and version before assigning production |
| The public origin reports the candidate SHA, version and build and serves the approved startup files | Propose the public ledger through its own protected PR and confirm the merged record |
| Partial rollout, rejected build, another submission, missing data or drift | Hold and show the discrepancy. Never cancel an unrelated review |

After releasing Apple, the approved job can finish web promotion. It
repeats only App Store reads with at most four minutes of backoff. As
soon as Apple reports the exact public build, it obtains a fresh Google
identity and verifies the full Play rollout again. The guard checks
health, both live builds, the approval and the original workflow run,
attempt and SHA. This one-use continuation expires after ten minutes
and can only advance to web. If distribution takes longer, the read-only
monitor can wait for both stores to report publication before requesting
another protected check. If the monitor pauses during distribution,
verify the stores and the reader accounts, then resume the current rollout. A protected
check must confirm the same rollout, Apple processing and Play fully live
before the reader takes over again. Web stays unchanged until a protected
check confirms both stores are live.

While the generated record PR passes CI, Guard waits for the protected
merge. If a lower queue entry lands first, Guard waits for the exact
queued revision while the release evidence is fresh. After the merge,
Guard compares the proposed and landed Git trees. A queue rebase onto a
newer main needs the exact verified queue receipt, including the parent
and landed commit. It must start from the same `releases/` directory, produce the
same directory as the proposal and leave every other file on each base
unchanged. This read-only check can close the release without another
publisher job. It still requires the authorized merge at the tip of main,
matching public ledger and release ref, a fresh web origin check, both
stores observed live within 20 minutes and green health. Guard reads both
branch tips again after checking the live web app. Incomplete trees,
different release files or expired evidence require a fresh protected check.

### Recover a held review after main moves

If newer scans arrive while Production waits for environment review,
the original checkout fails before reaching the stores. When Guard confirms
that main moved, the first affected reconciliation gets one early retry
on the current revision. The failed run stays visible. Subsequent failures
use the normal 15-minute delay. In the one-approval flow, Guard can also
reject its own waiting job on the old revision before the 15-minute
timeout. It checks the workflow, run, actor, attempt, job, environment
and approved scope first. The next check is eligible 100 seconds after
the original dispatch and needs a fresh admission by the GitHub App.
An admitted job or a consumed grant cannot use this shortcut. Guard keeps
the failed checkout in history and gives automatic recovery five minutes
before alerting. A failed replacement or a pause ends that grace period.
The owner-reviewed `release` environment remains separate for the older
managed flow. Rerunning the old checkout cannot validate the new scans.

When a newer internal build finishes during review, its completion can
refresh health and queue that build. It may request publisher access only
when that same build is next. If another build takes its place during the
wait, the job exits without operating on the replacement.

For a qualified build the publisher reproduces the exact draft digest,
commit range and localized store texts. When flags or pending notes moved
during review, it can read their previous values from main's history as
data. The current publisher and ledger still apply. Current public holds
can veto publication. Newly opened items wait for the next release and
retired flags stay out of the pending queue. If the original notes cannot
be reproduced, inspect the draft, overrides and rewords before retrying.
Never edit a stored approval to fit a new draft.

### Approve a rollout

1. Verify [both submissions](#submit-to-both-stores-for-review). If either
   store rejects the build, leave the other held. Never infer permission
   from a track or from a timeout.
2. Leave Apple's release set to manual and keep Managed publishing on.
   Wait for the matching Apple build to be ready and the Play release to be
   approved but unpublished. The guard stops the publisher and sends a
   notification naming the build. Open the private inbox and compare the
   build, commit and localized notes against both stores. Stop if Play's
   full batch includes any other change.
3. Use **Approve rollout** in the current inbox. The guard rechecks branch
   and environment protections. The decision covers one run and attempt,
   commit range, version, build, purchase setting, localizations and all
   three artifacts. A stale card, an earlier retry or a workflow report
   cannot approve it. A paused rollout needs a fresh resume decision.
4. Confirm the saved decision. In managed mode, **Play Console action needed**
   means Google is still holding the release. A fresh check of the held pair
   prompts one follow-up alert, even if you marked the approval as seen.
   In Publishing overview, recheck the complete batch and publish only that
   reviewed build and its approved listing changes. Stop on any other change.
5. After Play reports publication, the inbox approval path still needs Peter
   to unlock the GitHub `release` environment. That job verifies the exact
   production rollout before requesting Apple distribution. Web follows
   both public stores. The [one-approval flow](#one-approval-before-apple-review)
   uses a separate publisher and skips both manual steps.
   If a store withdraws approval, investigate before continuing. Never
   publish a different build to clear a mismatch.

Commission this policy between candidates. An in-flight release under an
older guard has no rollout decision and cannot proceed directly to public
writes. A previously completed, verified web artifact remains resolvable.

Vercel verifies the SHA-256 digest of every served file together, excluding
the metadata that contains the digest. After promotion the workflow downloads
the public entry page, bootstrap script, JavaScript and Wasm bundles, module,
version, join configuration and both app-link files. It checks their combined
digest against the original build manifest and verifies each response type.
A stale or mixed deployment blocks the public record even if the metadata already shows the new version.

Apple and Google have separate review and regional propagation times.
This ordering minimizes the time between public versions while preserving
a stop before the second submission. Users may still have different versions.
Keep features behind compatible server and client gates through propagation.
The Play binary comes from the internal track unchanged, including its
rating-prompt setting.

### If Play went live before rollout approval

Leave Play alone. In the Guard approval flow, run a fresh protected
Production check for the active candidate. The job must verify a complete
Play rollout of the exact build, the approved store text, Apple's manual
hold and the previous public iOS version. Guard also requires a recorded
Play hold after the approved submission. The reader alone cannot do this.

The owner reviews **Approve Apple and web** in Guard. This decision covers
only the matching candidate and artifacts. A new protected run checks both
stores again before releasing Apple. It promotes the staged web build only
after both public versions match. No further Play write is needed.
Stop on a partial rollout, changed notes, a stale check or a different
build. Keep the existing approval route throughout recovery. The GitHub
rollout controller does not accept a replacement inbox approval.

### Use one GitHub decision for rollout

This is an opt-in change between candidates. Leave
`GITHUB_ROLLOUT_CONTROLLER` unset for an existing release. With no setting,
continue to use **Approve rollout** above.

1. Complete both held submissions and the Play safety checks described
   above. Leave Managed publishing on. Wait for the alert with the version
   code and source commit. A tap opens the matching GitHub run through the
   signed-in inbox. If the run changed or expired, the link opens the inbox
   without approving anything. Check the diff and the store notes there.
2. Check both holds and the entire Play batch. In GitHub, verify the job
   named **Publish Snacklist VERSION+BUILD (COMMIT)** and review the
   `release` environment once. Decline any other build. Wait for Release
   Guard to confirm the decision and show **Check Play**.
3. Refresh Play Console. Publish only if the entire batch consists of the
   single reviewed production rollout. No other changes may be present.
   Stop if the batch changed. Keep Managed publishing on.
4. The same approved job waits briefly for Play. It checks full production
   availability and the Apple hold again before releasing Apple. It can
   promote the matched web build after both stores serve the exact version.
   An unusually slow handoff can require a fresh protected **reconcile**
   job. Check the current evidence before reviewing that run.

Guard reserves the release and job during the read-only health check.
It pins the release run and attempt, source, baseline, build, purchase
configuration, artifact digests and both locales for each store. The
reservation expires in 20 minutes. GitHub's [review history](https://docs.github.com/en/rest/actions/workflow-runs#get-the-review-history-for-a-workflow-run)
identifies the reviewer and environment. Guard checks for a single
approval by Peter for the exact `release` environment, on attempt one of
the reserved run. It separately checks the signed workflow identity,
job inventory, successful health job, green protected main and unchanged
workflow. Only the server can bind that review to a held build. A job name,
link or comment carries no authority.

If a review expires or is declined, close the old run, inspect both
consoles and use **Recheck held builds**. When both holds remain intact,
a fresh job needs a new review. A recheck cannot replay a store write.
If Play has already published, verify the entire rollout in a fresh
protected job. Never use **Re-run jobs** to approve a different attempt.

Before enabling this path, test the signed workflow and inbox fixtures,
then verify alert delivery, rejection and acceptance against a protected
test with no publishing credentials. Check that wrong builds, moved main,
retries, an expired review and a paused release all fail closed. Keep
the main-only `release` reviewer, self-review protection and bypass
restriction in place. Configure the private guard with
`STORE_REVIEW_WATCH=enabled` and `GITHUB_ROLLOUT_CONTROLLER` set to the
reviewed full main commit that contains the production workflow. The
protected production workflow must match the pinned file. Hold publication
while changing that pin. The separate `store-review` rule cannot approve
a rollout. Remove the rollout setting between candidates to restore the
inbox decision.

## Price monitoring

The [daily store check](PURCHASES.md#monitoring-store-prices) enforces the approved
EUR and US targets. Sampled local prices may move with the store. A
different converted amount is informational. A missing required product,
an unexpected currency or an invalid paid price still fails that check.
The same failure set produces one issue notification until it changes.
The monitor has no store write step and never grants release authority.

The planner freezes `REVENUECAT_PURCHASES` once for both mobile jobs.
The signed-in store comparison in the latest `price-drift.yml` run on main
must have succeeded in the past 36 hours under the current price policy
before a public build enables purchases. This is [paid-launch step 2.4](PAYWALL_RELEASE.md).
Protected main pushes that change the comparison or its runtime refresh
this evidence immediately. A change in the store alone can be checked
with an owner dispatch on main. Release Guard requires
a separate owner decision when the setting changes. An ordinary fix that
keeps the previous setting has no pricing dependency. The check stops
before submission. It cannot interrupt an ongoing rollout between stores.
The server switch and the launch checklist remain separate controls.

## Quality and timing

Use `release:blocker`, `severity:high`, `severity:critical`, `P0` or `P1`
on issues. Closing or relabeling one is an operational decision. Release
requires successful full CI within 36 hours, applicable CodeQL analyses
within eight days, no open high or critical code findings, and no high,
critical or unscored dependencies in either GitHub Dependabot or OSV.
If a recent successful CodeQL scan covers an earlier commit and files
in that language changed, the same job checks again after 10, 20, 30 and
30 seconds. It reads open findings after the scans catch up. A missing,
expired or failed analysis, an API error or a revision outside the checkout
stops the check immediately. The job never retries a store operation.
Only the production reconciliation job requests GitHub's
[read-only Dependabot permission](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax#permissions).
The pinned version of actionlint predates this scope. The repository lint
checks that the job has exactly read access to both sets of alerts.
Deno lockfiles
are audited separately. An absent provider result stops promotion. Compressed
web entry points have independent budgets in `scripts/release/performance.mjs`.
Chromium loads the staged bundle without a server or external requests.
For JS and Wasm separately, three cold contexts must reach both sign-in
buttons without an uncaught error. Median limits are six seconds for first
frame and ten seconds for sign-in.

The second nightly browser shard also signs into a 200-item test list.
For each of Chromium's JS and Wasm builds it checks the median of three
reloads (six seconds maximum) and two separate scroll passes. Each pass
needs at least 30 frame intervals, a mean up to 60 ms, a 95th percentile
up to 120 ms and no pause over 1.5 s. These conservative limits catch
large regressions on shared runners. They cannot establish low-memory
behavior or the frame rate of a particular phone. See [CI.md](CI.md) for
the local command and reports.

A successful deployment run still appears green after a function rollback.
The ops job reads the live [Supabase function inventory](https://supabase.com/docs/reference/api/v1-list-all-functions).
Each publication run compares its digest with the receipt on the exact
deployment attempt that passed the smoke test. Missing functions, changed
authentication settings and older or replaced bundles stop publication.
See [backend recovery](DEPLOY.md#roll-back-edge-functions) to restore it.

If the automatic review preflight lacks this receipt or a recent green
nightly, the failed run stays visible in the inbox. Guard watches for a
new successful Supabase push or scheduled CI run on main. A manual backend
deployment cannot supply a push receipt. A new success wakes a full
preflight, which rechecks the exact backend commit, smoke result, live
inventory and all other gates. A six-hour fallback covers missed updates.
No retry grants access to the stores or changes a publication decision.

Before promotion the protected ops job also checks both Supabase
[security](https://supabase.com/docs/reference/api/v1-get-security-advisors)
and [performance](https://supabase.com/docs/reference/api/v1-get-performance-advisors)
reports. Errors, unavailable checks and unknown responses block the release.
Warnings stay visible as counts in Actions. Check details in the dashboard.
On 19 December 2026 no critical issues were reported. The warnings need
review during the move to list sharing.

- Review grants on [public](https://supabase.com/docs/guides/database/database-linter?lint=0028_anon_security_definer_function_executable)
  and [signed-in](https://supabase.com/docs/guides/database/database-linter?lint=0029_authenticated_security_definer_function_executable)
  definer functions. Preserve intentional invite previews and test membership
  checks inside each function before changing any grants.
- Pin the [function search path](https://supabase.com/docs/guides/database/database-linter?lint=0011_function_search_path_mutable)
  for `detect_due_trips_each` after testing its callers. Review the three feedback
  [RLS policies](https://supabase.com/docs/guides/database/database-linter?lint=0003_auth_rls_initplan)
  for per-row auth lookups.
- [Leaked password protection](https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection)
  was disabled. Reassess it before introducing password login in production.

The private inbox tracks the active build and the last live build. The
30-minute clock starts at the main CI event. It stops once both stores
are live and the production origin independently confirms the exact build.
The public record PR has its own completion timestamp. Subtract an interval
of up to eight minutes only after both stores acknowledge the build and
at least one is reviewing it. A missing submission, a missing worker,
a slow poll or processing after approval counts toward
the target. Timings are estimates based on provider observations.
Queue delays, signing, processing, owner decisions, network outages and
store propagation can exceed the target. Investigate long steps in Actions.
Never skip the safety checks to meet the time target. Zero observed crashes
is conditional on user consent, coverage and reporting delay.

Run `scripts/release/qualify-mac.sh all` from reviewed source on an Apple
silicon Mac with the pinned Flutter SDK, Xcode, iOS 26.2 and a current
simulator runtime, Bundler, JDK 17, Android SDK tools and the API 34 Google APIs
arm64-v8a image. Use `ios` or `android` for one platform. The script creates
disposable devices, saves screenshots and test results under the printed
temporary path and removes the devices. It never registers the laptop as
a GitHub runner. Both platforms launch the debug probe with a loopback
backend and no hosted account. A simulated pause after 90 days must take the
same running app from a required update through retry to sign-in. On
Android the emulator boots at 358 × 732 dp and waits for user unlock and
the installation broadcasts. A single cold launch must show the update
control within 30 seconds of the start command. The probe checks that
Snacklist is stopped before launch and that the same process reaches sign-in.
Android 14's `am start -W` may stop waiting before the first frame. In that
case the job also requires the system event log to show exactly one new
Snacklist process matching the observed PID and exactly one first frame of
MainActivity within the same budget. It never retries the launch or restarts
the timer. The job reports timing and fails on a process restart, crash or
application not responding (ANR) event. These are debug emulator timings.
Native changes and the full nightly suite repeat this on a hosted API 34 x86_64
emulator and an iPhone simulator. The iOS test reuses Runner's compiled
dependencies and builds its UI test project in the evidence directory.
The test revokes Siri access on the disposable simulator before launch and
declines the Siri prompt if SpringBoard still presents it. Dismissing a
system prompt can resume the app and refresh the policy. Only tapping
**Try again** pauses the simulated policy. Production reads the live policy
on both paths. No paid device farm is required.

## When to revisit faster delivery

Keep full store builds as the only mobile publication path for now. As of
19 December 2026 [Shorebird Hobby](https://shorebird.dev/pricing/) includes
5,000 patch installs each month and signed patches. Keyless CI sign-in
requires a paid plan. Its [Flutter asset support](https://docs.shorebird.dev/code-push/assets/)
requires a new base release with Flutter 3.50.2 or newer. This repo pins
3.50.0. Revisit after a tested SDK upgrade if review time repeatedly delays
urgent Dart fixes. Require sign-off on the new signing path, verified patch
rollback, crash attribution by patch and a matching staged web build before
a pilot. Keep store delivery available if the free quota runs out.

CI understands `merge_group`. Native stacks work with the existing
protected trunk. Release Guard can authorize synthetic merge groups of
unrelated PRs once every member still has a valid owner approval for its
reviewed contribution. Direct-on-main approvals survive an update onto a
newer `main` when the PR's own patches are unchanged; a changed
contribution needs a fresh decision. The inbox can approve several open
PRs in one action. **do-not-merge**, owner-only approval and the separate
store publication / rollout decisions stay as they are.

### Reading the merge queue

After approval, the inbox shows PR checks first. **First in queue**
means GitHub is testing the proposed merge against `main`. The time is
for this queue attempt. **Waiting for a Mac** means an iOS job has no
runner yet. **View CI** opens that exact run. A new queue attempt can
have a new commit and run. The inbox confirms a merge only after Guard
records the commit. If GitHub cannot supply details, the decision and
receipt remain available. [CI](CI.md) explains when tests can be reused.

### Restoring GitHub's merge queue

The queue on `main` uses squash, `ALLGREEN`, up to five builds and five
merges, a minimum of one entry, zero minutes of batching delay and a
70-minute check timeout. For a new installation, first deploy the Guard
revision that posts `Snacklist release authorization` on group commits.

1. On the Snacklist GitHub App, grant **Merge queues: Read and write**
   (installation token permission key `merge_queues`). Guard requests
   `merge_queues: read` for membership and inbox position lookups, and
   `merge_queues: write` only when enqueueing an approved PR. Ordinary
   inbox reads and direct PR merges keep working if the permission is not
   granted yet. Redeploy or restart so new installation tokens pick up the
   permission.
2. Deploy the Release Guard revision that includes merge-group
   authorization and batch approval.
3. Confirm the App webhook subscribes to `merge_group` /
   `checks_requested`.
4. Edit the active ruleset that requires `ci-ok` and
   `Snacklist release authorization` on `main` (today
   **Snacklist CI on main**, id `29980917`). Restore the `merge_queue`
   rule above and keep both required checks.
5. In the inbox, select several ready PRs, **Approve selected** once, and
   confirm each enters the queue without another owner click when only
   `main` moved under an unchanged contribution. If a later land changes
   another PR's patches, that PR must show up for review again.

Until step 4 lands, Guard keeps the existing direct merge path for
approved, CI-green PRs. When an approved PR falls behind `main` and its
own contribution is unchanged, Guard calls GitHub's update-branch itself
and waits for CI on the new head — Peter is not asked again. Native stacks
continue to use asynchronous stack merge and are not mixed into the
general merge queue.

## List migration and supported builds

The migration to independent shared lists is a separate rollout. Keep
household clients working while those builds remain supported. An access
policy change always needs review, even during a session with a grant.

1. Expand the schema first. Backfill each list with deterministic membership,
   owner and grandfathered access. Verify old and new clients can read the
   same existing items and retry an offline operation exactly once.
2. Use two users and two lists, one shared and one private. Prove a viewer
   cannot write, a nonmember cannot read or subscribe and revocation also
   takes effect on a reconnect with queued edits. Exercise deep links and
   stale invites. Change the selected list without redirecting the separate
   voice default. MCP must expose only authorized lists.
3. Check list-specific order, images and shared learning, personal
   suggestions and account-scoped Premium. Verify the last owner cannot
   disappear accidentally. Confirm sync, export and recovery across an
   upgrade. Gate destructive cleanup on server evidence of retirement.
4. `site/mobile-releases.mjs` publishes only releases on both stores and web.
   The production mobile app offers the store update in More. A mandatory
   prompt starts after 90 full UTC days following the first newer public
   build. Later releases do not extend the grace period. A network outage,
   invalid response or unsent list edits defer the block. The router and
   local state remain mounted. Web and desktop do not get a mobile prompt.
   The guides and policy use the **site** project at `snacklist.app`.
   When automatic domain assignment is off, a ready production build is
   staged. After the protected record PR merges, verify the site deployment
   for that merge SHA and its changelog and policy. Promote only that deployment
   under the release approval. Verify the public policy's build, version and
   date against the merged record. Leave the domain assignment setting intact.

   For an emergency pause, set `SNACKLIST_PAUSE_UPDATES=1` on the **site**
   project and redeploy the current public site revision. Promote that build
   if staged. Check that `https://snacklist.app/data/mobile-releases.json`
   returns `"paused": true` with the same version history. Retry on the
   affected phone. To resume, remove the variable, repeat the deployment
   and promotion steps and verify that the public policy returns `"paused": false`.
   Builds shipped before this check cannot enforce it. Keep compatibility
   until their traffic and the server-side retirement plan are verified.

## Error signals and the Mac worker

Store a dedicated PostHog personal API key as `POSTHOG_QUERY_API_KEY` in
the GitHub `ops` environment. Limit it to EU project 319492 and
[Query Read](https://posthog.com/docs/api/queries) (`query:read`). Keep
the feature flag writer and source map uploader separate. A missing key
or a denied query blocks publication. To verify a rotation, run
`production.yml` on main and check the health job. This also processes
any approved release waiting in the queue.

The protected ops job queries EU PostHog every half hour and ahead of each
candidate check. It sends an issue UUID, app version with build, platform,
event count, total and non-internal counts of affected users, latest
occurrence time and optional diagnostic hints (a Dart basename, line number
and allowlisted category). An unresolved unhandled client exception on the
candidate in the last day blocks publication, even from a tester. If someone
deliberately sent a test error from More, confirm it before resolving the
report. Unknown builds cannot create jobs. Inspect reports as
untrusted data. Confirming **Resolve** can unblock publication. It cancels the queued repair
and revokes automatic merge permission for that report. A more recent
occurrence or an increase in the crash or affected user count reopens it,
even when the total has stayed flat across the sliding window.

After GitHub environment review, a regular Production check needs a crash
report less than two minutes old to leave room for the 18-minute job.
When needed, Guard dispatches one `snacklist-refresh-health` event. Only
the `ops` reader runs. It sends fresh aggregate counts without selecting
a candidate, reading stores or opening another publisher review. The
waiting job checks for up to two minutes and stops if the release changes,
an exception is open or the report never arrives. Guard still checks the
20-minute limit before every publication decision. The separate named
GitHub rollout approval keeps its original expiry.

Under **Authorize automatic fixes**, choose the exact feature file and
**My Mac** for a known issue. Confirm the file independently. The scope lasts
90 days. Two distinct non-internal users must still be affected both when
queuing the job and when the worker claims it. The queue permits one
attempt per issue and build and at most one per day. Jobs wait up to 24 hours
for a worker. After sleep, the worker requires a matching observation in
the latest health report, at most an hour old. Unclaimed jobs expire to
manual review.
**Stop automatic fixes** revokes its outstanding grants.

To install from a reviewed checkout on an Apple Silicon Mac, use Node 24+,
`~/.local/bin/codex` signed in with ChatGPT, `/opt/homebrew/bin/gitleaks` and
the SDK pinned in `.fvmrc` under `~/fvm/versions`.
Run `scripts/release/install-mac-worker.sh --prepare`. Pair the printed public
key under **Crash repair workers** in the owner inbox. A new pairing can
take up to a minute to appear on a warm server. Each claim rechecks the
current registration, so revocation takes effect immediately on the next
request. The private key stays
in `~/.snacklist-worker/identity.pem` with mode 0600. Then run
`scripts/release/install-mac-worker.sh --enable`. This checks the signed
connection without claiming a job and starts a per-user launch agent.
`--status` verifies the connection and running process. `--stop` removes the
agent from login and stops it. Remove the worker in the inbox to revoke
access, including existing grants. Renew the pairing after 90 days. To upgrade
the installed code, repeat prepare and enable with the existing key.

The service runs from `~/Library/Application Support/SnacklistRelease`, polls
every four minutes while awake, backs off on errors and logs status changes
only. A paired Mac gets one file from main. A read-only ephemeral Codex
session receives that file and typed diagnostic hints. No issue UUID, report
text, message, email or credentials go into the prompt. Shell, web search,
hooks, plugins and apps stay disabled. This uses the owner's existing Codex
allowance. The worker has no GitHub token, store key or access to approve
jobs. The installed service never runs the proposed code on the Mac.

A proposal edits one unique source fragment and adds a standalone regression
test. The worker uses the pinned Dart formatter on standard input, checks
that changes stay in scope and scans for secrets. The App rechecks scope and the base SHA,
constructs both paths and opens the PR. A change to the author, base, head
or PR text invalidates the grant. Hosted CI must see the test fail against
the base and pass on the repair. A failed repair or record PR sends one
alert per revision until recovery. Ordinary reviews and publication checks
still apply. A decline, failed validation or a 30-minute claim timeout returns
the issue to manual review. A human can always submit a separately reviewed
repair.

## Continue work after a guard merge

A linked PR can merge and settle its T3 thread between the approval and
the next CI update. Keep the usual T3 watch for reviews and checks. When
there is follow-up work, the agent on the paired Mac also runs
`scripts/release/after-merge.sh register <PR>` after linking the PR and
pushing its final revision. Run it from that layer's branch in its T3
worktree. Repeat after any rewrite. Run `scripts/release/after-merge.sh cancel <PR>`
in the same thread if the work is finished or cancelled.

The installed helper uses `~/.t3/bin/t3` to check the thread and its linked
Snacklist PR without reading messages. It keeps the destination, checkout
and exact head in the Mac's private `SnacklistRelease/handoffs` directory
for up to seven days. The guard returns recent merge receipts on the
existing paired worker connection, including when browser alerts are on.
Each confirmed stack layer gets its own receipt. A close, a successful
check, an approval alone or a merge outside the guard cannot trigger it.

On the next normal worker check, the Mac verifies the local route again
and sends a fixed update containing only the PR number and two commit IDs.
It removes the registration after T3 accepts the message. An offline Mac,
a busy or snoozed thread or a T3 outage can delay delivery. The worker
retries on subsequent checks until expiry. A lost acknowledgement can cause
redelivery. Always check GitHub and whether the follow-up is still pending.
This never grants permission to approve a PR, lift a hold or publish.

## GitHub protection checks

The independent guard reads [effective branch rules](https://docs.github.com/en/rest/repos/rules#get-rules-for-a-branch),
[environments](https://docs.github.com/en/rest/deployments/environments#get-an-environment)
and [deployment branch policies](https://docs.github.com/en/rest/deployments/branch-policies#list-deployment-branch-policies)
before approving a merge or advancing publication. A missing or unreadable
policy stops the operation. The periodic check reports a changed policy once
in the inbox. Marking it seen cannot resume work. Restore the settings, then
confirm `/api/health` is ready.

- Keep `main` as the default. Require a PR, strict `ci-ok` from GitHub Actions
  (15368) and `Snacklist release authorization` from the GitHub App (6298472).
- Both `main` and `release` prohibit deletion and force pushes. Require `ci-ok`
  from GitHub Actions on `release` and restrict updates there.
- The `ops`, `internal` and `release` environments each allow only the
  `main` branch and disable administrator bypass. The guard checks their
  immutable IDs. The `release` environment must also keep Peter as its sole
  required reviewer with self-review prevention enabled.
- Use an administrator account to verify the bypass lists separately.
  The guard checks the effective rules with read access. Only the GitHub
  App may bypass the `release` branch update restriction. Keep the CI,
  PR and history protections free of bypasses. Keep the development bot
  below administrator and require workflow approval for all external contributors.
- Before a private state write, the guard checks the repository ID,
  private visibility and default branch. Restore access before retrying.
  Never create a public copy of the state to troubleshoot it.

## Commissioning and recovery

### Test the empty review environment

Run this between releases, after the previous build is live and recorded.
Keep the guard in `gate` mode and the internal build pin on hold. Leave
`STORE_REVIEW_CONTROLLER`, `GITHUB_ROLLOUT_CONTROLLER` and
`STORE_REVIEW_WATCH` unset. Confirm that
`store-review` has no secrets or variables, allows only protected `main`
and has no administrator bypass. Verify the only custom rule is the
installed Release Guard App. Keep the required owner review on `release`.

1. Check recent CI and the exact main commit. In the standalone guard
   project set the production-only `STORE_REVIEW_PROBE` value to
   `<full main SHA>:<environment ID>:<rule ID>:<current Unix time in milliseconds>`.
   Deploy only the reviewed guard. The value expires in 30 minutes.
2. From Peter's account, dispatch `review-gate.yml` on main with
   `outcome=reject`. Confirm the App rejected the deployment before any step
   ran. A timeout, cancellation or unrelated failure is inconclusive.
3. Use a fresh dispatch with `outcome=approve`. Confirm the same App admitted
   the one job and its single check passed. The pinned file cannot check
   out code, request an OIDC token, read secrets or publish anything.
4. Remove the probe setting and redeploy in `gate` mode. Recheck the empty
   environment and the reviewer on `release`. If a webhook fails, cancel
   only the test run and inspect the delivery. Keep store credentials out
   of the environment until a separate decision to enable submissions.

The test exercises the signed webhook and GitHub's custom rule callback.
It does not authorize the Production workflow, a store submission or a rollout.

### One internal candidate during a freeze

1. Confirm the scope, the green `main` tip, the current workflows and
   the absence of a competing upload. Leave the Release workflow disabled.
   Keep the guard in `gate` mode and all other holds in place.
2. In the main-only `internal` environment, set `INTERNAL_BUILD_PIN` to
   `validate:<full SHA>:<next Release run number>` for a signing rehearsal
   or `upload:<full SHA>:<next Release run number>` for an explicitly
   authorized internal upload. Use the workflow run number, not its database
   ID. The pin accepts one owner dispatch of both platforms, attempt one.
   A push, a weekly run, a different operation and a rerun all fail closed.
3. Temporarily enable Release. Dispatch on main from Peter's account with
   `platform=both` and the matching `upload` value. Confirm that the
   intended run has started jobs before disabling Release again. Leave
   the one-run pin in place until the run finishes. Each platform job,
   including the separate Play upload, rechecks it when the job starts.
4. Restore `INTERNAL_BUILD_PIN=hold` when the run finishes. On an error
   or stop request, restore both holds immediately and check any running
   upload. The pin cannot stop a job that already read it. A consumed
   run number needs a fresh decision.
5. Verify the plan, signed builds and, for an upload, TestFlight processing,
   Play internal, staged web and the queued receipt. Keep publication on
   hold. Once the general internal freeze is lifted, set
   `INTERNAL_BUILD_PIN=automatic` before enabling Release. A missing
   setting blocks builds. Public approval rules stay in force.

Disabling a workflow immediately after dispatch can leave a run listed
as queued with no jobs. Check jobs, approvals and provider receipts before
any retry. If GitHub rejects cancellation and force cancellation with HTTP
409, [follow GitHub's troubleshooting guidance](https://docs.github.com/en/actions/how-tos/troubleshoot-workflows).
Keep the stalled run on hold. Obtain explicit owner authorization before
replacing a run that might still start.

### Provider and guard setup

The Play publisher uses the immutable `release` environment subject as its
only federation binding. The Google provider condition is tracked in
`scripts/release/play-identity.cel`. Verify an exact match on project
`family-groceries-ci`, pool `github`, provider `family-groceries` before
enabling publication and whenever a workflow moves. It requires the protected
main ref and GitHub-hosted jobs. Only the listed four workflows, events and
numeric identities can exchange a token. A manual privileged workflow can
be rerun only by its original operator. Verify changes with a read-only
`play-listing.yml` preflight on main.

Release Guard deploys from Git on protected `main` through Vercel.
Once the Git configuration lands on `main`, configure `snacklist-release-guard`
in this order.

1. Keep Git disconnected. Set the project-level `previewDeploymentsDisabled: true`
   on `snacklist-release-guard` only, and verify that the project reports
   `true`. This is the required control against Guard preview deployments:
   a branch's `ignoreCommand` can override the dashboard **Ignored Build
   Step**, including on older branches. Do not connect Git unless verification
   succeeds. Leave the prototype project able to create previews.
2. Scope all seven Guard variables to **Production** only and keep Git fork
   protection on.
3. Connect Git to `trost-systems/snacklist` with Root Directory
   `ops/release-guard`, Production Branch `main` and **Include files outside
   the root directory in the Build Step** enabled.

Keep `git.deploymentEnabled` and `ignoreCommand` in Guard's `vercel.json` as
additional safeguards. A branch's `ignoreCommand` can override the dashboard
step. Direct deploys are disabled.
For settings changes, redeploy the reviewed `main` revision in Vercel.
After each deployment, [check production health](DEPLOY.md#release-guard)
and confirm `/api/health` reports `ready: true` and the intended mode.

Keep the GitHub App installation limited to the public project
and the private state repository. The latter must stay private with Actions
disabled. Changes use the previous blob SHA for concurrency. Private Git
history retains the audit trail after older closed entries are compacted.

- `GUARD_MODE=gate` runs the PR checks, decisions and qualification while
  public store and web writes stay disabled. `ship` additionally permits
  an approved release to advance. Redeploy after changing mode. The first
  public release through the guard requires Peter's explicit approval.
- `ship` still runs the first candidate through a read-only preflight.
  The protected workflow must bring recent build-specific crash coverage,
  a successful quality check, the exact TestFlight build and AAB digest,
  both live builds and a new unsubmitted candidate. The historical ledger
  gap can be backfilled only if Apple and Play confirm 1.0.4 build 1701.
  Verify the App check on a current PR and pair alerts. Peter must approve
  that first candidate separately. Automatic publication remains locked
  until the first public record has actually landed. Retire the repository
  Supabase token after the first successful deploy using the `ops` token.
- Use **Pause release** in the inbox to stop future grants for that build.
  Newer candidates queue behind it. Check both store consoles before using
  **Resume release**. A grant already issued can still finish.
- To freeze all public releases, select `gate` and redeploy. Cancel any already-running
  write job and check provider state. A store submission can continue
  independently. For a missing acknowledgement, inspect both providers
  before approving a retry. The original phase and identity are preserved.
- For a failed preflight, fix the provider or push a reviewed correction.
  `gh workflow run production.yml --ref main` asks for a fresh observation.
  It grants no permission. A stale manifest requires a new green build.
- For web recovery use Vercel Instant Rollback on `family-groceries`, verify
  the production domain, then undo the rollback once a corrected candidate
  is ready. Never force-push `release`. Keep additive migrations in place,
  roll functions back using [DEPLOY.md](DEPLOY.md), disable affected feature
  flags where safe and ship a new mobile build for store regressions.
- A missing inbox, invalid OIDC identity or unavailable private repository
  must leave the required check in place. Restore the service and its
  installation. Check `/api/health` and verify a current check from GitHub
  App ID 6298472. Never substitute a status with the same name.
