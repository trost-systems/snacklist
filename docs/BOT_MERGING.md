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
   npm ci --prefix site --ignore-scripts --no-audit --no-fund
   node scripts/release/legal-check.mjs --pr <pr-number> --base origin/main --head <head-sha> --json --hash-table
   ```

   The external bot supplies the PR number with `--pr`. In GitHub Actions
   the checker reads the `pull_request` event from `GITHUB_EVENT_PATH` and
   checks `GITHUB_REPOSITORY`. Any supplied number must match the event.
   Give `gh` a read-only `GH_TOKEN` with `pull-requests: read` and
   `contents: read`. Fetch the full history and current base and head.
   Without PR context or an explicit committed head, always ask Legal.

   Check every layer of a stack separately and rerun immediately before merge.
   Never take the classifier or path inventory from the PR under review.
   Exit 0 means no Legal review was identified by this file-diff check;
   exit 2 means ask Legal. An error, unreadable content, binary data outside
   FL-1, an incomplete file list, a missing patch or any other uncertainty
   also means ask Legal.
   Without `--head`, the command checks the local working tree, including
   untracked files; use a committed exact head for an actual merge.
2. Apply the path inventory and section 4 of
   `/workspace/snacklist/legal-copy-review-paths.md` with only the two
   exceptions below and the PNG golden exception for unprotected
   `app/test/**` files. If a change is unclear, ask Legal.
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
a deletion. For verified FL-1 PNGs, the checker reports SHA-256 hashes and
uses `git diff --binary` with `git patch-id --stable` for each change and
the whole PR. A missing hash or patch ID must be investigated with Legal.
For a local working tree, the whole patch ID includes untracked files. Use the
committed exact head for an approval or carry-over check.

## When a diff can pass without Legal

Start with `ask_legal`.

**FL-1. PNG goldens only.** For a same-repository PR targeting `main` with
a confirmed non-Dependabot author, every change must be a regular,
non-executable PNG under `app/test/**`. Check the new file for additions,
the old file for deletions and both versions for edits, renames and copies.
Every path must end in `.png` and use only lowercase ASCII letters, digits,
`_`, `.`, `-` and `/`, with no empty, `.` or `..` segments. Protected paths
(including `app/test/settings/**`) and sensitive matches anywhere in the
path or filename (such as `consent` or `paywall`) always require Legal.
The checker validates non-interlaced 8-bit RGBA PNGs up to 16,777,216 pixels,
including chunk order, checksums and decompressed scanlines. Any other file
or failed check sends the whole PR to Legal.

**Dependabot only.** Both A and B require a verified Dependabot-only
PR in `trost-systems/snacklist`. The checker matches the PR number,
repository, base and head against GitHub and checks the complete local
commit range against the PR commit list and REST count. Missing API data,
empty or truncated lists and any disagreement send the PR to Legal.

The PR author must be `app/dependabot` with `is_bot: true` in `gh pr view`
and `dependabot[bot]` of type `Bot` in REST. Every commit must have that
Dependabot author and GitHub verification with `verified: true` and reason
`valid`. The committer must also be Dependabot or GitHub's signing account.
GitHub signs Dependabot commits as REST committer `web-flow` (type `User`)
with Git committer `GitHub <noreply@github.com>`. Any other committer
or additional commit from a person or another bot sends the PR to Legal.

Every change in a Dependabot PR must fit one of the
two exceptions below. The checker compares the complete files at the
merge base and the proposed head. A single unexplained edit sends the
whole PR to Legal.

**A. An npm patch or minor increase.** Only existing `ws`, `lodash`,
`semver` and `parse5` entries in `package-lock.json` v2 or v3 qualify.
Both entries must record the same nonempty licence, stable three-part
versions, canonical npm tarball URLs for those versions and different
valid integrity digests. For example, #1021 updated `ws` from 8.23.3 to
8.23.4 with MIT recorded on both sides. Its PR and commit author was
`petertrost-bot`, so it now requires Legal. Major changes, downgrades,
aliases and section 4.6 SDKs always require review.

The checker validates both snapshots of the lock and its sibling
`package.json`. It requires plain objects for the lock, package entries
(including the root) and manifest, string names, valid versions when
present and dependency maps of strings. The new version must satisfy
every declaring range in the lock root, parent packages and manifest.
Malformed data, a parallel legacy dependency tree, unsupported ranges
or a missing `semver` parser send the change to Legal.

Only version, resolved URL and integrity may change in upgraded entries.
Matching dependency range edits in the lock root and sibling manifest
may accompany the bump. All other fields and key order must stay intact,
including conditional exports. Standalone manifests, every `deno.lock`
change and all other lock formats require review.

**B. A verified forward GitHub Action update.** In a workflow under
`.github/workflows/`, only an existing step's full 40-hex commit SHA may
change. The owner, repository, action path, job and step position must
stay fixed. Tags, branches, added or removed steps and downgrades require
review. The checker loads the site's pinned js-yaml parser on demand.
Missing dependencies, ambiguous YAML, tabs, empty flow entries and
duplicate keys require review.

SHA strings give no ordering. The trusted checkout must already have the
action's Git history under `refs/legal-actions/<owner>/<repository>`,
populated from the verified upstream branch by the operator. The old
commit must be a strict ancestor of the new one and the new one must be
reachable from that trusted ref. The checker never fetches workflow inputs.
Missing history or an unproven ordering sends the change to Legal.

Under Dependabot rules A and B, changes to test logic, fixtures, CI settings,
scripts and documentation require review. So do new or deleted files, moves,
mode changes, unsupported formats and anything the checker cannot verify.
Keep the manual checks above even when the file check passes.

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
