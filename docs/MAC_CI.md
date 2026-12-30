# Operating the Mac CI workers

The three workers run the [two simulator gates](CI.md#isolated-mac-ci)
for up to three approved changes at once. Keep the Mac signed in, awake
and plugged in on an unmetered connection. GitHub only receives a signed
commit status. The public repo has no runner registration, inbound
listener, access to the signing key or credentials for this Mac.

## What can run

- The installed controller uses the operator's GitHub CLI login. Its
  permissions exceed what CI needs. Never run the installer or controller
  from an unreviewed checkout. The controller checks protected main,
  repository and workflow IDs and the running job independently of the
  workflow. Queue and main runs also check the private Guard record.
- Open, non-draft, non-stack PRs by Peter or the development bot can run
  from this repository without Guard approval or a limit on commits. The
  live branch must still match the PR head. The offered commit may be that
  head or a two-parent merge whose second parent is the head and whose first
  parent is current main or an ancestor of it. Queue and main runs retain
  their Guard approval and single-revision checks, including signed decision
  history; those paths also accept eligible official Dependabot changes.
- A PR gets ten minutes for initial pickup. If both hosted jobs never
  acquire a runner, a single retry can offer them to the Mac again for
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
  during the tests and before reporting success. PR authorization uses the
  live GitHub PR and refs; queue and main authorization also checks Guard.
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
   controller. To unload the socket too, use
   `sudo launchctl bootout system/app.snacklist.native-helper` for
   the first slot and repeat with the suffixes `2` and `3`.
3. Check `$root/logs/activity.log` for claims and outcomes and
   `/private/var/snacklist-ci{,2,3}/latest.log` for each slot's last
   run. Treat test output as untrusted and redact it before sharing.
4. For an update, wait for the helpers to be idle. Review any driver
   or SDK change and update the reviewed rehearsal tree in the installer
   and controller if needed. Repeat the install steps without `account`,
   rehearse, enable and verify. A merge alone cannot change the local
   installation.
5. On suspected compromise, remove the public variable, stop the
   service, cancel affected runs and review posted statuses. Replace
   the signing key and provision a clean worker before enabling it.
