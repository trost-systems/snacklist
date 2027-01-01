# When to ask Snacklist PM

**Proposal pending PM approval.** Peter approved separating PM and Legal
decisions (GS2) on January 1, 2027. The rule below still needs PM approval.
This document and the report do not change CI, merging or the Legal gate.
Legal's conditions, including any PM check and green `ci-ok`, still apply
until Legal and PM approve changes.

| What changed? | Ask PM? |
| --- | --- |
| A new or changed product decision, or a change a shopper would notice in behaviour, flow, defaults or experience | Yes |
| User-facing wording or a promise to shoppers | Yes |
| Commercial positioning, how prices appear or onboarding | Yes |
| Someone must judge whether the result delivers the intended product outcome | Yes |
| Implementation within an approved decision or specification, with approved behaviour and public claims unchanged | No |
| A visual restoration that preserves approved behaviour and meaning | No, once code review verifies the restoration |
| Unsure which row fits | Ask PM |

Implementation-only work can include internal CI, build and release tools,
dependency bumps, tests and fixtures, review tools, internal docs and
refactoring with no visible effect.

PM can approve related product decisions together. Later implementation
PRs can link to that decision. An earlier PM OK stops applying when scope,
copy, screenshots or behaviour change. A clean rebase with the same patch
identity keeps the OK.

Ordinary wording, settings, defaults and user-facing behaviour within
approved Legal boundaries could later need PM alone. This is a candidate
for future agreement with Legal.

## Examples under the proposal

| PR | Review |
| --- | --- |
| #1035 transparent backdrop | No PM once code review verifies the restoration |
| #1010, #1017, #1009 internal CI and release tooling | No PM |
| #1033 collapsed lists setting | PM |
| #1030 onboarding question | PM and Legal |
| #1036 consent screen | PM and Legal |
| #1037 Legal classifier | No PM |

## Report only

Run `node scripts/release/pm-check.mjs --base origin/main --head HEAD --json`
with an optional `--pr N`. The CLI reports the rule for each file changed
since the merge base and one overall `pm` verdict for the PR.

- Any product path makes the verdict `pm_required`, even alongside uncertain
  files. This includes #1035 because a path cannot verify a restoration.
- Every file under `app/test/**` or `app/test_driver/**` counts as `pm_uncertain` because even an
  ordinary test can supply public screenshots. Ask PM if the verdict is uncertain.
- Only a nonempty diff made up entirely of internal files gets `pm_not_required`.
  Unknown paths and unreadable or empty diffs leave the verdict uncertain
  unless a product path is established.

The internal allowlist in `scripts/release/pm-check.mjs` uses exact file
paths, including 13 named internal docs. No directory grants an exemption.
A new or unlisted path is `pm_uncertain` unless a product rule applies.

Text that automation posts to GitHub needs a look. Files that write or
forward check titles, check summaries, commit statuses, issue or PR comments,
or Actions summaries are `pm_uncertain`. For example, #1010 is internal CI
work under the proposal, but its workflow invokes an Actions summary writer.

No result grants approval or decides Legal review.

Run the tests with `node --test scripts/release/pm-check.test.mjs`.
