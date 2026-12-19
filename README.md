# Snacklist (family-groceries)

A shared grocery list for one household. Open the app and the cursor is
already in the "Was fehlt?" field with the list beneath it. Items sort
themselves into store-route categories, ticking one off removes it on every
phone at once, and an undo is one tap away.

Flutter (iOS, Android, web) on Supabase. See [`docs/SPEC.md`](docs/SPEC.md)
for the full product spec, [`docs/FEATURE_MAP.md`](docs/FEATURE_MAP.md) for what the app does today.

## Quick start

```bash
scripts/bootstrap.sh          # Flutter, Docker, Supabase CLI, Deno, gitleaks, Playwright
scripts/dev.sh                # local Supabase + web app on http://127.0.0.1:3000
scripts/verify.sh             # every CI gate (scripts/gates/), incl. Playwright e2e
scripts/fg help               # the verification CLI: drive the app, seed test accounts, multi-client sync
```

The root [`.fvmrc`](.fvmrc) pins the stable Flutter SDK. With FVM installed,
run `fvm install` from the root and `fvm flutter` commands in `app/`. The
generated `.fvm/` directory stays local. See [CI](docs/CI.md#the-local-loop)
for SDK selection in the shell scripts.

Local mail (magic links) lands in Mailpit at http://127.0.0.1:54324.
`scripts/dev.sh --stop` stops the local stack.

## Repository

| Path | What |
| --- | --- |
| `app/` | Flutter app |
| `supabase/` | migrations, pgTAP tests, edge functions, local config |
| `e2e/` | Playwright tests against the web build |
| `scripts/` | bootstrap, dev, verify, `fg` (verification CLI) |
| `test/fixtures/` | test account scenarios for `fg seed` (`docs/TEST_FIXTURES.md`) |
| `docs/` | spec, decisions, open items for Peter, emotely reuse notes |

## Configuration

The app defaults to the hosted project `jdwqrallbpdbshrdhenk` with its public
publishable key. Point it elsewhere with
`--dart-define=SUPABASE_URL=... --dart-define=SUPABASE_PUBLISHABLE_KEY=...`.
The admin credential `SUPABASE_ACCESS_TOKEN` never goes in the repo. The
deploy talks only to the Management API, so it needs no database password.
See [`.env.example`](.env.example) and
[`docs/NEEDS_PETER.md`](docs/NEEDS_PETER.md).
