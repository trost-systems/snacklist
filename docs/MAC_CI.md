# Operating the Mac CI workers

The three workers run the iOS and StoreKit simulator gates
for up to three changes at once. Keep the Mac signed in, awake
and plugged in on an unmetered connection. GitHub only receives a signed
commit status. The public repo has no runner registration, inbound
listener, access to the signing key or credentials for this Mac.

## What can run

The controller keeps third-party pull requests off the Mac. Workers run
in isolated accounts. Only trusted actors can merge into protected
`main`, so the controller trusts everything already on it. It never
walks the activity history of `main` or any other branch besides the PR head.

- The installed controller uses the operator's GitHub CLI login. Its
  permissions exceed what CI needs. Never run the installer or controller
  from an unreviewed checkout. The controller independently checks the
  repository, workflow and running job. Both the doctor and the worker
  require protected `main` with `ci-ok` from GitHub Actions (integration
  `15368`), deletion protection and a ban on non-fast-forward pushes.
  They need no Release Guard access or merge queue.
- A `pull_request` run needs an open, ready PR into `main`. Its head
  repository ID must match this repository. Forks, stacks and PRs labelled
  `do-not-merge` stay on hosted CI. The PR author, original run actor and
  every actor on the current branch since its latest creation must have
  one of two numeric GitHub IDs, `17020705` (peter-trost) or `341616691`
  (petertrost-bot).
- The controller requests activity for exactly `refs/heads/<PR head ref>`,
  newest first. Starting at the verified live head SHA, each matching
  event's `after` must equal the expected SHA. A `push` or `force_push`
  sets the next expected SHA to its nonzero `before`. The chain is complete
  only when it reaches a trusted `branch_creation` with an all-zero
  `before`. The check stops there. Earlier lifetimes of the same name and
  events on other refs are irrelevant, even if they share commits.
  A missing creation, broken chain, intervening deletion, unexpected
  event type, missing or untrusted actor ID, or API error leaves the
  offer on hosted CI.
- The offer must name the current PR head or a two-parent merge of that
  head into current `main` or an ancestor of it. If the head already
  includes the offered base, the merge tree must equal the head tree.
  This still works after `main` advances. For divergent branches, GitHub's
  `refs/pull/<number>/merge` must confirm both parents and the exact tree.
  If GitHub has replaced that merge with one on a different base, the
  worker declines the offer.
- Pushes and scheduled runs on `main`, plus manual runs Peter starts on
  `main`, qualify only while both the run and offered SHA match its live
  protected tip. Merge groups cannot use the local Mac.
- A PR gets ten minutes for initial pickup. If neither hosted job acquires
  a runner, Peter or GitHub Actions can retry the same offer once for
  two minutes. The controller checks both shortage annotations and
  applies the same authorization checks as the initial offer. A partial
  failure stays on hosted CI.
- Each launchd socket accepts connections only from the installing user.
  The corresponding service verifies the peer and runs as a hidden
  non-admin account with no login shell. It accepts a tree ID, size and
  public source archive. It cannot run commands named by callers.
- The controller exports the verified Git tree using local objects in an
  empty bare repo. It ignores operator working files, hooks and Git config.
  If the objects are missing, it fetches the GitHub archive for that SHA.
  The helper verifies the full tree and the checksums of the installed
  test drivers. Authorization is checked again before executing project code,
  during the tests and before reporting success.
- Each account has its own SDK, package caches and simulator data.
  Each checkout and temporary directory is fresh. The three accounts
  cannot traverse the operator's home or one another's homes. They receive
  no operator environment, GitHub token or store credentials.
- Authorized code uses normal macOS networking and Apple's standard Swift
  protections. It can reach local services, readable shared drives and
  other resources accessible to its account. Its caches persist. Only
  run trusted code and dependencies. Keep all test input synthetic.
  Signing and store uploads stay on GitHub.

## Install from a reviewed revision

Use an Apple Silicon Mac with stable Xcode 27.3, the iOS 27 and 26.2
simulator runtimes and first-launch setup completed. Use Node 24 or
newer, an owner login at `/opt/homebrew/bin/gh`, and Ruby with Bundler
4.0.23, jq and Git on the worker PATH. Run the following in the repository
root. No sudoers rule or worker password is needed.

```bash
set -euo pipefail
umask 077
for slot in 1 2 3; do
  # Only on first installation. Existing accounts are never adopted.
  sudo /usr/bin/python3 -I -B -S scripts/ci/mac/provision.py account "$slot"
  sudo /usr/bin/python3 -I -B -S scripts/ci/mac/provision.py install "$slot"
done
scripts/ci/mac/install.sh --install
scripts/ci/mac/install.sh --rehearse
```

The installer pins the gate scripts, SDK selectors and Ruby dependencies
in a root-owned checksum file. The rehearsal uses a temporary Git index
based on protected #975 with the simulator setup and corrected Swift
locks. The controller only accepts the pinned rehearsal tree. It runs
the same checkout verification, account checks and tests without
posting any GitHub result. Append a slot number to `--rehearse` to test
one account. Every installation invalidates previous rehearsals.

Each worker downloads and verifies Flutter on first use. Later builds
use its private Flutter, Pub, Bundler and SwiftPM caches. The worker runs
Pub with lockfile enforcement and Bundler in frozen mode. Both Swift
lockfiles must agree. Changing a lock during the build fails the job.
Ordinary dependency version changes require no cache preparation.

## Enable after all three slots pass

```bash
scripts/ci/mac/install.sh --enable
scripts/ci/mac/install.sh --status
root="$HOME/Library/Application Support/SnacklistNativeCI"
key=$(node "$root/lib/service.mjs" pair)
gh variable set SNACKLIST_MAC_CI_KEY --body "$key" --repo trost-systems/snacklist
```

The repository variable contains just the Ed25519 public key. Keep
`mac.pem` private. The LaunchAgent checks GitHub every 20 seconds when
idle. It normally exits between checks. After pairing, `--status`
should show three successful rehearsals and a matching verification key.

The controller reserves one slot per run. It declines new work on
battery, under memory pressure, and on unknown, metered or constrained
networks. One, two and three active slots need at least 55, 80 and 105
GiB free disk space and 20%, 30% and 40% free memory respectively as
reported by `memory_pressure -Q`. Each simulator build uses two compiler
jobs. A drop in capacity leaves current tests running.

The workers compile concurrently, then share a single simulator slot.
Three live iOS 27 devices caused memory pressure during rehearsal.
The first worker installation creates the read-only file
`/private/var/snacklist-ci/simulator.lock`. Each gate takes an exclusive
lock after compilation and releases it after deleting its device. A
worker can build for StoreKit while another runs iOS tests. The file
stays in place when idle. Never remove it to clear a wait.

## Pause, diagnose or update

1. Remove `SNACKLIST_MAC_CI_KEY` to send new work directly to hosted
   Macs. Finish or cancel active jobs first. Missing evidence after
   testing begins fails CI. **Re-run failed jobs** uses hosted Macs.
2. Run `scripts/ci/mac/install.sh --stop` to unload the per-user
   controller. It waits up to 90 seconds for launchd to remove the service
   and succeeds if already stopped. Only `launchctl print` exit code 113
   confirms that the service is absent. A timeout or another lookup
   error leaves the plist in place. Check the service before reinstalling.
   To unload the socket too, use
   `sudo launchctl bootout system/app.snacklist.native-helper` for
   the first slot and repeat with the suffixes `2` and `3`.
3. Check `$root/logs/activity.log` for claims and outcomes and
   `/private/var/snacklist-ci{,2,3}/latest.log` for each slot's last
   run. Treat test output as untrusted and redact it before sharing.
4. For a controller-only update, wait for the helpers to be idle and
   run `scripts/ci/mac/install.sh` with `--install`, `--rehearse`, `--enable`
   and `--status` in order. Leave the provisioned helpers in place.
   Restore the public key as above and verify pairing with `--status`.
   For changes to helpers, drivers or SDKs, review the changes and update
   the pinned rehearsal tree if needed. Repeat the install steps without
   `account`, rehearse, enable and verify. A merge alone cannot change
   the local installation.
5. On suspected compromise, remove the public variable, stop the
   service, cancel affected runs and review posted statuses. Replace
   the signing key and provision a clean worker before enabling it.
