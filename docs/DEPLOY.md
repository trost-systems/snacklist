# Deploys, smoke test, rollback, keepalive

This page covers the hosted Supabase project `jdwqrallbpdbshrdhenk`: how
changes reach it, how each deploy is checked, how to roll back, and what
keeps the free project from pausing. Nightly backups and restores are in
[`BACKUP.md`](BACKUP.md). Releases of the apps are in
[`RELEASE.md`](RELEASE.md).

## Deploy

Every push to `main` that touches deployment files in `supabase/**`,
`scripts/smoke-remote.sh`, `scripts/mcp-smoke.sh`, `scripts/release/edge-inventory.mjs`
or the workflow file runs **Supabase deploy**
(`.github/workflows/supabase-deploy.yml`):

1. Migrations, through the Management API (`supabase/deploy/migrate.ts`).
   Before deploying functions, [one catalog query](../supabase/deploy/list-readiness.sql)
   verifies the independent-list and MCP batch migrations, the authenticator's
   PostgREST hook and the RPC signatures and grants for both client versions.
   It also runs when the schema is already current. It reads no account data,
   calls no list RPC and needs neither list switch enabled. A failed check
   stops the deploy before replacing functions. Applied migrations stay in place.
2. Edge functions, bundled by Supabase (`supabase functions deploy --use-api`). It deploys
   every directory under `supabase/functions/` except `_shared`, so a new function needs no list
   entry, only its `[functions.<name>]` section in `supabase/config.toml` (the shared import map,
   checked by `supabase/deploy/config_test.ts`, and `verify_jwt`).
3. Smoke test, `scripts/smoke-remote.sh` (see below). The step retries
   for about half a minute while the new version rolls out, then fails the run.
   On pushes, the deployment checks the
   [function inventory](https://supabase.com/docs/reference/api/v1-list-all-functions)
   before and after the probes. The same set of active functions must answer
   both times with identical IDs, versions, bundle hashes and `verify_jwt`
   settings. The `Verified functions` job records a digest only.

The `ops` environment limits the workflow to `main`. Only Peter can request
a manual deploy or rollback. Checks, database tests and function test files
alone skip deployment. The site gate and production preflight use the same
exclusions. The workflow downloads a specific CLI with a pinned digest.

The guides site waits for this workflow: a site build of a push that ran it
goes live only after the run has passed all three steps (see "Guides site"
below). The workflow itself waits for nothing.

## Vercel deploys from Git

Peter's decision VD1 (2026-12-30) requires Vercel's own Git integration
for the website, web app, MCP proxy, prototypes and Release Guard.
Do not deploy these projects directly with the CLI or a connector.
Do not add a GitHub Actions workflow for Vercel deploys or a `VERCEL_TOKEN`.
Keep Vercel's system environment variables exposed to the build so the
ignore commands can read the Git ref and `VERCEL_GIT_PREVIOUS_SHA`.
Exit 0 skips a build and exit 1 starts it.

### Release Guard

Once the Git configuration lands on protected `main`, configure the existing
`peter-trost/snacklist-release-guard` project in this order.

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

The Git connection replaces the local team and project ID checks and the
CLI deploy. Direct Guard deploys are disabled. `scripts/release/deploy-guard.sh`
always exits 2.

Branch configuration can change in a PR. Never grant preview builds access
to release credentials. Keep both safeguards in `vercel.json`.
`git.deploymentEnabled` disables all branches except `main`. A branch's
`ignoreCommand` can override the dashboard step. Guard's command skips
any ref other than `main`, including a missing ref. On `main` it fetches
the last successful deployment's commit if the shallow clone lacks it.
A first deploy or a failed comparison always builds. Otherwise any of
these changes triggers a build.

- Guard sources, configuration or tests under `ops/release-guard/`
- The listing generator, Fastlane metadata, store media or brand avatar
- Site fonts and licences, design tokens or web app icons
- Release helpers, `.fvmrc` or the CI, review gate and rollout gate workflows
  read by the unit tests

Vercel runs `npm ci --ignore-scripts`, `npm audit --omit=dev --audit-level=high`
and `npm test`. Ruby verifies the listing against its reviewed digest and
generates the gallery with ffmpeg. If ffmpeg is missing, the build verifies
the pinned Linux download's SHA-256 before unpacking it. The build copies
the shared assets and writes only the public commit SHA from
`VERCEL_GIT_COMMIT_SHA` to `public/guard-revision.json`.

Git supplies tracked sources and `.vercelignore` excludes `.env*`. The build
checks for untracked inputs when the Git index is available. It rejects
links, prebuilt assets and unexpected file types or paths in `api/`, `lib/`
and `public/`. Vercel serves only `public/` as static files and builds the
`api/` functions separately. Tests stay outside both.

CI's lint gate (`scripts/gates/lint.sh`) runs Guard's unit tests. Existing CI
does not run the Guard Playwright check `ops/release-guard/test/ui.mjs`. Run
the browser check locally because the Vercel build lacks Playwright from `e2e/`
and Chromium. With
those, Ruby and ffmpeg installed, start in `ops/release-guard` in a clean
checkout and run `npm ci --ignore-scripts`, `bash build.sh` and `node test/ui.mjs`.

After each Git deployment, run the production health check manually.

```sh
curl -fsS https://snacklist-release-guard.vercel.app/api/health | jq -e '.ready == true'
```

### Protected prototype previews

Connect `family-groceries-design` to the repository with Root Directory
`prototypes`, Production Branch `main` and Deployment Protection on for
previews. Create a `prototype/<name>` branch for each prototype. Put its
static entry point at `prototypes/index.html` and its assets alongside it.
Vercel serves this directory directly. In `prototypes/vercel.json`, the
[`git.deploymentEnabled` rules](https://vercel.com/docs/project-configuration/git-configuration)
disable all branches with `**` and enable `prototype/*`. A matching `true`
rule wins. The first preview checks `prototypes/` for changes since the
branch's merge base with `main`, fetching history if needed. Later pushes
compare with the last successful deployment. Unchanged files skip the
build. If the comparison commit is unavailable,
Vercel builds. Use the protected preview URL and never promote a prototype
to production.

### Retired Nexus

`hummlist-nexus` has been dormant since 2026-12-02. Its Hetzner publisher
is retired. Leave it disconnected. Both `cron.sh` and `publish.sh --deploy`
refuse deployment with exit 2. Run `nexus/scripts/publish.sh` without
arguments for a local build.

## Web app

The Git-linked Vercel project `peter-trost/family-groceries` accepts
production web from `release`. The guard checks both live stores before
moving the branch. [Operating Snacklist releases](RELEASE_AUTOMATION.md)
has the sequence and recovery steps.

| Address | Deployment | Access |
| --- | --- | --- |
| `https://preview.app.hummlist.com` (no `preview.app.snacklist.app` yet: that domain is not set up in Vercel) | frozen: the last build of `main` from before 2026-11-09, since `main` no longer builds (a branch domain on `main`) | Vercel Authentication: members of the Vercel team only, or a share link |
| `https://app.snacklist.app` and `https://app.hummlist.com` (alias `family-groceries-pied.vercel.app`) | the newest build of the `release` branch, Vercel's production branch | everyone |
| `https://family-groceries-git-<branch>-peter-trost.vercel.app` | frozen: no branch builds since 2026-11-09 | Vercel Authentication |

### Build skips

`scripts/vercel-ignore.sh` skips other Git branches. A production release
always consumes the approved archive, even if the source change is small.
`scripts/vercel.sh` runs `node scripts/release/web.mjs install` in production
only on `release`. It downloads the exact artifact through the guard,
verifies the archive and version, uploads
source maps when configured and removes the maps before serving the app.
The staging job injects chunk IDs before the startup test. The installer
checks the digest of every served asset again after removing the maps.
Use Vercel's team OIDC issuer for the production app. The guard checks the
short-lived build identity against the project ID, team ID, audience and
production environment before issuing the download URL. Never forward the
token to artifact storage. No Vercel token is needed in GitHub.

Keep automatic domain assignment enabled on the app project and Git fork
protection on. Only the guard installation may update `release`. It cannot
force-push, delete it or waive `ci-ok`. After deployment, verify
`/release.json`, `/version.json`, the two `.well-known` associations and
the bootstrap. A failed origin check prevents the release record.

Use Instant Rollback on the last known good Vercel deployment for an
emergency. Verify the app origin and undo the rollback once a corrected
candidate is ready. Do not rewind the Git branch.

Sign-in on the preview: Google and Apple go through the Supabase redirect
flow ([`AUTH.md`](AUTH.md)), so the only setting is the hosted redirect
allow list, which has `https://preview.app.hummlist.com/**`. The phone apps'
invite links point at `https://app.snacklist.app` (`APP_URL`, since job 174);
Hummlist builds keep `https://app.hummlist.com`.

## Guides site on snacklist.app

The Vercel project `hummlist-site` (Root Directory `site`, `site/vercel.json`)
builds from `main` if `site/` or any of the inputs below has changed since
the last successful deployment. This publishes the landing pages
`/de` and `/en` (where `/` redirects by `Accept-Language`), the guides, the
changelog and the legal pages on `https://snacklist.app`. The host rules
redirect `www.snacklist.app`, `hummlist.com`, `www.hummlist.com` and
`hummlist-site.vercel.app` there. The pages name snacklist.app as canonical
(`siteUrl` in `site/config.json`). All other branches skip the build, so
check a site change locally with `npm run build` in `site/`.

Keep **Include files outside the root directory in the Build Step** on.
Each of these inputs can trigger a build on its own.

- `releases/releases.json` and `app/pubspec.yaml` determine which versioned
  guides and sections production shows (`site/README.md`, "Live version").
- `releases/flags.json` controls holds and the public API rollout.
- `docs/store/BRAND_LIVE.md` controls the assistant listing card.
- `docs/api/openapi.yaml` is published when the public API is on.
- Production validates drafts in `releases/changelog/*.json` even though
  it hides them. The build ignores `pending.json` and `rewords.json`.

A public release changes what the site shows through the same path: the
**Public release record** workflow commits the new entry to `main`
([`RELEASE.md`](RELEASE.md), "Public releases"), and that push is the
production build with the new live version. No deploy hook or Vercel token
is involved.

### The site waits for Supabase deploy

A site page can describe a function or a policy that only the same commit
deploys, so the site must not go live before the functions (job 209). The
site's `ignoreCommand` (`site/vercel.json`) runs `site/scripts/supabase-gate.mjs`
before the build:

- It lists the commits since the live site (`VERCEL_GIT_PREVIOUS_SHA`, the
  last successful production deployment, up to this commit). Vercel clones
  10 commits deep; when the live site's commit is further back (after a run
  of ERROR builds, say), the gate fetches more history from GitHub, up to
  850 commits. If it still cannot reach that commit, it exits 2: checking
  only this commit would skip an earlier commit whose run failed. Check
  **Supabase deploy** for the commits in between, then Redeploy with the
  Ignore Build Step off.
- None of them touches the workflow's paths (`DEPLOY_PATHS` in the script;
  a site test keeps it equal to `on.push.paths`): the site builds at once.
  This is the case for a site-only push.
- Otherwise it asks the GitHub API for the **Supabase deploy** runs with
  `event=push` on `main`, takes the run of the newest of those commits, and
  polls every 30 s. When this commit itself touches the paths, only its own
  run counts, so a site never goes live on an earlier commit's run. A
  rollback dispatch (`ref`) is a `workflow_dispatch` run and never counts.
- The run succeeded (migrations, functions and smoke test): the site builds
  and goes live.
- The run failed or was cancelled, or 25 minutes passed: the gate exits 2,
  the deployment ends in ERROR and the last good site stays live. Vercel's
  build limit is 45 minutes.

A site-only push that follows a mixed push before that push's site is live
waits for the mixed push's run too: it carries the same pages. Once the site
of a commit with a green run is live, later site-only pushes no longer wait
for anything. A commit whose message has a skip-CI marker (or the
`skip-checks: true` trailer) starts no run; the gate then waits 90 s for one
and builds.

When a mixed push and a site-only push behind it both wait on the same run,
both open when it turns green, about 30 s apart at most. If the older one
finished last and took the domains, the next push corrects it; or promote the
newer deployment in Vercel.

After a failed run, the site of that commit stays off production. Fix
forward: the next push's run succeeds and its site carries both changes. If
the run is rerun green instead, select **Redeploy** on the ERROR deployment
in the Vercel project `hummlist-site` (keep "Use project's Ignore Build
Step" on), and the gate passes. To publish a site past a failing Supabase
deploy on purpose, Redeploy with that box off.

The gate calls the GitHub API without a token (60 requests per hour per
address; a normal deploy needs about 10, and a spent limit makes the gate
sleep until its reset). Vercel's build machines share addresses with other
customers, so a spent limit is not ours to prevent: a read-only GitHub token
in the project's environment variable `GITHUB_ACTIONS_READ_TOKEN` lifts it,
and is recommended ([`NEEDS_PETER.md`](NEEDS_PETER.md), "Job 209"). Without
it, the sign is `GitHub answered 403` with `remaining 0` in the build log. A waiting build holds one of
the team's concurrent build slots, so an app or MCP proxy build may queue
behind it for those minutes.

To check the gate locally, set `LIVE_SHA` to the last successful site's
commit and run this from a checkout of the proposed `main` revision.

```bash
cd site
VERCEL_GIT_COMMIT_REF=main VERCEL_GIT_PREVIOUS_SHA="$LIVE_SHA" \
  node scripts/supabase-gate.mjs; echo "exit $?"   # 0 skips, 1 builds, 2 fails closed
```

The gate skips unchanged site inputs before polling GitHub. For changed
inputs it checks all commits since the live deployment, including pushes
that skipped a site build, and follows run pages to find the covering push.
A successful newer backend run supersedes earlier failures. If a later
backend change has no run yet, the gate waits for it; the search limit fails
closed. A first deployment without a previous SHA checks the current commit.

## MCP and API proxy

Keep `hummlist-mcp` linked with Root Directory `mcp-proxy`, production
from `main` and branch previews enabled. The `ignoreCommand` in
`mcp-proxy/vercel.json` supersedes the dashboard's `HEAD^` comparison.
Production and previews skip when `mcp-proxy/` matches the last successful
deployment. On a first preview with no previous SHA, the comparison uses
the branch's merge base with `main`. The command fetches a missing
`origin/main` and deepens the preview history if needed. The first
production deployment always builds. An unavailable comparison commit
is fetched at depth one; if the fetch fails, the build starts. The prototype
ignore command uses the same fetch fallback for a missing previous SHA. These
commands and Guard fetch from `origin` when present, otherwise from the public
GitHub repository identified by Vercel's repository owner and slug (defaulting
to `trost-systems/snacklist`).

## Smoke test

`scripts/smoke-remote.sh [project URL]` checks a deployed project. It
sends no credentials, writes nothing and prints `PASS` or `FAIL` per
check. It exits 1 if any check fails. The one exception is the opt-in
`SMOKE_PUBLIC_API=1` part in the table.

| Check | Passes when |
| --- | --- |
| `GET /functions/v1/health` | 200 and `{"ok": true, "database": true}`: the function read from Postgres. |
| `POST /functions/v1/voice` with a made-up bearer token | 401 and `WWW-Authenticate: Bearer`. |
| `scripts/mcp-smoke.sh <project>/functions/v1/mcp` | Its discovery checks pass: 401 without a token and with a made-up one, both pointing at the metadata on the same host; the metadata names the endpoint as `resource`; the authorization server's metadata has the authorize, token and registration endpoints. `initialize` + `tools/list` report `SKIP` (no token in CI; set `MCP_SMOKE_TOKEN` to run them). |
| `POST /functions/v1/push` with a made-up `x-push-secret` | 503 `not_configured` until Ops sets `PUSH_SEND_SECRET`, 401 `unauthorized` after ([`PUSH.md`](PUSH.md)). |
| `GET /functions/v1/api/v1/items` without a key | 404 `not_found` while `app_switches.public_api` is off, 401 `missing_token` once it is on ([`API.md`](API.md)). |
| The same with `SMOKE_PUBLIC_API=1`, for the day the API is switched on | 401 `missing_token`; then unknown keys, each with another made-up address in `X-Forwarded-For` and `X-Real-IP`, get 401 until a 429 `auth_throttled` by request 21: the limit counts the gateway's address, not a header the client sets. This part writes the caller's failure count: unknown keys from that address get 429 for up to 10 minutes, valid keys go on working. Run it once: a second run within those 10 minutes gets its 429 at the first request and fails, since that shows nothing about the headers. |

The public MCP URL `https://mcp.snacklist.app` (also `https://mcp.hummlist.com`) is a Vercel proxy in front of
the same function ([`MCP.md`](MCP.md#public-url-mcpsnacklistapp)). It needs no
deploy of its own beyond Vercel building `mcp-proxy/` from `main`; check it
with `scripts/mcp-smoke.sh https://mcp.snacklist.app`.

The same Vercel project, `hummlist-mcp`, serves the public REST API at
`https://api.snacklist.app/v1`: its first rewrite sends every path on that host to the `api`
function with the marker `via=api-snacklist` ([`mcp-proxy/README.md`](../mcp-proxy/README.md#apisnacklistapp)).
One step by hand, once: the lead adds the domain `api.snacklist.app` to `hummlist-mcp` in the
Vercel dashboard (Settings, Domains). The wildcard DNS record already points at Vercel; until the
domain is attached the host answers `DEPLOYMENT_NOT_FOUND`. Then check it with
`scripts/api-proxy-smoke.sh https://api.snacklist.app/v1`: without a key, `GET /items` gets 401
`missing_token` (404 `not_found` while `app_switches.public_api` is off) with
`Cache-Control: no-store` and no cache hit; with `API_SMOKE_KEY=fgp_…` (a read key, never printed)
also `/categories?via=smoke` answers 200 (the proxy's marker arrives, so every `via` is dropped)
and `/items?limit=abc` 400 `validation_failed` (the caller's query arrives). It cannot show from
one machine that callers get separate unknown-key budgets; the api tests cover that.

Run it from any machine with `curl` and `jq`:

```bash
scripts/smoke-remote.sh                                  # production
scripts/smoke-remote.sh http://127.0.0.1:54321           # local stack
SMOKE_PUBLIC_API=1 scripts/smoke-remote.sh               # production, once the public API is on
```

## Roll back edge functions

1. Find the last good commit on `main`, for example in the history of
   the **Supabase deploy** runs.
2. Open the Actions tab, select **Supabase deploy**, then select **Run
   workflow** on `main`.
3. Enter the commit SHA in `ref` and run.

Or from a shell:

```bash
gh workflow run supabase-deploy.yml -R trost-systems/snacklist --ref main -f ref=<sha>
```

The run checks out that commit, deploys its edge functions and runs that
commit's own `scripts/smoke-remote.sh`. It skips migrations, and the site
does not wait for it or move with it. It refuses:

- a SHA that is not on `main`, so only reviewed code reaches production;
- a commit older than `scripts/smoke-remote.sh` (job 13), because it
  cannot be smoke-tested. Those versions of `health` never queried
  Postgres, and their `mcp` lost its `WWW-Authenticate` header on the
  hosted gateway.

What a rollback does not change:

- The database. Older functions run against the newer schema. That works
  because migrations stay backward compatible (CLAUDE.md, squawk compat
  rules): old app builds in the stores need the same guarantee.
- A function that did not exist at that commit. It keeps its current
  version.

Once Snacklist Premium is on sale, do not roll `purchases` back past job
185 (`20261112232617_per_user_premium.sql`). An older `purchases` treats
every App User ID as a household: a purchase from a new build (a user id)
gets `no_household`, answers 200, and RevenueCat never sends it again.

Public release checks compare the live function inventory to the last
applicable push deployment. A manual rollback or a console change will
stop publication even if the basic probes still pass. Pause any active
release first. Land a correction that triggers a fresh deployment on
`main`. If a freeze prevented the push run from being created, re-enable
the workflow in the agreed deployment window **before** merging a reviewed
backend change. Verify the resulting push run on that exact commit.
If the current code was already correct and its push run exists, rerun **all jobs** of its
most recent applicable `Supabase deploy` push and confirm the digest and
smoke test. A manual dispatch does not issue this receipt. Only resume
publication after checking the restored backend.

## Roll back the database: fix forward

Migrations are forward-only. Production has already run every migration
on `main`, and the deploy refuses a migration that sorts before the
newest one (CLAUDE.md, "schema check: history"). To undo a migration:

1. Write a new migration that reverses the change, for example
   `supabase migration new revert_<name>`. Restore a dropped function or
   policy from the old migration's text. Don't edit or delete the old
   migration.
2. Keep it backward compatible: the squawk rules in `scripts/lint.sh`
   apply to the revert too.
3. If the migration lost data, restore last night's backup
   ([`BACKUP.md`](BACKUP.md)) after the revert has landed.
4. Land it like any PR. The deploy applies it.

## Keepalive

Supabase pauses a free project after 7 days without enough database
activity (sources in `DECISIONS.md`, job 13). **Keepalive**
(`.github/workflows/keepalive.yml`) runs daily at 05:23 UTC and on
demand. It calls `health`, which runs one read-only query
(`select exists (select from public.classifier_terms)`, the shared seed
dictionary, no user data). It fails if the project or its database does
not answer. A failed run opens the issue "Keepalive failed", naming the step
that failed, or comments on it if it is already open. The
next green run closes it. GitHub mails a scheduled run's failure only to
whoever last edited its cron line (the bot account), so the issue is the
signal for Peter: watch the repository's issues.

A second step posts to `feedback-screenshots/sweep`, which removes the screenshots of deleted
feedback notes and uploads that never got a note (`docs/FEEDBACK.md`, "Screenshots"). It needs
no secret. The step fails on anything but 200 with `{"removed": n}`, and the issue names it.

GitHub disables scheduled workflows in a public repository after 60 days
without repository activity, and never turns them back on by itself.
What guarantees the schedule:

- Every push to `main` re-enables it (CI maintenance job `keepalive-schedule`). A push
  is also repository activity, so the clock restarts.
- If nothing is pushed for 60 days and the schedule goes off, the Actions
  page shows "This scheduled workflow is disabled". Supabase also emails
  the owner before it pauses the project. Then run the commands below.

Best effort on top: each keepalive run re-enables its own workflow
(`gh workflow enable`, allowed by `permissions: actions: write`). Some
tools claim that restarts GitHub's 60-day clock. GitHub doesn't document
it, so don't rely on it.

```bash
gh workflow enable keepalive.yml -R trost-systems/family-groceries
gh workflow run keepalive.yml -R trost-systems/family-groceries
```

### If the project was paused

Supabase emails the project owner before it pauses a project. A paused
project can be restored for up to a year:

1. Open https://supabase.com/dashboard/project/jdwqrallbpdbshrdhenk.
2. Select **Resume project** and wait until the status is healthy.
3. Run `gh workflow run keepalive.yml -R trost-systems/family-groceries`
   or `scripts/smoke-remote.sh` and check that it passes.
