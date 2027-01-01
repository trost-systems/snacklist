# When to ask Snacklist PM

**PM approved this table on January 1, 2027. Legal's part is still pending.**
Peter approved separating PM and Legal decisions (GS2) that day. This
report runs outside CI, merge automation and required checks. Legal
protects changes to this document independently.
Existing Legal conditions, including any PM check and green `ci-ok`, still apply.

| What changed? | Ask PM? |
| --- | --- |
| A new or changed product decision, or a change a shopper would notice in behaviour, flow, defaults or experience | Yes |
| User-facing wording or a promise to shoppers | Yes |
| Commercial positioning, how prices appear or onboarding | Yes |
| Anything touching Premium, the paywall, gating, entitlements or purchase/restore flows | Yes |
| Any feature-flag default or full-rollout change in `releases/flags.json` | Yes |
| Release notes, changelog lines and store text, except a `fixed` changelog line for a P3 visual restoration | Yes |
| Someone must judge whether the result delivers the intended product outcome | Yes |
| Implementation within an approved decision or specification, with approved behaviour and public claims unchanged | No |
| A visual restoration that preserves approved behaviour and meaning | No, once verified with P3 goldens |
| Unsure which row fits | Ask PM |

**P1–P2.** Ask PM about changes to what shoppers see or get, including
changes caused by dependency bumps or infrastructure. Implementation-only
CI, dependency, infrastructure, test and review-tooling PRs need no PM check.

**P3.** A visual restoration that preserves approved behaviour and meaning
needs no PM check once reviewers verify before/after goldens against the
previously approved commit. Its `fixed` changelog line also needs no PM check.
After merging, send PM an FYI with `priority: false` and the PR link.

**P4.** From the product side, PM alone can review ordinary wording, settings,
defaults and behaviour within boundaries Legal has approved. Prices, renewals,
AI involvement, data use, tracking, brand names and legal pages always also
go to Legal. Only Legal can decide to step out.

**P5.** PM writes copy only from the writers' guide
(`.cursor/skills/verify-snacklist/features/FEATURES-FOR-WRITERS.md`).
Update an existing entry in the same PR only if an approved claim, “never
claim” line, published label or availability condition becomes wrong. Also
add a feature to the guide in the PR that turns it on for everyone.

**P6.** Batch editorial and “last verified” guide updates monthly or with
each store release, whichever comes first.

**P7.** PM can approve related product decisions once. Each implementation
PR links the decision and stays within it. Take anything beyond it back to PM.

**P8.** Any change to scope, copy, screenshots, behaviour, flag defaults,
gating or rollout cancels a PM OK. This includes wording changes Legal asks
for after PM approval. A clean rebase with the same patch identity keeps the OK.

## Examples

| PR | Review |
| --- | --- |
| #1035 transparent backdrop | No PM once verified with P3 goldens |
| #1010, #1017, #1009 internal CI and release tooling | No PM |
| #1033 collapsed lists setting | PM |
| #1030 onboarding question | PM and Legal |
| #1036 consent screen | PM and Legal |
| #1037 Legal classifier | No PM |

## Report only

On January 1, 2027, Snacklist PM approved `scripts/release/pm-check.mjs` as
merged in #1038 (`e9c4f765`), and it stays report-only until the two-week review.

**P9.** Keep the checker report-only. After two weeks of reports, send PM a
summary listing each case where the checker and PM disagreed, then decide
whether the checker should gate anything.

Run `node scripts/release/pm-check.mjs --base origin/main --head HEAD --json`
with an optional `--pr N`. The CLI reports the rule for each file changed
since the merge base and one overall `pm` verdict for the PR.

For L11 the operator appends each one-line report to
`$HOME/.local/state/snacklist/pm-check.jsonl` outside the checkout.
Create the directory once with `mkdir -p "$HOME/.local/state/snacklist"`.
For each PR run

```sh
node scripts/release/pm-check.mjs --pr "$PR" --base origin/main --head "$HEAD_SHA" --json |
  tee -a "$HOME/.local/state/snacklist/pm-check.jsonl"
```

Verify the saved `record` contains the PR number (`pr`), resolved commit
actually checked (`head`), `verdict` and `complete: true`. Missing `--pr`
gives `pr: null`. A missing number or a failed diff leaves an incomplete
record. Rerun with the exact PR and head. The checker only prints JSON.
It writes no files and performs no merge, push, label change or gating.

- Any product path makes the verdict `pm_required`, even alongside uncertain
  files. This includes #1035 and P3 `fixed` lines because paths cannot
  verify before/after goldens.
- For `releases/flags.json`, the checker compares the merge base and head.
  Default or rollout changes and unreadable versions require PM. Note-only
  edits remain uncertain.
- Other files under `app/test/**` or `app/test_driver/**` count as `pm_uncertain` because even an
  ordinary test can supply public screenshots. Ask PM if the verdict is uncertain.
- Only a nonempty diff made up entirely of internal files gets `pm_not_required`.
  Unknown paths and unreadable or empty diffs leave the verdict uncertain
  unless a product path is established.

Changes to `docs/FOCUS.md` and `docs/BUSINESS_VALUES.md` are `pm_required`.
Content changes also need Peter's own yes. A typo or broken-link fix needs
only PM's check on the product side.

`docs/RELEASE.md` is internal except for decisions about how to write
release notes or store text and how to decide rollouts or flag defaults.
Those decisions require PM. The checker cannot reliably distinguish them
from routine edits, so it reports every change to this file as
`pm_uncertain` with the reason `releasePolicyUncertain`.

The internal allowlist in `scripts/release/pm-check.mjs` contains 32 exact
paths, including 10 internal docs. `docs/BACKUP.md` and `docs/BOT_MERGING.md`
remain internal for PM. No directory grants an exemption.
A new or unlisted path is `pm_uncertain` unless a product rule applies.

Text that automation posts to GitHub needs a look. Files that write or
forward check titles, check summaries, commit statuses, issue or PR comments,
or Actions summaries are `pm_uncertain`. For example, #1010 is internal CI
work under P2, but its workflow invokes an Actions summary writer.

**`pm_uncertain` means ask PM.** No PM result grants approval or decides
Legal review. Continue to obtain the required PM check. Recording
`pm_not_required` does not satisfy it. Any change to that rule needs
a new Legal ask.

Run the tests with `node --test scripts/release/pm-check.test.mjs`.
