# Bot merging: Legal gate

This runbook covers the Legal conditions for delegated merging. It does not
itself grant delegation or replace Peter's existing release permissions.
The product check by PM and all required CI and release checks still apply.

## Codex PR review

The external bot requests Codex reviews. No workflow in this repository
starts a Codex PR review. Request one review when the PR is ready, then
request another only if the diff against its base has changed since review.
Compare the actual patch, including conflict resolutions. A new SHA alone,
an unchanged rebase, a CI retry or a label or description edit does not
need another code review.

Still check the current head, approvals, holds and PR text before merging.
This review policy never transfers a signature or approval to a new SHA.

## Before every merge

1. Run the classifier from a trusted checkout of protected main, using that
   checkout's policy and script, against the exact PR head and merge base:

   ```sh
   node scripts/release/legal-check.mjs --base origin/main --head <head-sha> --json --hash-table
   ```

   Check every layer of a stack separately and rerun immediately before merge.
   Never take the classifier or path inventory from the PR under review.
   Exit 0 means no Legal review was identified by this file-diff check;
   exit 2 means ask Legal. An error, unreadable or binary content, incomplete
   file list, missing patch, or any other uncertainty also means ask Legal.
   Without `--head`, the command checks the local working tree, including
   untracked files; use a committed exact head for an actual merge.
2. Apply the path inventory and section 4 of
   `/workspace/snacklist/legal-copy-review-paths.md` with the file exceptions
   below. This covers copy, policy, pricing, store listings, analytics and
   personal data, as well as filenames, hardcoded strings and lint
   suppressions, localization keys and defaults, holds and flags, backend
   and permission changes, dependencies, data collection, processors and
   logging. If the script cannot establish a safe result, ask Legal.
3. Independently inspect the PR description and public `## Changelog` for
   price, privacy, brand or data claims. Ask Legal before merging such claims.
   Recheck the description and labels immediately before merge: hold
   `do-not-merge`, `legal-go` and legal/copy-review labels. Hold `legal/` and
   `hold-flip/` branches and PRs with unresolved Legal conditions or NO-GO,
   including those in `/workspace/snacklist/open-legal-asks.txt` and reviews.
   These inputs can change without a commit and are not classified by the script.
4. For a gated PR, obtain Legal GO and PM GO where applicable; no per-PR
   approval from Peter is required. Merge only the approved head, or a clean
   carry-over confirmed by `/workspace/legal/bin/rebase-check.sh`. Include all
   changed paths, hashes and patch IDs in the Legal ask, including deletions,
   tests and both names of renames. Verify the exact head, Legal/PM approvals,
   holds and CI again at merge time.

The hash table records the current content hash, or the base content hash for
a deletion. A missing hash or patch ID must be investigated with Legal; a
rename or mode-only change may have no patch ID. For a local working tree, the whole patch ID includes untracked files; use the
committed exact head for an approval or carry-over check.

## File exceptions

The classifier checks each file separately. One gated file requires Legal GO
for the whole PR. These exceptions take precedence over broad path matches.

- **Dependency bumps.** Compare both complete snapshots of `package.json`,
  npm locks with a `packages` map, `pubspec.yaml` or `pubspec.lock`. Allow only
  numeric upgrades of existing direct or transitive dependencies and their
  matching registry URLs and hashes. This includes Widgetbook refreshing the
  local app version with the same relative path and build suffix. The same
  rule applies to authentication, analytics, privacy and purchase SDKs.
  All recorded licence fields must stay unchanged. The check relies on the
  diff when a licence is absent and does not download packages. New or
  removed dependencies, source or licence changes and unsupported formats
  require review.
- **Dependencies in CI, tools and tests.** Check scripts and test code for
  new third-party imports, downloads and installs even when no manifest
  changes. Compare imports and command targets on both sides of the diff.
  Adding or replacing a package through `go run`, `go get`, `npx` or similar
  commands requires review. Local Go targets such as `go run ./...` and
  `go run main.go` can pass, as can changes to a Playwright worker count
  or a test name. Read options and their values before the subcommand, as
  in `apt-get -o Acquire::Retries=5 install`. If a package manager or runner
  option makes the target unclear, compare the whole command. Require
  review for edits to a backslash continuation or the line it introduces.
  The diff can show a new Docker image without the `docker run` line.
  Compare the complete installer command, including browser and Android
  SDK packages. Review Gradle scripts and scripts with variable package
  targets in full. An unchanged runner can install a different component.
  Relative imports, recognised standard libraries and existing dependencies
  can pass.
  The classifier checks npm, Deno and Pub declarations in the protected
  checkout and recognises existing imports such as NumPy in social tools.
  Ask Legal when the source is unclear. Restoring a locked tree with
  `npm ci` can pass.
- **Tests.** Recognised test code and fixtures can mention purchases, consent,
  analytics and personal data in assertions. Licence notices still require
  review in tests and fixtures. Public capture inputs require
  review in full, including `market_listing_test.dart`,
  `market_site_screenshot_test.dart`, their shared artwork fixtures, the
  paywall and video drivers, and the `store-screenshots*`, `demo-*` and
  `solo-long-list` scenarios.
- **Action pins.** In any workflow or composite action, a file can change
  just the full commit SHAs of existing `uses:` steps and their numeric
  version comments. Each step must keep its position, indentation and
  action path. A new action, a different source or a move requires review.
- **CI.** Other routine edits can pass in the `ci`, `e2e`, `add-sheet-timing`,
  `native-recovery`, `retailers-verify` and `widgetbook` workflows, known CI
  actions, Actionlint, Dependabot and CI scripts. Operational workflows
  require review for any change beyond pins. An actor check alone can
  change who grants Premium. Review new container images.
- **Checks.** In `scripts/lint.sh`, review edits to the brand, store listing
  and auth template checks. Code review covers routine changes to the CI
  wrapper that runs the lint script. The changelog and web production gates
  require review in full, as does `scripts/lib.sh`, which keeps CI builds
  off live analytics.
- **Tools.** Internal scripts, test infrastructure in `e2e/`, analysis and
  mutation tools in `tool/` and the marketing tools identified in
  `scripts/release/legal-paths.mjs` can pass, including screenshot comparisons,
  audio checks and video reports. Check their changes for protected content
  and dependencies, even in test runners. Rewording a static error message
  in a release script can pass. Review entire files that supply, render
  or verify marketing copy, including social dialogue, video captions,
  review reel labels, store artwork and listing exports. An array index alone
  can change a displayed claim.
- **Internal documentation.** Only `docs/CI.md` and `docs/DEPLOY.md` can
  pass as engineering notes. Even there, review changes to Legal holds,
  privacy, data collection or retention, licences, listings, pricing and
  purchases, including deletions.
  Review other documents in full. This protects the store privacy checklist
  in `docs/RELEASE.md` and licence checks in `docs/RELEASE_AUTOMATION.md`
  even when the changed lines alone say little about the requirement.

Review the single-PR and stack merge controls in `scripts/merge-pr.sh` and
`scripts/release/stack.mjs`. Removing a refusal can defeat a hold even if
the label check stays intact. A `legal-go` label cannot override
`do-not-merge`. CI may read hold labels to decide which jobs to run.

Review scripts that enforce store publication, pricing, purchases, dependency
licences, analytics, backend access or web privacy in full. For example, an
early return in `scripts/release/quality.mjs` can skip the store price check
without mentioning prices. Live API and MCP probes can read credentials
and response bodies. Review changes to these probes, shell tracing and
commands that print secrets or dump the environment in CI or tooling.

For CI and tools, check both added and removed lines for public text, store
listings, release notes, paywalls, prices, purchases, privacy, data handling,
analytics, TLS settings and other section 4 triggers. When adding a public
capture, include any new test inputs in the classifier. Ask Legal if a
script supplies public text or its effects are unclear.

Legal documents, this runbook, `scripts/release/legal-check.mjs`,
`scripts/release/legal-paths.mjs`, licences and third-party assets remain
gated. Renames, copies, submodules and unclassified files require review.

## Existing release conditions

Existing Legal GO conditions remain in force. Follow release order and all
pre-sale checks: #988 must be live before #987, then `mcp_lists`. Observe the
monthly plan order and R2-S1. Keep `mcp_lists_stores` absent or off. Respect
all `do-not-merge` holds until their owners explicitly clear them. Check the
actual GO and current production state rather than treating this list as a
replacement for them.

Before each store release, inspect the combined public release notes for
price, privacy, brand or data-use claims and send those claims to Legal for
review. PR descriptions can change independently of the approved commit.

## Changes outside a PR

Get Legal GO before changing flags or switches that expose held copy,
personal data, AI integrations or paid offers. This includes remote flags,
`app_switches`, hosting settings and build defines. The same applies to
manual production SQL or configuration with those effects. A repository
classifier cannot observe these changes.

Get Legal GO before publishing changes in store or service consoles to store
listings, privacy labels, age ratings, prices, paywalls or hosted emails.
Include hosted auth emails and templates, and external assistant directories.
Record the approval and the actual change alongside the release record.

## Authority and security

Get Legal GO before narrowing the gate or its path and trigger policy. Signatures,
acceptance of agreements and points requiring a lawyer remain with Peter.

For GDPR Article 32(1), scope bot credentials as narrowly as the setup allows;
keep them out of chat and git. Document their owner, revocation procedure and
rollback procedure, and keep both procedures usable. Review access after a
role change or incident.
