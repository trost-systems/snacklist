# CI

`.github/workflows/ci.yml` runs for ready PRs, merge groups, main pushes,
nightly on main and on dispatch. Main requires `ci-ok` from GitHub Actions
and `Snacklist release authorization` from the independent GitHub App.
See [Operating Snacklist releases](RELEASE_AUTOMATION.md) for trusted
sessions, review and automatic merges. For a selected browser spec use
`scripts/ci-e2e.sh` (On-demand e2e, below).

The change selector separates database tests, Fastlane metadata and app
tests from browser E2E. `scripts/ci/impact.mjs` narrows a limited set of
plain hint text, comment edits and single local variable renames. A rename
must be the only change in one eligible feature file, start with a local
`final` at the top of a block, use a fresh name and leave every expression
unchanged. Flutter tests and both production web builds still run.
A Dart reverse-import report explains potential impact without discarding
tests based solely on the graph.
Missing history, unsafe edits and unknown combinations keep broad coverage.
Merge groups compare their complete base-to-head range. The nightly run
covers the full stack and both native projects. A reused main result
must match the PR's actual workflow, event, successful conclusion and SHA.

For a single direct PR on `main`, the first queue run can reuse the
expensive jobs from a successful PR run less than 24 hours old. The
`changes` job records the PR number and the actual checkout's two parents
and tree in a `PR range` step. `scripts/ci/queue-reuse.mjs` requires that
range to match the queued tree, its sole parent and the current PR head.
It checks the newest run and every selected job, including each shard.
The queue still runs lint, site, `ci-ok` and Release Guard. Look for
`queue-reuse` in **Select CI gates** to see which PR run supplied the results.

A successful second or third PR attempt qualifies only when every earlier
attempt recorded the same range and GitHub confirmed an unassigned hosted
Mac. Each missing iOS or StoreKit job must have no runner, no steps and the
exact runner shortage annotation. Only those jobs and the failed `ci-ok`
may be missing a pass among the selected jobs. The final attempt must
cover every selected job, including successful iOS and StoreKit test steps
on assigned runners. CI checks again that no newer run replaced it.
Only the first queue entry can use the PR result.

If GitHub removes a group after a hosted Mac shortage and Release Guard
requeues it, CI compares the queue commits directly. The new commit must
have the same sole parent and tree as every earlier entry on that PR's
queue ref. Each run must be a first attempt of this repository's CI
workflow from the past 24 hours. Every earlier run must have failed only
on unassigned `ios` or `ios-storekit` jobs and `ci-ok`. CI checks the exact
GitHub annotations, complete job lists, all selected gates and shards,
and the successful native gate steps on assigned runners. It reads the
queue history again before accepting the result.

The requeue keeps lint (including the new squash message), site, the Mac
offer, `ci-ok` and Release Guard. The Android job records the original
passing run and skips its setup and build. GitHub schedules only the
missing iOS jobs. The verified earlier pass covers just the named job.

We keep the isolated Mac offer even when only one iOS job is missing.
Otherwise that job would depend on the same scarce hosted runners.
If the Mac claims the run, `qualify-mac.sh ios` repeats both gates,
including the one that already passed. The worker signs a single success
only if both pass. Each missing job must verify that signature on Linux
for this merge group, run, attempt and exact commit or pass its own gate
on a hosted Mac. Neither a skipped job nor a successful offer alone
satisfies `ci-ok`.

Another shortage can use the same evidence because CI checks the whole
chain again, starting with the original full run. Each partial run must
identify that Android pass, independently confirm its own shortage and
account for every outstanding iOS job. A skip alone proves nothing.
A test failure, manual cancellation, changed range, stack, stale or
incomplete history, or API error keeps the normal checks for the range.
This adds no automatic retries.

On changes that need Flutter but skip both browser and native jobs, the
four free browser slots run `checks` (localizations, formatting, analysis
and Widgetbook) and three groups of Flutter app tests. Every group uses the
same pinned SDK and enforced lockfile. `scripts/ci/flutter-batch.sh` selects
every third whole test file in Git order. `scripts/flutter-sdk-test.sh`
checks that the combined inventory matches a separate walk of `app/test`
exactly once. `scripts/check-gates.sh` rejects a partial matrix.
The usual local and nightly gates keep one combined run. To reproduce
a failing job, use `FG_FLUTTER_PART=tests-2 scripts/verify.sh --only flutter`
with the job's value (`checks` or `tests-1` through `tests-3`).

## Gates

Each gate is one script in `scripts/gates/`, and `scripts/verify.sh` runs the
same scripts locally, so a local run and CI check the same things.

### Jobs and gates (job 309)

A CI job installs its tools and runs one gate, or several small ones. GitHub
runs at most 20 of the repository's jobs at once, and a job that runs for 20 s
still holds a runner for its setup, so the small gates share jobs:

| Job | Gates | Runs when |
| --- | --- | --- |
| `lint` | `gitleaks`, `changelog` (non-Dependabot PRs and all merge groups), `lint` | always, but a reused `main` push (job 308) |
| `deno` | `functions`, `nexus`, `fg-cli` | `heavy` |
| `site` | `site`, `site-agent` | always, but a reused `main` push |
| `db` | database | `db` |
| `e2e` (4 shards) | browser and sync | `stack` |
| `flutter`, `web-prod` | their own | `app` |
| `emails`, `fastlane`, `android`, `ios`, `ios-storekit` | their own | their own switch |

In a job of several gates each gate is its own step, and a gate after the first
runs `if: ${{ !cancelled() ... }}`: a failed `gitleaks` still lets `lint`
report its findings in the same run. The step's name in the run is
`Run scripts/gates/<gate>.sh`. `scripts/check-gates.sh` (lint gate) fails
unless exactly one ci.yml job runs each gate, once, that job is in `ci-ok`'s
`needs`, and every gate after a job's first has that `if:`. It also refuses a
second gate in a matrix job (the e2e shards would run it four times) and any
`continue-on-error`. `scripts/ci-changes-test.sh` holds the table above, from
job to switch, and fails when a job moves to another switch.
A code PR started 17 jobs before (with `changes` and `ci-ok`), 20 with the
native gates; now 12 and 15 (`docs/done/309.md`).

| Gate | What it checks | Runs locally |
| --- | --- | --- |
| `gitleaks` | No secret in the history or in what the working tree could commit (ignored output such as Playwright traces is skipped) | yes |
| `lint` | actionlint, shellcheck, `tsc --noEmit` for `e2e/`, the TypeScript pack's enforced rules (`tool/lint/ts/strict.ts`, Deno pinned in `.dvmrc`, the version `pack.ts` lists), `scripts/check-gates.sh`, `scripts/lint.sh`, the generated design tokens and app icon against their source (`design/tokens/build.mjs --check`, `design/app-icon/build.mjs --check`) | yes |
| `changelog` | Structure of the PR note and each queued squash message, drafts in `releases/changelog/`, `pending.json`, overrides and `releases/flags.json`. All referenced flags and holds must exist ([`CHANGELOG.md`](CHANGELOG.md)) | the drafts, and HEAD's message if it has a section |
| `site` | The guides site in `site/`: build checks (with the agent checks: llms.txt, `.md` twins, robots, sitemap, hreflang, JSON-LD, links, launch guard), tests, a production build; no real access token in the repo | yes |
| `site-agent` | snacklist.app for AI agents ([`AGENT_FIRST.md`](AGENT_FIRST.md)): the MCP probe's fixture tests and `scripts/mcp-smoke.sh https://mcp.snacklist.app` without credentials, the built site served like Vercel serves it (llms.txt, twins, sitemap, OpenAPI when `public-api` is on) and the waitlist form in Chromium | yes |
| `db` | Migrations on a fresh database, pgTAP, the classifier sweep, `db lint` | yes |
| `functions` | Deno fmt, lint and tests for the functions, the classifier and the deploy tooling | yes |
| `emails` | The mails in `emails/` ([`EMAIL.md`](EMAIL.md)): type checks, `supabase/templates/` and config.toml's template block exactly as `emails/` builds them, the wording, footer and template tests | yes |
| `nexus` | The ops dashboard in `nexus/` ([`nexus/README.md`](../nexus/README.md)): Deno fmt, lint, type check, tests of the snapshot pipeline (fixture ops dir, privacy, hill-climb docs on main) and the page, one browser bundle | yes |
| `fg-cli` | Deno fmt, lint and tests for the verify skill's CLI | yes |
| `flutter` | Generated l10n, format, `flutter analyze --fatal-infos`, tests; the same for the Widgetbook (`app/widgetbook/`) | yes |
| `web-prod` | Build into `app/build/web-prod` and run the [Release checks](../scripts/release/web.mjs) locally, including startup files, transfer budgets and the exact invitation configuration | yes |
| `fastlane` | The Gemfile.lock installs, the Fastfile parses and the Play listing lane's tests pass | yes |
| `e2e` | Playwright against the release web build and the local stack | yes, under `/tmp/fg-e2e.lock` |
| `android` | Debug APK build (the app's Kotlin) and its JVM unit tests (`WidgetPayloadTest`) | `--only android` |
| `ios` | Simulator build (the app's Swift); the built app holds the app icon (light, dark, tinted, the Icon Composer stacks) and the launch screen's assets; RunnerTests but the StoreKit tests; macOS only | no |
| `ios-storekit` | The same build; RunnerTests' StoreKit tests on an iOS 26.2 simulator (job 304), downloaded while it builds (job 306); macOS only | no |

The separate [Widgetbook workflow](../.github/workflows/widgetbook.yml)
builds the web catalogue (`scripts/widgetbook.sh`) and uploads the `widgetbook`
artifact on manual runs and on pushes to `main` that touch `app/` or `.fvmrc`
(docs/DESIGN.md, "Widgetbook").

```bash
scripts/verify.sh                          # every local gate, e2e last
scripts/verify.sh --only flutter,db        # some gates
scripts/verify.sh --only e2e -- tests/list.spec.ts   # one spec, under the e2e lock
scripts/verify.sh --skip-e2e
scripts/verify.sh --history 2026-11-14     # runs, failures, seconds and flakes per gate since then
```

### The local loop

`verify.sh` stops at the first gate that fails and exits with that gate's
code. Its last lines are plain text, so `| tail` and `grep` still show the
verdict:

```text
[verify] took: gitleaks 12 s, lint 101 s
[verify] FAILED: lint (exit 1) after 101 s; its output: <git dir>/verify/lint.20261113-214502.4711.1.log; not run: changelog site ...
```

A green run ends in `[verify] passed: <gates>`. Each run of a gate writes its
whole output, stdout and stderr, to a file of its own in `<git dir>/verify/`
(`VERIFY_LOG_DIR`); the five newest per gate stay, as does the file of a run
that is still going, and `<gate>.log` there links to the newest. When a
filter cut the failure off, read the file the verdict names instead of
running the gate again: it holds that run's output until five later runs of
the gate, a second run at the same time included. The
`[gate]` lines are blue only on a terminal.

Every gate run is a row in the ledger, `verify-ledger.tsv` in the clone's
`.git` (`VERIFY_LEDGER`; worktrees share it): time, branch, tree, gate, result,
seconds, arguments (`--screenshots` among them), seconds waited for a lock.
The tree is the hash of the working tree: uncommitted and untracked files and
the skip-worktree and assume-unchanged ones (the port block in
`supabase/config.toml`) included,
ignored files (`.env` files, build output) not. `--history` prints, per gate,
the runs, the failed runs, the median and p90 seconds of the passing runs,
and the trees that have both results for the same arguments.

Two notes come from the ledger:

- `flake: <gate> had the other result on this same tree`, with the same
  arguments. The files git does not ignore are the same, so the cause is
  outside them. The causes found in 199 jobs' runs
  (job 219) were all of this kind: another Flutter SDK on `PATH`, a stack that
  is down or still has the schema from before a rebase, a held port,
  `origin/main` moving under the lint gate's migration check, a missing tool
  (`JAVA_HOME`, Playwright's browsers), the host pausing an e2e run. Find the
  one that applies and write it into the PR. A rerun that passes is a second
  observation, not a fix.
- `<gate> has failed 3 runs in a row on this branch`, whatever the arguments.
  Over those jobs the p90 of such streaks was 1 (lint), 2 (flutter), 3 (e2e)
  and 4 (db), so a third failure is at the edge of the normal fix loop or
  past it. Stop patching: write down what the fixes had in common, and test
  that assumption directly before a fourth.

A failed gate's verdict can name `seen before? <file>`: the run's output has
the signal of a recipe in `.cursor/skills/verify-snacklist/recipes/`. A recipe
is one gate failure that came back across jobs and whose cause is known and
is not the change under test: its condition with a command that tells it from
a real failure, the mechanism, what to do and what not, the evidence. The
note is a question and the gate has failed either way. A cause that can be
removed gets removed instead, as the checks below did, so there are few
recipes. The README there says when to add one, and `scripts/verify-test.sh`
runs `verify.sh` on each recipe's example and counter-example.

A local run uses CI's toolchain or says what is missing:

- **Flutter.** To upgrade, change only the `flutter` field in the root
  [`.fvmrc`](../.fvmrc) to an exact stable release (`x.y.z`). All Flutter
  workflows pass `flutter-version-file: .fvmrc` to `subosito/flutter-action`.
  [The pinned action](https://github.com/subosito/flutter-action/blob/1a449444c387b1966244ae4d4f8c696479add0b2/setup.sh#L101-L113)
  reads that field with `jq`. FVM is optional. Keep its generated `.fvm/` local.
  The shell scripts use `scripts/flutter-version.sh` (also needs `jq`).
  `scripts/lib.sh` uses `FLUTTER_DIR` when set. Otherwise it looks for
  `~/flutter-<version>` and falls back to `~/flutter`. With FVM you can
  set `FLUTTER_DIR` to the SDK directory reported by
  `fvm flutter --version --machine | jq -r .flutterRoot`.
  Each Flutter gate calls `require_ci_flutter` before resolving packages,
  since another SDK can rewrite the lockfile or report different lints.
  On Linux, `scripts/install-flutter.sh` installs the pin alongside an older
  `~/flutter`. Bootstrap uses the pin for fresh installs and leaves existing
  SDKs alone. `scripts/fg` still defaults to `~/flutter`.
- **Migrations.** The lint gate's schema check compares the branch with
  `origin/main`, which every fetch in any worktree moves. A migration that
  main gained after the branch left it is not reported as deleted, unless
  the branch's own commits touched that file (a branch stacked on a PR that
  main took as another commit had it, so losing it is a deletion); the
  check's last line says how many the branch lacks. A branch's own
  migration still has to sort after main's newest.
- **The stack's schema.** CI starts a new stack for every run. A local stack
  keeps running, and `supabase start` applies nothing to a running one, so
  after a rebase it lacks the migrations main gained. The db gate resets the
  database of a running stack; a stopped one it starts. The e2e gate compares
  the versions the database has applied with the files in
  `supabase/migrations` (`stack_migrations_diff` in `scripts/lib.sh`) and
  resets it when they differ, naming the versions. A reset removes what
  `scripts/fg seed` or the verify-snacklist skill seeded: run
  `scripts/fg seed <scenario>` again, or the skill's
  `.cursor/skills/verify-snacklist/helpers/launch.sh --fresh`. A migration
  edited after it was applied keeps its version and is not noticed: run the
  db gate.

To add a check, add it to the gate script it belongs to. To add a gate, add
`scripts/gates/<name>.sh`, a `ci.yml` job of the same name that runs it, the
name in `ci-ok`'s `needs`, and the name in `GATES` (or `CI_ONLY`) in
`verify.sh`. `scripts/check-gates.sh`, part of the lint gate, fails when one
of these is missing or a check command is written into `ci.yml` or
`verify.sh` directly. It also fails when any job in any workflow has no
`timeout-minutes`.

In CI the e2e job runs as four shards (`--shard=1/4` to `--shard=4/4`), each
on its own runner with its own stack, because Playwright is the longest step
(Measurements, job 221, below). The matrix in `ci.yml` is the one place that
sets the count: the job passes Playwright `strategy.job-total`, and
`check-gates.sh` fails when it does not, when the matrix has a second key,
when `e2e.yml`'s `auto` count for the full suite differs from that list, or
when that workflow's shard list and Playwright's count no longer both come
from its plan step's one `$total`.
A shard given only `--shard=i/n` runs its part of a split by measured time
(job 304), not Playwright's equal count of tests in file order:
`e2e/shards.mjs` lists the suite, puts the longest tests first onto the
shard that would end earliest (shard 1 keeps about 65 s free for the
integration-lock run and the fg sync smoke test after its suite, and
Firefox's tests count as running one at a time), writes this shard's part to
`e2e/shard-tests.txt` (in the `playwright-<shard>` artifact) and checks that
Playwright's `--test-list` selects exactly that part. Every shard plans the
same split from the same files, so each test runs in exactly one shard. The
times are the medians of the last five green `main` runs in
`e2e/shard-durations.json`; a test it lacks counts as the median one, so a
stale file only balances worse. Refresh it with `scripts/e2e-durations.sh`
and commit it when the shards' Playwright times drift apart
(`node e2e/shards.mjs show 4` prints the planned estimates). A spec with
`--shard` (`scripts/ci-e2e.sh --spec ... --shards n`) keeps Playwright's own.
Each shard starts the Supabase stack in the background before installing
Flutter and Playwright; the gate's `supabase_up` (`scripts/lib.sh`) waits on
the same per-project lock and reuses the stack. CI pulls the Supabase images
from Amazon ECR Public (`SUPABASE_INTERNAL_IMAGE_REGISTRY: public.ecr.aws`).
CLI 2.121.0 rewrites each image to `public.ecr.aws/supabase/<name>` and, while
that variable is set, does not fall back itself. `docker.io` (DECISIONS
job 15b) kept the upstream names; from 2026-12-16 anonymous pulls of those
names fail with `toomanyrequests`. Parallel jobs also get `toomanyrequests:
Rate exceeded` from ECR. `supabase_start_retrying` then stops the half-started
stack and pulls the same tags from `ghcr.io` once. The database gate keeps
that registry after it releases the startup lock. The CLI pulls `pg_prove`
separately when `supabase test db` starts. If ECR first reports a rate
limit on that pull, the gate switches to GHCR once without resetting the
database. A failed pgTAP assertion or an unavailable second registry fails
the job. Left unset, the CLI tries ECR, then ghcr.io, then Docker Hub,
which is why the pin stays set.

The e2e gate takes the box-wide lock `/tmp/fg-e2e.lock`, held from stack start
through Playwright. A second run prints the last holder that recorded itself
in the lock file and waits. Anything else that runs Playwright on the box can
take the same lock with `flock /tmp/fg-e2e.lock <command>`. The kernel
releases the lock when the holder exits, however it exits.

A failed e2e test gets one retry only when the host paused the test runner
for 2 s or more during it (a VM stall on the shared box): the line
`[host-stall] <test>: the host paused the test runner for N s` names it, and
the retry shows as flaky. Any other failure fails its retry at once with
"not retried", so the gate still fails (`e2e/tests/fixtures.ts`, DECISIONS
job 15b).
That the app itself recovers from a pause is a test of its own (live-sync.spec,
the sleeping phone).

## Which gates a PR runs

The `changes` job (`scripts/ci-changes.sh`) reads the PR's changed files:

- For ordinary Markdown and `docs/` changes, only the `lint` and `site` jobs
  run. The site job always runs because the guides are Markdown.
- Skill files count as code. An in-place text edit to an existing feature
  note or `FEATURES-FOR-WRITERS.md` in
  `.cursor/skills/verify-snacklist/features/` keeps lint, site and Deno.
  The remaining changes select their usual gates, including the narrow
  copy and local rename checks above. Both revisions must contain a
  regular non-executable text file. Additions, deletions, moves, links,
  helpers, recipes, release records and diffs over 12 files cannot use
  this exception.
- `heavy` (the `deno` job): any change that is not documentation.
- `stack` (`db` and the e2e shards): any change but documentation and the
  paths off the app: `site/`, `nexus/`, `marketing/`, `research/`,
  `mcp-proxy/`, `tool/hotspots/` and `tool/hillclimb/` (job 309). A PR that
  only changes those runs `lint`, `deno` and `site`.
  The same three jobs cover changes confined to the price monitor
  (`price-drift.yml`, `price_drift.ts`, `price-alert.sh`), the read-only
  store review monitor (`scripts/iap/review_watch.ts`), release
  `quality.mjs` and their tests. Deno runs the store reader fixtures.
  A change to a product definition, publishing workflow, app or migration
  in the same diff still selects its own gates.
  The same applies to the release inbox, notifications, Mac helper and
  guard tests listed in `guard_tools`. Lint runs the release guard tests,
  including the native stack and Mac handoff cases. A change to release
  policy, repair scope, deployment code or an unrecognized guard file
  retains the app, database and browser checks.
  For a public release record, the same three jobs validate the site and
  mobile policy, release history, changelog, guard and PostHog reader.
  The shortcut requires an append of one release or two with a backfill.
  Every new release must include both stores and web. Only the pending
  changelog and removals of the recorded versions' drafts and overrides
  can accompany the append. A history edit, unexpected file, mode change
  or missing evidence keeps the normal gates. The guard still checks
  the authorized build and live stores separately.
- `app` (`flutter` and `web-prod`): as `stack`, and off as well when the rest
  is `supabase/`, `alexa/` or `e2e/`. A migration, a function or an e2e spec
  runs db and e2e, not the Flutter build and tests. The exception is what the
  Flutter tests read outside `app/`: the parity tables in `supabase/tests/`,
  `supabase/classifier/`, two shared sources in `supabase/functions/_shared/`,
  `docs/RELEASE.md`, `docs/consent/`, the guides in `site/content/guides/`,
  and `supabase/migrations/20261216120000_claude_listing_switch.sql` (the
  access-screen test reads that seed). These turn `app` on (and `heavy`),
  not `stack`, except the migration, which stays under `supabase/` and so
  keeps `stack` on too. `scripts/ci-changes-test.sh`
  finds every `'../...'` path literal in the Flutter tests and fails when one
  of them does not turn `app` on; a path built from a variable root is not
  seen, so write it as one literal.
  `docs/hillclimb/`, which the nexus tests read, turns `heavy` on.
  `releases/flags.json` counts like a site file (`heavy`, not `stack` or
  `app`) when only its `holds` change and none of them is in `APP_HOLDS`
  (job 475). The filter compares the base and head JSON with `node`. A hold
  flip or note edit for a hold that only the site and the changelog gate read
  qualifies. A changed `flags` entry, a hold added or removed, invalid JSON
  or an `APP_HOLDS` hold (`native-siri` for the Fastfile's `NATIVE_SIRI_LIVE`
  define, `integration-lock` for the store metadata check) is code, as before.
  Other files in the PR count by their own rules, so a hold flip next to
  `app/` runs everything. `scripts/ci-changes-test.sh` fails when a file
  under `app/`, `scripts/`, `e2e/`, `supabase/`, `alexa/` or `.github/` that
  reads flags.json's holds names a hold `APP_HOLDS` lacks, or the other way
  round. `scripts/release/` is left out of that scan because the changelog
  gate runs in the lint job on every PR, and `scripts/hold-flip-draft.sh`
  because it runs after a merge on main and its test runs in the lint job. For #710 (a hold flip with the
  privacy policy) the filter said `stack` and `app` before and now says
  neither: lint, deno and site instead of every gate.
  Every other path, `scripts/` included, runs everything.
  The job 309 brief also asked to skip e2e for DB-only PRs. That rule was not
  adopted. The e2e suite is the only test where the app, the migrated schema,
  RLS and the edge functions run together (DECISIONS, job 309).
- `android`, `ios` and `ios-storekit` run when `app/ios/`, `app/android/`
  or `app/pubspec.*` changed, or their own gate scripts, their iOS build
  (`scripts/ios/build-for-testing.sh`), the two checks the ios gate runs on the built app (`scripts/siri-vocabulary.py`,
  `scripts/app-shortcuts-bundle.py`), or the Android gate's Maven Central mirror
  (`scripts/ci/gradle-maven-mirror.sh`, `scripts/ci/maven-central-mirror.init.gradle`). They compile the app's Swift and Kotlin
  and the plugin registrant generated from pubspec. Changes to the update gate,
  update policy, test entry point, device scripts, Mac qualification
  script or `scripts/ci/mac/` also run native checks. The Android job boots a disposable API 34 x86_64
  emulator on the ordinary [GitHub-hosted Linux runner](https://docs.github.com/en/actions/reference/runners/github-hosted-runners).
  It must see the required update, recover on retry and reach sign-in in one
  process with no crash. After RunnerTests, the iOS job uses the same debug
  probe and a separate XCUITest project to check all three screens on its
  booted simulator. Run `scripts/release/qualify-mac.sh all` for both on
  Apple Silicon. Other Dart changes run the Flutter and web gates.
- `fastlane` runs when `app/fastlane/`, `app/Gemfile*` or its gate script
  changed.
- `emails` runs when `emails/`, `supabase/templates/`, `supabase/config.toml`,
  `design/tokens/`, `design/brand/market/foundations/`, `site/public/email/` or its gate script changed.
- A change to `ci.yml`, `.github/actions/`, `.fvmrc`, `scripts/flutter-version.sh`,
  `scripts/ci-changes.sh`, `scripts/lib.sh` or `scripts/e2e-summary.sh` runs
  everything, as does a nightly or manual run. A push to `main` mostly runs
  nothing ([Main and the nightly run](#main-and-the-nightly-run-job-308)).
- A gate's own script (`scripts/gates/<gate>.sh`) is code: it runs the heavy,
  stack and app gates and its own job, but `android`, `ios` and `ios-storekit` only when it is theirs.
  Until job 221 any gate script ran everything. That rule, applied to the
  full file lists of the 136 PRs merged from 7 November to 14 November
  2026, 19:13 UTC, turns the native gates on for 32: 14 for a native path
  and 18 for the CI definition, and 10 of those 18 had changed no more of
  it than another gate's script (`db.sh`, `lint.sh`, `functions.sh`,
  `site-agent.sh`). Their 27 runs with a finished ios job spent 627 macOS
  runner minutes, and in 23 of them `ci-ok` waited for ios alone, 186 min
  in all (with e2e in two shards). `scripts/ci-changes-test.sh` (lint gate)
  holds the table of paths, and checks for every gate that a change to its
  script, or to a script it runs as `$REPO_ROOT/scripts/<file>`, turns on
  the switch of the job that runs it.
- The filter reads the range with `--no-renames`: a file moved out of
  `app/ios/` counts as a change there, not only where it went.
- `e2e.yml` and `scripts/ci-e2e.sh` (On-demand e2e) count like
  documentation: ci.yml doesn't run them, and the `lint` gate (actionlint,
  shellcheck, `check-gates.sh`) checks them.

A failed or cancelled job fails `ci-ok`. A skipped native gate needs
proof of an earlier pass whenever the range selected it.

## Main and the nightly run (job 308)

On a push to `main`, the `changes` job checks how many commits landed.
One commit with the previous tip as its sole parent can reuse the queue
or direct PR run. A batch needs separate evidence for every commit.

- **Merge queue.** `scripts/ci-main-reuse.sh` first looks for the newest
  `merge_group` CI run on the exact commit. The repository, workflow,
  queue branch and parent must match. The run and its `changes`, `lint`
  and `ci-ok` jobs must have succeeded. A failed or incomplete group
  forces fresh checks even when the original PR passed.
- **Direct PR.** Without a queue run, the merged PR must target `main`,
  have the same tree and single parent, and have a green `ci-ok` from its
  latest CI run.
- **Queue batch.** On the first protected push attempt, two to five
  consecutive squash commits can reuse CI. Each must have one successful
  first-attempt queue run from the past 24 hours on its exact parent,
  passing changes, lint, site and `ci-ok` jobs and a successful Release
  Guard check from the expected app. The final commit must also have
  passed every job selected for the **whole push**, including each shard.
  If a native edit lands below a docs change and the last queue run
  skipped iOS, the push runs native checks again. A stack without
  individual queue runs always takes the normal path.
- **Select gates for the whole push.** When CI cannot reuse a run,
  `scripts/ci-changes.sh --main-push`
  compares the previous tip from GitHub's push event with the checked-out
  commit. A native change in the bottom layer still runs Android, iOS and
  StoreKit. A shallow checkout can fetch up to 32 preceding commits at
  that exact tip. Missing history, a merge commit in the range, an invalid
  base or an empty diff selects every gate.

Reused pushes run `changes`, `keepalive-schedule` and `ci-ok`.
Every night at 01:17 UTC (`schedule`) CI runs every gate on `main`'s tip,
`android`, `ios` and `ios-storekit` included. That is where a flaky e2e test,
a runner image that moved, or a native break that no PR's paths showed comes
up. A red nightly run opens the issue "Nightly CI failed on main" (one open
issue, commented on by each further red night) and the next green one closes
it. On that issue: open the run, rerun the failed jobs; a failure that
repeats is a bug on `main`, fixed by a PR like any other. Start a nightly run
by hand with `gh workflow run ci.yml --ref main` (the same jobs, but no
issue).

The Release workflow ships as before: it starts when the push run on `main`
concludes, and a reused run concludes `success` like a full one
(`docs/RELEASE.md`). Its iOS and Android jobs build and sign the app
themselves, so a native build break still stops the upload. A nightly run
does not start a release (`plan` takes green push runs only), and its no-op
Release run queues alone, like the one after a red push run, so neither
replaces a pending one that ships.
`scripts/e2e-durations.sh` reads the shards' times from the nightly runs
first, since reused pushes have no e2e results. Caches: branch runs restore
`main`'s entries, which a reused push no longer writes. After a cache key
changes (a Flutter bump, a lockfile, a new NDK), PRs run cold until the next
nightly run, or a manual run on `main`, has saved the new entry.
A manual run on `main` has its own concurrency group per run, like the
nightly one, so neither cancels the other.

## The e2e budget (job 309)

Every PR waits for the e2e shards, and the suite grew from 153 tests on
1 November 2026 to 290 on 18 November. The lint gate runs `node
e2e/budget.mjs`. It lists the suite as CI runs it (every project, without
`@perf` and the separate integration-lock run) and adds each test's median
seconds from `e2e/shard-durations.json`. A test without a measured duration
counts as the median one. The gate fails when the count or the seconds exceed
`e2e/budget.json`, and prints a warning from 98 % of either.

- Test what one screen shows in a Flutter widget test (`app/test/`). Write an
  e2e test for what needs the real stack, the browser or two clients.
- A PR that needs more raises `e2e/budget.json` and says why in its
  description.
- Job 309 set the budget at 300 tests and 3,800 s. The suite then had 288
  tests and about 3,650 s, after removing two duplicates (`DONE_SUMMARY.md`,
  job 309). That leaves about a day and a half of November's growth (8 tests
  a day) before a PR must decide.

## On-demand e2e (job 27)

`scripts/ci-e2e.sh` runs the Supabase + Playwright e2e, and by default the
db gate, on GitHub Actions for a pushed branch, without the rest of CI. It is
the way to run e2e where Docker is not allowed (the Mac runner), and it takes
that load off the box. It needs only `gh` (logged in), `git` and `jq`.

```bash
scripts/ci-e2e.sh                                  # full suite, 4 shards, db gate, fg sync smoke
scripts/ci-e2e.sh --spec tests/stores.spec.ts      # one spec: 1 shard, no sync smoke
scripts/ci-e2e.sh --spec '-g "drag"' --no-db       # by title, without the db gate
scripts/ci-e2e.sh --spec tests/list.spec.ts --download /tmp/pw   # also fetch report, traces, screenshots
scripts/ci-e2e.sh --ref job/42-foo --shards 2 --sync-smoke
```

- The branch must be pushed: the script refuses when your local branch and
  `origin/<ref>` are different commits, since the run checks out origin's.
  On a PR branch push with `scripts/push-pr.sh` first. Uncommitted changes
  are not part of the run, and the script says so.
- It dispatches `.github/workflows/e2e.yml` with a fresh `request_id`. The
  workflow puts that id into its run name (`run-name:`), so the script finds
  its own run, not one someone else started on the same branch a second
  earlier. Then it waits for the run and prints each job's result with its
  time, each shard's passed, failed and flaky counts with the failed titles,
  and the run URL. It exits 0 when the run passed and at least one test ran,
  1 when the run failed or was cancelled or no test ran, 2 on a usage
  problem. If a run fails, `gh run view <id> --log-failed` says why.
- Inputs of `e2e.yml` (also in the Actions tab, **Run workflow**): `spec`
  (Playwright arguments; empty is the full suite), `shards` (1 to 6; `auto`
  is 4 for the full suite, as in `ci.yml`, and 1 with a spec), `db` (default
  on: `scripts/gates/db.sh` in its own job), `sync_smoke` (`auto` runs the
  fg sync smoke test on shard 1 for the full suite only). A sharded spec run
  passes an empty shard (`--pass-with-no-tests`); the script then checks
  that some test ran.
- One run per branch and spec: a second dispatch with the same spec cancels
  the first (`concurrency`). Different specs run side by side.
- Artifacts, per shard and attempt: `playwright-<shard>-attempt<n>` (HTML
  report, test results with traces, screenshots, sync evidence, and after a
  failed job `stack-logs/`, below) and
  `e2e-results-<shard>-attempt<n>` (only `playwright-results.json`, what the
  script reads). Each e2e job writes a summary of passed, failed and flaky
  tests per spec file onto the run page (`scripts/e2e-summary.sh`); ci.yml's
  e2e jobs write the same summary.
- It is not a required check and does not replace `ci-ok`: a PR still lands
  on ci.yml's run. Once a PR is open, every push runs the full ci.yml anyway;
  use ci-e2e.sh for single specs while iterating.

The backend comes up exactly as in ci.yml's e2e and db jobs and the local
gates. Both workflows' jobs use the same composite actions:
`.github/actions/e2e-setup` (Supabase CLI, ephemeral ports, the stack
started in the background, Flutter, Node and Playwright, Deno, ffmpeg),
`.github/actions/e2e-report` (the stack's logs on failure, the artifacts,
the job summary) and `.github/actions/db-setup`. Between them each job runs
its own `scripts/gates/<gate>.sh`, which calls `supabase_up` with the repo's
migrations and seed, the job-18 fixtures and `e2e/playwright.config.ts`.

When an e2e job fails, in ci.yml or e2e.yml, its `playwright-<shard>` artifact
also holds `stack-logs/<container>.log`: the log of every container of the
stack with UTC timestamps, at most the newest 50 MB of each
(`scripts/ci/stack-logs.sh`; the job log prints the end of the edge
runtime's). A test's start time in the Playwright report finds the lines of
that moment: Kong writes one per request when it answers it, with the status
(499 when the client gave up first), and the edge runtime and auth log their
requests too. Realtime logs a tenant's start and errors, not each socket or
join: its sockets are the `/realtime/v1/websocket` lines in Kong's log, each
written when the socket closes. The database logs errors and the migrations'
DDL statements, not each query. Read them before a rerun: the rerun's stack
is another one.

Both workflows set `SUPABASE_CLI_VERSION` and `SUPABASE_INTERNAL_IMAGE_REGISTRY`.
The shared e2e setup reads Flutter's version from `.fvmrc` after checkout.
`scripts/check-gates.sh` checks that Flutter setups use that file. It also fails
when the Supabase pins differ, when the two `e2e` or `db` jobs use different actions,
versions or action inputs, or when e2e.yml's job no longer runs its gate script. The
gate's `FG_SYNC_SMOKE=1|0` overrides its sync smoke rule (`sync_smoke`).

`gh workflow run` finds a workflow by file name only once GitHub has
registered it, and a `workflow_dispatch` workflow is registered when it
reaches the default branch. To try changes to e2e.yml on a branch before it
is on main, add a temporary `push:` trigger limited to that branch. One
push registers it, and from then on `scripts/ci-e2e.sh --ref <branch>` runs
the branch's own e2e.yml. Remove the trigger before landing (job 27 did
this, DECISIONS job 27).

### Browsers and timings (job 28)

The e2e run has three Playwright projects: `chromium` (every spec but one),
`iphone` (WebKit as an iPhone 15, `tests/iphone.spec.ts`: the add field's tap
focus) and `webkit` (the timings). The web build is `--wasm`, so Chromium runs
the wasm app; `tests/wasm-boot.spec.ts` also boots the JS fallback. WebKit
runs on GitHub Actions only: it does not start on the Mac runner.

The second nightly shard runs `tests/perf.spec.ts` separately in Chromium
after its other browsers stop. It checks JS and Wasm on a 200-item list,
with separate reports ending in `-performance`. A failure blocks the
nightly result that production requires. Reproduce the same checks with

```bash
FG_E2E_LIST_BUDGET=1 scripts/verify.sh --only e2e -- tests/perf.spec.ts --project=chromium --workers=1
```

For optional cross-browser comparisons (4–5 minutes) run

```bash
scripts/ci-e2e.sh --no-db --spec tests/perf.spec.ts
```

Each build measured prints a `PERF {...}` line, and the job summary shows
them as a table: the time from navigation to the drawn list, and the frame
intervals while scrolling a 200-item list (DECISIONS job 28, 7).

## Native GitHub stacks

Use [GitHub's native stack tooling](https://docs.github.com/en/pull-requests/how-tos/stacked-pull-requests)
for dependent PRs. Install the official extension once with
`gh extension install github/gh-stack`. Use a clean checkout with an
up-to-date local `main` and `origin` pointing to Snacklist. Reserve each
eligible session branch separately before submitting. Leave work from
external input unreserved. Read [the authorization rules](RELEASE_AUTOMATION.md#stack-authorization)
before marking layers ready.

For example, the migration check and its offline compatibility proof can
be reviewed in two diffs.

```sh
scripts/stack-pr.sh create lists/grant-preflight
git switch lists/grant-preflight
# Implement and commit the exact grant comparison between rehearsal and application.
scripts/stack-pr.sh add lists/offline-compat
git switch lists/offline-compat
# Commit just the mixed-version offline tests.
scripts/verify.sh
scripts/stack-pr.sh submit
gh stack view
```

Submission creates drafts. To resume an existing stack, use
`scripts/stack-pr.sh checkout <stack-number>`. Give each PR its own title,
description and `## Changelog`. On each branch in order from the bottom,
run `PUSH_PR_KEEP_DRAFT=1 scripts/push-pr.sh`. This builds one commit
against the immediate parent, including only this layer's co-authors and
changelog. A change to a lower layer rebases only its descendants, starting
at the immediate child even after earlier layers have landed. The script
compares their patches and pushes the changed refs together with a lease
on each old tip. If another layer has local work, commit and publish it
separately before editing the parent. Resolve rebase conflicts locally
and check every affected diff before publishing.

When a rebase stops for a content conflict, verify the patch with
`git rebase --show-current-patch`. Resolve and stage only its files.
If the staged change is still needed, run `git diff --cached --check`,
`git commit -C REBASE_HEAD` and then `gh stack rebase --continue`.
This retains the original author, Markdown headings such as
`## Changelog` and co-author trailers. Continuing directly can strip
lines starting with `#`. Check the remaining diffs and commit messages
before pushing. If the resolution is empty or unexpected, inspect the
layer and its parent before deciding whether to abort.

Run `scripts/push-pr.sh` without the draft flag when a layer should
start CI. Leave upper layers in draft or on `do-not-merge` to land just
the bottom. For a group, make the upper PRs ready first and allow the
bottom to proceed last. An independently cleared bottom can land as soon
as its own checks pass. To inspect an authorized group without requesting
a merge, run `scripts/merge-pr.sh --dry-run <top-PR-number>`. For a
manual landing use `scripts/merge-pr.sh --wait <top-PR-number>`. Both
commands check the open prefix through that PR. Neither auto-approves
anything. The guard can finish a merge before a manual command starts.

After `main` moves or a lower PR lands, run `scripts/stack-pr.sh rebase`.
This runs native sync, which fetches, rebases and pushes with leases. The
script verifies each remaining tip on the remote and its parent. If it
reports an unpublished branch, inspect the remote changes and the local
diff before retrying. A warning from native sync can mean the push failed.
Check the remaining diffs with `gh stack view` and `gh pr diff <n>`.
Review the new revisions. Manually pointing a PR at another branch
doesn't establish stack membership. Avoid an ordinary squash to `main`
or a synchronous merge of an upper PR.

## Landing a PR: one CI run

1. Push the branch once (`git push -u origin HEAD`), then `gh pr create --draft`.
   Draft pushes skip the gates. The first `ready_for_review` event starts
   CI on the final commit, even if the draft was never pushed again.
   Draft events get separate concurrency groups so they cannot cancel
   the ready run. Before marking a draft ready, `push-pr.sh` checks that
   GitHub has assigned a CI run number to this PR, branch and commit.
   Otherwise the skipped draft event could arrive last. If registration
   is missing after 15 seconds of backoff, the PR stays in draft. Check
   Actions and rerun the script on the same head. Release Guard always
   picks the highest `run_number` for the workflow on that commit. It
   checks that run's jobs and never falls back to an older passing run.
2. From then on, push with `scripts/push-pr.sh`. It rebases the branch onto
   `origin/main` and squashes it into the one commit `main` takes: subject
   `<PR title> (#n)`, the noreply author, the trailers. Then it runs
   `scripts/push-checks.sh` (below) and, when they pass, pushes with
   `--force-with-lease` and marks a draft PR ready. Subsequent pushes to a
   ready PR start fresh checks. A superseded or skipped result grants no
   authorization.
3. Release Guard can merge the approved revision after CI passes. A change
   to the revision or base needs a new review. When landing an authorized
   PR manually, `scripts/merge-pr.sh --wait <n>` waits for `ci-ok` and requests
   a rebase merge. GitHub enforces the separate App check on every merge.
   `--dry-run` runs every check and stops before the merge. `--wait` gives
   up after `MERGE_WAIT_MINUTES` (default 30) and exits 1, so a stuck run
   can't hold the merge lock. The value is a whole number of minutes, such as
   `MERGE_WAIT_MINUTES=10`. Anything else (`0.5`, `abc`) stops merge-pr.sh
   with exit 2 before it does anything.
   The default is too short for one run in five with the ios job: 23 of 110
   such runs took over 30 minutes from their start to `ci-ok`, one over 45
   (green first attempts, 7 to 13 November; job 219's baseline). A land that
   gives up starts again with a new turn at the merge lock and, when main
   moved meanwhile, a new push and a new CI run. The ios job runs when a PR
   changes the native projects, update gate, device tests, pubspec, `scripts/gates/android.sh`,
   `ios.sh` or `ios-storekit.sh`, `scripts/ios/build-for-testing.sh`, the ios gate's two Python checks, `scripts/lib.sh` or the CI
   definition (the list is `scripts/ci-changes.sh`): land those with
   `MERGE_WAIT_MINUTES=70`. Since job 306 the ios-storekit gate downloads the
   iOS 26.2 simulator runtime, and its job may take 60 minutes.
   The wait sleeps 20 s between its looks at `ci-ok`. A signal that ends
   only that sleep (a kill by name elsewhere on the machine, job 219) is
   logged and the wait goes on. The 21st such sleep of one wait stops it
   with exit 1, a sleep that fails without a signal with the sleep's status.

### Hold flips after a merge (job 476)

Legal text behind a hold goes live only when a later PR releases the hold.
#643 merged the push privacy text on 23 November, and its flip PR (#710)
was opened only on 25 November. Nobody owned it for two days. Now the merge
opens the flip itself.

After a Release Guard merge affecting `site/content/legal/*.md`, run
`scripts/hold-flip-draft.sh <merged-PR-number>` from a reviewed checkout to
prepare any follow-up drafts. Legal approval stays separate from publication.

After every local merge, `scripts/merge-pr.sh` starts
`scripts/hold-flip-draft.sh <n>` in the background (`run_detached` in
`lib.sh`) and returns. The child keeps none of the caller's files open, so
the merge lock is free at once. The output goes to
`.git/hold-flip-draft.log` in the clone. A failure there never changes the
merge's exit code. Instead, the script writes one line naming the merge and
the rerun command to that log and to `.git/hold-flip-draft.failed`, and the
next merge-pr.sh in the clone prints that file first. A run that gets
through removes its line.

Agents share one clone, and a plain `git fetch origin main` fails with
`cannot lock ref 'refs/remotes/origin/main'` while another process updates
that ref. The first run of the hook, after #755, hit this (job 483). The
script therefore fetches into a ref of its own (`refs/hold-flip-run/<pid>/`,
deleted again) and never updates `origin/*`. Each fetch is tried 3 times
(`git_fetch` in `lib.sh`), and so are the fetches of push-pr.sh and
merge-pr.sh.

The script reads the lines the merge added or changed in
`site/content/legal/*.md`. It acts when a line sits inside a
`::: once <hold>` or `::: until <hold>` block, or under a heading with
`once=<hold>` or `until=<hold>` (the gates of `site/build.mjs`), and main
still has `holds.<hold>.released` false in `releases/flags.json`. For each
such hold without an open PR on `hold-flip/<hold>`, it:

1. Branches from main and makes the flip Legal reviewed in #710:
   `released` true (the note stays), and the date lines (front matter
   `updated:`, `Stand: <D>. <Monat> <YYYY>`, `Last updated: <D> <Month>
   <YYYY>`) set to today in Europe/Berlin. It changes only the legal files
   that hold a block for that hold.
2. Opens a draft PR, `Hold flip: <hold> (draft, waits for Legal GO)`, with
   the label `do-not-merge`. The body names the merged PR, lists the legal
   files with their sha256, and has the checklist: Legal's GO, Peter's yes,
   Legal's live check.
3. Appends the enable-checklist line for the hold to `docs/NEEDS_LEAD.md`,
   once per hold, and pushes with `PUSH_PR_KEEP_DRAFT=1 scripts/push-pr.sh`.
   CI starts when the draft is marked ready after review.

A rerun finds the open PR. It only finishes what an earlier run left undone,
and comments once on the open PR when a later merge changed the hold's text
again. The script never merges and never changes a rollout. merge-pr.sh
refuses a PR labelled `do-not-merge`, and so does the box's
`bin/legal-go-merge`. Remove the label by hand once Legal's GO and Peter's
yes are recorded, then land the PR as usual.

The box's `bin/legal-go-merge` (`gh pr merge`, since 26 November) starts
the script the same way after each Legal PR it merges. Guides carry `::: once` blocks too; they are not
legal text and open no flip.

By hand, for a merge made before this existed or a run that failed:
`scripts/hold-flip-draft.sh <pr-or-commit>`. `--dry-run` prints the holds,
the flip's diff and the PR body without pushing. `--base <rev>` checks the
holds against another main, for example the merge commit itself.
Tests: `scripts/hold-flip-draft-test.sh` (lint gate).

### Checks before the push (job 307)

`scripts/push-checks.sh` runs the quick checks of the lint and flutter gates
for what the branch changes against `origin/main`, every one that applies,
and then names the ones that failed. push-pr.sh pushes nothing when one fails.
`scripts/push-checks.sh --list` prints the checks without running them.

| Check | When | What |
| --- | --- | --- |
| `lint.sh` | always | `scripts/lint.sh`: the schema check against main, ast-grep, the old-name check, brand names, workflow hardening |
| `actionlint` | `.github/` changed | the workflows |
| `shellcheck` | a script the lint gate checks changed | shellcheck on the changed ones (`shell_scripts` in `lib.sh`) |
| `typescript-pack` | a TS or JS file, a `deno.json`, `deno.lock`, `package.json`, `package-lock.json`, `tsconfig*.json` or `.dvmrc` changed | `tool/lint/ts/strict.ts` |
| `e2e-tsc` | `e2e/` changed | `tsc` over the e2e project |
| `flutter` | `app/`, `.fvmrc` or `scripts/flutter-version.sh` changed | `scripts/gates/flutter.sh --no-tests`: lockfiles, l10n, format, analyze, for the app and the Widgetbook |

Format, analyze and `tsc` read every file in their directory, CI only the
committed ones. So `typescript-pack`, `e2e-tsc` and `flutter` first fail on
untracked files in the directories they read (`e2e/`, `emails/`,
`supabase/functions/`, `tool/`; `e2e/`; `app/`) and name them: an import of
a file never added would pass here and fail in CI.

In the week to 18 November, 29 of the 49 failed PR runs failed in the lint
or flutter job. Of the 28 failed job logs still readable, these checks catch
20: 8 schema checks (7 deleted migrations of main, 1 out of order), 3
shellcheck, 2 TypeScript pack, 1 e2e `tsc`, 1 old product name, 2 format, 1 l10n and
2 lockfiles. The other 8 were flutter tests (6) and the lint gate's script
tests (2), which stay in CI and `verify.sh`.
On hz a clean run takes 36 s for a branch without app changes and about 46 s
with them; CI reports the same failures only after a run of about 20 minutes.
`PUSH_PR_SKIP_CHECKS=1 scripts/push-pr.sh` pushes without them, for a
machine where one cannot run (no Flutter of CI's version, say).

The commit message is the PR as GitHub shows it: the title with ` (#n)` as
the subject and the PR description as the body. Messages of the branch's
working commits are dropped. After `gh pr edit <n> --body-file <file>`, run
`scripts/push-pr.sh` again: it re-squashes when the description changed, so
the commit on `main` carries the current one. merge-pr.sh refuses (exit 1)
a head whose message is not the current description, so a description
edited after the last push can't land stale. Trailers follow the body:

- `Co-authored-by` lines from the description and from the branch's commits,
  once each, in that order.
- `Co-authored-by: $MODEL_CO_AUTHOR` when that variable is set, as
  `MODEL_CO_AUTHOR="Claude Opus 5.5 <noreply@anthropic.com>"`. When unset,
  nothing is added. A value that is not `Name <email>` stops the push.
- Peter's trailer, always last.

The description needs a `## Changelog` section ([`CHANGELOG.md`](CHANGELOG.md)).
push-pr.sh checks it before it squashes. When the section is missing and the
PR changes nothing in the app builds, `supabase/` or `alexa/`, it adds
`## Changelog` + `none` to the PR description. When the section is missing
and one of those changes, or the
section is invalid, it stops and prints the format. The `changelog` gate
checks the same section on the PR head in CI. On a pull request, CI checks out
the merge commit: `HEAD^1` is the base and `HEAD^2` the PR head. The gate
reads `HEAD^2`'s message. A head pushed with plain `git push` has no section
in its message, so the gate reads the PR description from the event instead.
The PR step skips Dependabot by actor or by a `dependabot/` head branch.
The merge queue checks the actual messages for the whole group. A bump
can have no section. If a squash repeats the template, every section must
parse to the same items with the same flags and holds. This check also
runs when the queue reuses the PR's builds. Pushes to `main` skip it.

`scripts/landing-test.sh` (run by the lint gate) covers these rules against
a scratch remote and a fake `gh`. The gate's own cases (scratch merge
commits) are in `scripts/release/test.sh`.

If `main` moved after your last push, the commit is no longer on top of
`main`. merge-pr.sh then stops and says so. Run `scripts/push-pr.sh` again
(one rebase, one push, one CI run), then merge-pr.sh.

merge-pr.sh may run right after push-pr.sh, in one command. It takes the
head from the branch and waits until GitHub's record of the PR names it (a
look every 5 s, up to 2 min): for some seconds after a push the record still
names the head before it, and the checks and the merge go by the record.
No `sleep` between the two scripts is needed (job 218).

That rebase does not stop when the only overlap is a section both sides
appended to one of the logs every job writes (`docs/DECISIONS.md`,
`docs/NEEDS_LEAD.md`, `docs/NEEDS_PETER.md`, `DONE_SUMMARY.md`, listed in
`.gitattributes`). The merge driver `scripts/merge-append-log.sh` keeps both
sections, main's first; the rebase stores its command in the clone's git
config (`install_merge_driver` in `scripts/lib.sh`), since git reads a
driver's command only from there. It leaves a conflict as before when a side
edits existing lines, when an entry is there twice (a section of the PR that
main already holds), or when the PR's text continues an older section next to
a section main added. In those cases, and where the script is missing or
fails, the stored command merges with `git merge-file`, as git does without a
driver. `scripts/merge-append-log-test.sh` (lint gate) covers it. GitHub runs no
merge drivers, so such a PR still shows as conflicting until the next
`scripts/push-pr.sh`.

A PR pushed with plain `git push` still lands the old way: merge-pr.sh
squashes it, force-pushes, exits 2, and merges when rerun after `ci-ok`. That
costs a second CI run. The pre-push hook (`.githooks/pre-push`) warns when a
PR branch goes up as several commits. Every worktree runs it, because
`core.hooksPath=.githooks` is in the shared repository config and resolves
against each worktree's root.

## Tool downloads

A CDN answering 504 once used to fail a job: the actionlint download in lint
(issue #246) and setup-deno's binary in functions. Job 113 caches the pinned
tools and retries what is still downloaded.

- `scripts/ci/download.sh <url> <file>` is the one place for retry flags:
  curl with 7 retries on any error and exponential backoff, up to 5 minutes.
  An attempt that stalls (under 1 KB/s for 30 s) ends and is retried. It
  writes to a file, never a pipe, because a retried transfer into a pipe
  repeats bytes. `scripts/ci/download-test.sh` (lint gate) proves the
  retries against a local server that answers 404, 504 or stalls, and the
  Deno resolve and checksum checks.
- gitleaks, actionlint, ast-grep and squawk: `scripts/ci/install-tools.sh`
  installs the versions pinned in `ci.yml`'s env into
  `~/.cache/fg-ci-tools/bin`, which `actions/cache` keeps per tool version.
  A tool that already reports its pinned version is not downloaded again.
- Deno: every workflow uses `.github/actions/deno` instead of
  `denoland/setup-deno`. `scripts/ci/deno-toolcache.sh` picks the version
  setup-deno would pick: the exact version in `.dvmrc` in every CI job, without
  the network, and for `v2.x` (only `supabase-deploy.yml` still asks for it)
  the newest 2.x (its `versions.json` fetch retried by `download.sh`),
  restores it from the Actions cache (or downloads it with
  retries and checks it against the release's `.sha256sum`) and puts it on
  PATH. Deno's problem matcher (error annotations) is not registered;
  failures still fail the job.
  - When resolve fails (`versions.json` unreachable after the retries, or a
    range other than `vN.x`), the step prints a `::warning::` and falls back
    to `denoland/setup-deno`, which retries its download only 3 times and
    `versions.json` for about 8 s.
  - `supabase-deploy.yml` and `price-drift.yml` hold secrets and pass
    `cache: false`: any job that runs on `main` can save a cache entry, so
    those jobs run only a freshly downloaded, checksum-verified binary.
- npm: `ci.yml` and `e2e.yml` set `NPM_CONFIG_FETCH_RETRIES` and its
  timeouts, which cover `npm ci` and the Supabase CLI package install in
  `supabase/setup-cli`. The action's own `bun install` is not covered.
- apt: `scripts/backup/install-tools.sh` and the ffmpeg step pass
  `-o Acquire::Retries=5`.
- Playwright browsers are not cached: `playwright install` already retries 5
  times across 3 CDN mirrors, and the repository's Actions cache already sits
  at its 10 GB limit, so three browsers would evict other entries.
- Flutter comes from `subosito/flutter-action`'s own cache (`cache: true`) in
  the jobs without secrets.
- A job that reads a secret, names an environment or whose token may write
  restores no Actions cache (lint rule `no-cache-in-trusted-job`): any job
  that runs on `main` can save an entry, which that job would unpack and run.
  One exception is on the allow-list: `supabase-deploy.yml`'s `deploy` job
  runs `supabase/setup-cli`, which restores its `bun` binary from the cache
  and has no input to turn that off. `release.yml` downloads Flutter on every
  run, and it and `certificates.yml` install the gems from `Gemfile.lock` in
  a step. The setup steps take about a minute longer per store job (one run
  each in job 220: flutter-action 79 s instead of 54 s on macOS and 64 s
  instead of 22 s on Linux, `bundle install` 42 s and 30 s instead of a
  restore of about 5 s). What the missing pub cache adds to the later steps
  was not measured.
- The Supabase CLI's Docker images, the biggest download left, which
  `supabase start` pulls in db and e2e. They come from Amazon ECR Public
  (`SUPABASE_INTERNAL_IMAGE_REGISTRY: public.ecr.aws`). A rate limit there
  (`toomanyrequests: Rate exceeded`) is retried once from ghcr.io by
  `supabase_start_retrying`. DECISIONS job 15b had pointed that pin at Docker
  Hub; anonymous pulls there now fail with `toomanyrequests`.
- Android Gradle (the `android` gate, the Play build, the push APK and the
  add-sheet timing build) installs `scripts/ci/maven-central-mirror.init.gradle`
  into `~/.gradle/init.d`. `mavenCentral()` is Maven Central, which answers
  runners with HTTP 429 (issue 867, the Kotlin plugin while configuring a
  Flutter plugin). The init script asks Google's Maven Central mirror first
  and leaves Maven Central as the next repository, including a plugin's own
  `buildscript` repositories. The fallback excludes `com.posthog:posthog-android`.
  The Flutter plugin requests a version range, so Gradle would query both
  repositories for available versions and fail on a 429 even after the
  mirror returned the list. Flutter's own included build leaves the plugin
  repositories implicit. In that case the init script places the same
  mirror first for the Kotlin classpath, since the default Gradle plugin
  portal redirects those requests to Central. The portal still serves
  Gradle plugins. The Android JVM test job checks the SDK's effective
  plugin repository order even when all dependencies are cached.

## Runner images

When native tests are selected, `ci-ok` requires a successful step result
from Android, iOS and StoreKit or the verified queue evidence above for
each reused gate. A Mac that never starts cannot provide a pass.
If GitHub explicitly reports that no hosted Mac acquired a job, the
[recovery workflow](../.github/workflows/native-recovery.yml) can retry
that job and its dependents once. When neither Mac starts on a PR with
a successful local offer, it retries the offer with both dependent
jobs. Otherwise it retries the missing hosted jobs. It checks the current same-repository PR or the
current main push or nightly, the first attempt and every job result.
It reads only GitHub metadata and the recovery script from protected main.
It skips stale revisions, forks, holds, manual runs, merge groups,
deliberate cancellations and failures inside tests. A second shortage
in that recovery workflow requires inspection. Merge groups use fresh
queue entries with the history checks above. See
[internal builds](RELEASE.md#failures) for the separate signing rules.

On an assigned Mac both iOS gates run Flutter's simulator configuration
before compiling. If Flutter reports missing Xcode build settings with
no intervening diagnostic, the gate repeats only that setup command once
on the same runner. A second failure stops the job. This recovery never
repeats compilation, tests or a signing step.

Every Linux job runs on `ubuntu-24.04`, the hosted iOS builds on `xcode-27`, never on
a `-latest` label (lint rule `runner-pinned`). GitHub's Xcode images carry one
major Xcode each (`xcode-27` runs macOS 27); `macos-26` never got Xcode 27.
Each macOS job selects one Xcode by path with `.github/actions/xcode`
(27.2, job 306): App Store Connect takes builds from the iOS 27 SDK on, and
the image's default Xcode moves with its updates. Bump it there to a newer
stable 27.x from the image's Readme, never to a beta. GitHub moves `ubuntu-latest`
to a new image without a commit of ours. On 2026-11-18 it became
ubuntu-26.04, and a rerun of main's green commit failed three jobs: lint (the
image's newer shellcheck reports SC2329), flutter (8 goldens 2 to 13 px off)
and WebKit in e2e (4) (job 302). Move to a new image in its own PR, with the
gates green on it and any golden update explained there.

### Isolated Mac CI

The optional [Mac workers](../scripts/ci/mac/) handle up to three
PRs concurrently. Each worker takes the two simulator gates for one run
together. The public repository has no way to schedule a shell on
the workstation. Keep it off [GitHub's self-hosted runner list](https://docs.github.com/en/actions/reference/security/secure-use#hardening-for-self-hosted-runners).
Signing, release uploads, certificate management and other workflows stay
on GitHub. No new environment, runner group or public webhook is needed.

On a native change, `mac` runs alongside the other jobs. When
`SNACKLIST_MAC_CI_KEY` is set, eligible PRs have up to ten minutes
for pickup. Queue and main runs have two minutes. A PR
can get one more two-minute offer on attempt two if GitHub Actions or
Peter retries the offer. The Mac independently verifies the same tree,
and both original runner shortage annotations.
A PR retry with one missing job goes straight to hosted CI. A requeued
merge group starts a new run with its own offer. Receipts from earlier
runs or attempts never count. A signed claim starts a separate 57-minute
window for both simulator gates.

An asleep, busy, unplugged, metered or resource-constrained Mac leaves
the selected jobs on `xcode-27`. So does any change the Mac cannot authorize. An unavailable
toolchain before testing sends the job back to hosted CI. Once tests
start, failed tests and missing final evidence fail CI. Use GitHub's
**Re-run failed jobs** to run on hosted Macs. This preserves the first
failure in the run history.

The installed service checks the repository and workflow IDs, live job,
protected main and required check providers. For PR runs it accepts open,
non-draft, non-stack PRs authored by `peter-trost` or `petertrost-bot` in
this repository, without a Guard approval or a limit on commits. It verifies
the live PR and branch ref, rejecting forks, moved or missing refs and holds.
The offered SHA may be the verified branch head or GitHub's live PR merge
commit, including one GitHub has since replaced when refreshing the merge ref.
For a merge commit, its second parent must be that head and its first
parent must be current main or an ancestor of current main. The exact offered
commit's tree is used and the signed receipt names that SHA. These checks are
repeated during execution.

Queue and main runs retain the existing Guard checks: a queue candidate needs
an owner-approved single-commit revision on current main, the live queue ref
and the Guard app's successful group check. A main run requires the exact
merged approval record and signed decision history. These paths also accept
official Dependabot changes under their existing rules. Forks, stack layers,
mixed groups and holds stay on hosted CI.

The controller exports the verified public tree from local Git objects
when possible, otherwise it fetches the exact commit archive from GitHub.
It sends only the archive to a free worker over its local socket.
Each worker has a separate login-disabled account, simulator
data and private dependency caches. All three can compile at the same
time. On this 24 GB Mac only one worker boots and uses a simulator at a
time. A file lock is released after each device is deleted. For every
job the helper verifies the Git tree and installed test driver checksums in a fresh directory. Builds
use normal macOS networking and Apple's standard Swift protections.
Dependencies can reach network services and files readable by that
account. The worker runs the same
`scripts/release/qualify-mac.sh ios` gates with the local Xcode 27.3 pin
and iOS 26.2 for StoreKit. Hosted Macs keep the Xcode 27.2 image pin.
Only the controller holds the status signing key. It signs both results
together for the repository, workflow, event, run, attempt and exact SHA.
Each Linux verification step checks that signature independently. The
protocol has no approval or publication action. Test logs stay local.

Follow [Mac worker setup and recovery](MAC_CI.md) to install, rehearse,
pause or replace a worker. Merging code never updates the installed
controller or grants a PR direct access to the Mac.

## Dependencies

`.github/dependabot.yml` opens grouped weekly PRs for GitHub Actions, pub
(`app/`) and npm (`e2e/`), labelled `dependencies` and `agent-ready`. Major
updates come in their own group. Renovate would also handle the Flutter,
Supabase CLI and gitleaks versions pinned in `ci.yml`, but it needs the
Renovate app installed on Peter's account.

## Measuring

`scripts/ci-timings.sh` prints per-job end times of recent successful runs,
counted from the run's start, and their median and range. With
`--steps <job>` it adds the median step durations of one job (`e2e` takes
every shard's steps, `e2e (1)` one shard's). Use it before and after a CI
change.
`scripts/ci-queue.sh [--since <date>]` lists finished pull_request runs: the
jobs that ran, the longest wait of an e2e shard for a runner, and `ci-ok`'s
end. It then counts the runs whose e2e waited more than 1 and 3 minutes
(job 309).
`scripts/ci-ios-phases.sh <run-id>...` splits each ios and ios-storekit job
of those runs (every attempt) into the phases of `scripts/gates/ios.sh`
(config, build, checks, boot, tests; DECISIONS, Job 118) and
`scripts/gates/ios-storekit.sh` (config, build, storekit_boot,
storekit_tests; job 304).

```bash
scripts/ci-timings.sh --limit 10 --steps e2e
scripts/ci-timings.sh --branch job/11-ci-flow --since 2026-10-24T18:00:00Z
```

## Measurements (job 11, October 2026)

Wall clock from the run's start to `ci-ok`, full runs (every gate), first
attempt only. Medians with the range over n runs, from `scripts/ci-timings.sh`.

| CI version | n | `ci-ok` | Limiter |
| --- | --- | --- | --- |
| Before: one job per tool group, sequential e2e setup | 15 | 6:10 (5:17-7:05) | e2e, ends at 6:05 |
| Gates, background stack start, ghcr.io images, Gradle/NDK cache | 5 | 5:44 (5:20-6:13) | e2e, ends at 5:38 |
| Plus web build during the stack start (dropped, see DECISIONS 11.11) | 5 | 5:59 (4:52-6:10) | e2e; Playwright on slow runners in 4 of 5 |
| Plus e2e in two shards | 5 | 4:38 (4:12-9:55) | e2e/ios; the 9:55 is a 6:37 apt download |
| Plus apt deps only when Chromium can't launch, no browser cache | 5 | 5:07 (4:26-5:30) | ios, ends at 5:03 (3:34-5:24) |
| Docs-only change | 1 | 0:27 | lint |

What a PR waits for now:

- A change touching `app/ios/`, `app/android/` or `app/pubspec.*` waits for
  the ios job: 9-22 min since job 118 (one build, median 13.4, n=6; median
  20.0 and up to 41 when the gate built the app twice, n=19). The rest is
  the runner: a fresh simulator's first boot takes 2-11 min.
- Any other code change waits for the slower e2e shard. Derived, not
  measured as `ci-ok`: 4:26 median (4:18-4:40) is the end time of `e2e (2)`
  in the 5 full runs above. One real filtered run so far: Dependabot's npm
  PR (#33), `ci-ok` at 3:58.
- A docs-only change waits about 30 s.
- A change to the CI definition runs everything, like a push to `main` did then.
  After a cache key changes (a Flutter bump, a new NDK), the first run on
  `main` refills the Gradle and NDK cache. The first `main` run after this
  job's merge took 6:49, android 6:43 against ~2:45 once cached. Branch runs
  read `main`'s cache, so they pay this until that run has finished.

Merging costs one CI run instead of two: before, merge-pr.sh squashed and
pushed, and the merge waited for a second full run on identical content.

Playwright itself is the noise: a full run takes ~2.9 m or ~3.8 m depending
on the runner, and on a slow runner nearly every test is 1.3-1.5× slower.

## Measurements (job 221, November 2026)

The e2e jobs' running time (the queue not counted), full suite of 271 tests.
Before: `scripts/ci-timings.sh --limit 12 --branch main --steps e2e` over
the 12 latest green `main` runs on 14 November (12:07 to 17:53 UTC), median
and range. After: five runs with four shards. Two of the commit that
introduced them (one from CI, one from `scripts/ci-e2e.sh`), two more CI
runs of that PR on its way to `main`, and the CI run of #470, which has no
ios job.

| e2e | n | Slowest shard's job | Its gate step | All shards, runner time |
| --- | --- | --- | --- | --- |
| Two shards | 12 | 19:53 (18:19-24:24) | 17:51 | 37:12 (the two medians) |
| Four shards, CI run 43632050929 | 1 | 14:55 | 13:10 | 46:28 |
| Four shards, on-demand run 43640061280 | 1 | 12:33 | 10:58 | 44:01 |
| Four shards, CI run 43664324552 | 1 | 14:25 | 12:29 | 47:16 |
| Four shards, CI run 43667672579 | 1 | 11:35 | 9:24 | 41:59 |
| Four shards, CI run 43669960494 (#470) | 1 | 12:51 | 11:11 | 44:17 |

No test failed or was retried in any of the five runs. Playwright's `--shard`
gives each shard 67 tests in file order (the 3 integration-lock tests run
after shard 1's), not equal time: the shards' Playwright time was 6:23, 5:19,
7:43 and 11:10 in the first run and 6:36, 4:39, 9:05 and 8:04 in the second.
One shard's time moved by 3 minutes between those two runs: in the first,
shard 4's tests took 24 % longer than the same tests' medians in five `main`
runs (one observation; the cause was not traced).

What a PR waits for since then:

- A change that runs e2e without the native gates waits for the slowest e2e
  shard. Its job ran 11:35 to 14:55 in the five runs, against 19:53 in the
  median before (18:19-24:24). #470 is the one such PR that ran both ways:
  `ci-ok` came 13:49 after the run's creation with four shards (run
  43669960494) and 21:24 with two (run 43645275754), one run each. By the
  filter's rule (`scripts/ci-changes.sh` of
  14 November, applied to each PR's full file list) that is 74 of the 136
  PRs merged from 7 November to 14 November 19:13 UTC; 30 more changed
  only documentation and run no e2e.
- A change that runs the native gates (the other 32: 14 for `app/ios/`,
  `app/android/`, the pubspec or the two gates' scripts, 18 for the CI
  definition) still waits for the ios job in most runs. It ran 28:45 in the
  median of the same 12 runs (11:36-32:54) and ended last in 9 of them. In
  the other 3 `e2e (2)` did (ios ended 22:36, 11:49 and 12:57 after the
  run's creation there), so a run with a fast ios job gains from four
  shards too. In CI run 43632050929 `ci-ok` came 28:37 after the run's
  start, 4 s after ios ended.

## Measurements (job 304, November 2026)

Before: PR and `main` runs from 15 to 18 November that ran every job, with
first attempts only. After: the three CI runs of #540, which also ran every
job, because the PR changes the CI definition. Times are minutes from the
run's creation (`ci-ok`), the job's own running time, and the Playwright
line of each shard ("N passed (M m)").

| Run | `ci-ok` | ios job | ios-storekit job | Slowest e2e job | Playwright per shard |
| --- | --- | --- | --- | --- | --- |
| Before, PR 44242102263 | 35.7 | 35.2 | none | (rerun) | 7.1, 4.8, 8.6, 9.5 |
| Before, PR 44236144523 | 29.3 | 28.7 | none | 16.4 | 7.5, 4.4, 9.9, 9.6 |
| Before, PR 44188358573 | 35.8 | 33.8 | none | 14.9 | |
| Before, 7 green `main` runs | 24.2-38.5 | 23.8-35.5 | none | 15.1-17.3 | |
| After, #540 run 44252828321 | 24.1 | 20.0 | 15.4 | 14.1 | 6.6, 7.5, 9.7, 9.6 |
| After, #540 run 44255892833 | 28.9 | 17.8 | 21.6 | 28.5 (apt, below) | 6.5, 7.5, 7.6, 7.8 |
| After, #540 run 44259795582 | 16.4 | 16.0 | 13.5 | 12.2 | 6.6, 7.6, 7.5, 7.6 |
| After, #540 run 44262138767 | 31.5 (macOS queue) | 16.6 | 11.9 | 14.1 | 9.6, 7.4, 7.1, 7.7 |

- **ios.** The StoreKit boot and tests (6 to 18 min before) left the ios job,
  which now ends with RunnerTests (16 to 20 min in three runs, against 24 to 35
  min). `ios-storekit` builds again and runs alongside it (13.5 to 21.6 min).
  A native run now waits for whichever of the two ends later, not for their
  sum. Two macOS jobs per native run instead of one also take two of the
  account's macOS slots. In run 44262138767 both started 14.8 min after the
  run's creation, while other jobs' macOS runs were going, so `ci-ok` came at
  31.5 min although neither job ran longer than 16.6.
- **e2e.** Each shard plans about 474 s of tests. In the old split, shard 4
  held about 1210 s of test time (median durations) and shard 2 about 540 s.
  Runners differ in speed: a whole shard's tests ran 0.86 to 1.28 times their
  medians, the same factor for every test in that shard. That is why run
  44252828321's shards 3 and 4 still took 9.6 to 9.7 min. A simulation (each
  shard's median test time times one of the 16 observed factors, drawn at
  random, 20,000 times) gives a slowest shard of 559 s at the median and 583 s at p90 with the new split,
  against 618 s and 733 s with the old one: about 1 min at the median and
  2.5 min at p90, not a flat 2 min.
- **apt.** In run 44255892833, shards 1 to 3 spent 10 to 19 min installing
  WebKit's packages. They had restored an entry that the PR's first
  pruning version saved, which held ubuntu-26.04's package versions. That
  entry was scoped to the PR, so main never saw it, and it is deleted. With
  the fixed pruning, run 44259795582's shards spent 1.7 to 2.3 min in setup.
