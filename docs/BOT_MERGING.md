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
   `/workspace/snacklist/legal-copy-review-paths.md` with only the three
   exceptions below. If a change is unclear, ask Legal.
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

## When a diff can pass without Legal

Start with `ask_legal`. Every change in every file must fit one of the
three exceptions below. The checker compares the complete files at the
merge base and the proposed head. A single unexplained edit sends the
whole PR to Legal.

**A. A newer version of an existing dependency.** Only package versions
and their corresponding registry URLs, integrity values or hashes may
change. The package list, sources and all licence fields must stay the
same. For example, #1021 updated `ws` from 8.23.3 to 8.23.4 along with its
npm tarball URL and integrity value. The checker recognises npm manifests
and locks with a `packages` map, Deno imports and locks, Pub manifests and
locks, `Gemfile.lock` and Swift `Package.resolved`. It checks recorded
licences offline. It cannot verify licences absent from those files.

**B. A new ref for the same GitHub Action.** In `.github/workflows/*.yml`,
an existing `uses:` step may change the commit SHA or numeric version tag
after `@` and its optional version comment. The owner, repository, action
path and step position must stay the same. The separate CI rule requiring
full commit SHAs still applies.

**C. Plain comments or whitespace in code or CI.** Both removed and added
comments must be free of URLs, email addresses, ©, “licen”, “privacy”,
prices and currencies. Public-domain dedications and permission notices
also require review. The checker accepts simple standalone comments and
unambiguous spacing. It limits shell, Python, Ruby and CI edits to header
comments and blank lines, where it can distinguish them from data.
Docs, public copy, translations, store listings, legal and policy files,
and release notes never get this exception.

Changes to test logic, fixtures, CI settings, scripts and documentation
require review. So do new or deleted files, moves, mode changes, unsupported
formats and anything the checker cannot verify. Keep the manual checks
above even when the file check passes.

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
