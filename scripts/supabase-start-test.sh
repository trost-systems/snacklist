#!/usr/bin/env bash
# Tests supabase_start_retrying (scripts/lib.sh) with a stubbed supabase CLI: a docker networking
# error stops the half-started stack and starts again, an ECR toomanyrequests retries once from
# ghcr.io, any other failure stops the run at once, and a networking error that keeps coming ends
# after three starts (issue 517). Also exercise pg_prove through the db gate.
set -euo pipefail
source "$(dirname "$0")/lib.sh"

tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
failures=0
fail() { echo "FAIL: $*" >&2; failures=$((failures + 1)); }

cat >"$tmp/supabase" <<'STUB'
#!/usr/bin/env bash
echo "$1" >>"$STUB_CALLS"
[[ $1 == start ]] || exit 0
echo "${SUPABASE_INTERNAL_IMAGE_REGISTRY:-unset}" >>"$STUB_REGS"
starts="$(grep -c '^start$' "$STUB_CALLS")"
if (( starts <= STUB_FAIL_STARTS )); then echo "$STUB_ERROR" >&2; exit 1; fi
STUB
chmod +x "$tmp/supabase"
export STUB_CALLS="$tmp/calls"
export STUB_REGS="$tmp/regs"

# $1, when set, is the registry pin the start sees. A prefix assignment on this function would
# stay in the shell after it returns, and the retry exports ghcr.io, so both are cleared here.
run() {
  : >"$STUB_CALLS"
  : >"$STUB_REGS"
  if [[ -n ${1:-} ]]; then export SUPABASE_INTERNAL_IMAGE_REGISTRY="$1"; else unset SUPABASE_INTERNAL_IMAGE_REGISTRY; fi
  code=0
  PATH="$tmp:$PATH" supabase_start_retrying >/dev/null 2>&1 || code=$?
  calls="$(paste -sd' ' "$STUB_CALLS")"
  regs="$(paste -sd' ' "$STUB_REGS")"
  unset SUPABASE_INTERNAL_IMAGE_REGISTRY
}

net='failed to start docker container "supabase_db_x": failed to set up container networking: driver failed programming external connectivity'
STUB_ERROR="$net" STUB_FAIL_STARTS=1 run
[[ $code == 0 && $calls == "start stop start" ]] || fail "one networking error: exit $code, calls '$calls'"
STUB_ERROR="$net" STUB_FAIL_STARTS=9 run
[[ $code == 1 && $calls == "start stop start stop start" ]] || fail "a networking error that stays: exit $code, calls '$calls'"
STUB_ERROR="migration failed" STUB_FAIL_STARTS=9 run
[[ $code == 1 && $calls == "start" ]] || fail "another failure was retried: exit $code, calls '$calls'"
STUB_ERROR="" STUB_FAIL_STARTS=0 run
[[ $code == 0 && $calls == "start" ]] || fail "a clean start: exit $code, calls '$calls'"

rate='Head "https://public.ecr.aws/v2/supabase/gotrue/manifests/v2.197.0": toomanyrequests: Rate exceeded'
STUB_ERROR="$rate" STUB_FAIL_STARTS=1 run public.ecr.aws
[[ $code == 0 && $calls == "start stop start" && $regs == "public.ecr.aws ghcr.io" ]] \
  || fail "one ECR rate limit: exit $code, calls '$calls', registries '$regs'"
STUB_ERROR="$rate" STUB_FAIL_STARTS=9 run public.ecr.aws
[[ $code == 1 && $calls == "start stop start" && $regs == "public.ecr.aws ghcr.io" ]] \
  || fail "a rate limit that stays after ghcr.io: exit $code, calls '$calls', registries '$regs'"
STUB_ERROR="$rate" STUB_FAIL_STARTS=9 run docker.io
[[ $code == 1 && $calls == "start" && $regs == "docker.io" ]] \
  || fail "a Docker Hub rate limit was retried: exit $code, calls '$calls', registries '$regs'"

# Exercise the real lock and the command following startup. Run 50529893446
# started from GHCR, then tried to pull pg_prove from rate-limited ECR.
mkdir -p "$tmp/repo/scripts/gates"
cp "$REPO_ROOT/scripts/gates/db.sh" "$tmp/repo/scripts/gates/"
cp "$REPO_ROOT/scripts/lib.sh" "$tmp/repo/scripts/"
cat >>"$tmp/repo/scripts/lib.sh" <<'STUB'
reserve_port_block() { :; }
project_id() { echo "db-test-$$"; }
trap 'rm -f "/tmp/fg-supabase-start-db-test-$$.lock"' EXIT
docker() { [[ $1 == ps ]]; }
supabase() {
  local registry=${SUPABASE_INTERNAL_IMAGE_REGISTRY:-unset}
  case "$*" in
    "status -o env")
      [[ -e "$STUB_CALLS.up" ]] || return 1
      printf '%s\n' 'API_URL="local"' 'PUBLISHABLE_KEY="fake"' 'MAILPIT_URL="local"'
      ;;
    start)
      echo "start@$registry" >>"$STUB_CALLS"
      if [[ $CASE == migration ]]; then echo 'migration failed' >&2; return 6; fi
      if [[ $CASE == start && $registry == public.ecr.aws ]]; then
        echo 'toomanyrequests: Data limit exceeded' >&2
        return 1
      fi
      touch "$STUB_CALLS.up"
      ;;
    "stop --no-backup") echo stop >>"$STUB_CALLS" ;;
    "test db"|"test db --output-format text")
      [[ $registry != public.ecr.aws || $* == "test db --output-format text" ]] || return 98
      echo "test@$registry" >>"$STUB_CALLS"
      if [[ $CASE == tap ]]; then echo 'not ok 1 - expected toomanyrequests: Data limit exceeded' >&2; return 7; fi
      if [[ $CASE == denied ]]; then
        echo "failed to pull docker image from all registries: $registry/supabase/pg_prove:3.36 attempt 1: access denied" >&2
        return 8
      fi
      if [[ $CASE == both || ($CASE != clean && $registry == public.ecr.aws) ]]; then
        echo "failed to pull docker image from all registries: $registry/supabase/pg_prove:3.36 attempt 1: Error response from daemon: toomanyrequests: Data limit exceeded" >&2
        return 9
      fi
      ;;
    *) return 99 ;;
  esac
}
STUB
for step in alexa-test-ca iap-local-env; do
  printf '#!/usr/bin/env bash\n:\n' >"$tmp/repo/scripts/$step.sh"
done
# Exit 42 means the db gate reached the step after pgTAP.
printf '#!/usr/bin/env bash\nexit 42\n' >"$tmp/repo/scripts/feedback-monday.sh"
chmod +x "$tmp/repo/scripts/"*.sh
gate() {
  local code=0 calls
  : >"$STUB_CALLS"
  rm -f "$STUB_CALLS.up"
  CASE=$1 SUPABASE_INTERNAL_IMAGE_REGISTRY=${4:-public.ecr.aws} \
    bash "$tmp/repo/scripts/gates/db.sh" >"$tmp/log" 2>&1 || code=$?
  calls="$(paste -sd' ' "$STUB_CALLS")"
  [[ $code == "$2" && $calls == "$3" ]] || fail "$1: exit $code, calls '$calls'"
}
gate clean 42 'start@public.ecr.aws test@public.ecr.aws'
gate migration 6 'start@public.ecr.aws'
gate start 42 'start@public.ecr.aws stop start@ghcr.io test@ghcr.io'
gate late 42 'start@public.ecr.aws test@public.ecr.aws test@ghcr.io'
gate both 9 'start@public.ecr.aws test@public.ecr.aws test@ghcr.io'
gate tap 7 'start@public.ecr.aws test@public.ecr.aws'
gate denied 8 'start@public.ecr.aws test@public.ecr.aws'
gate both 9 'start@docker.io test@docker.io' docker.io

((failures == 0)) || exit 1
echo "[supabase-start-test] stack startup, registry fallback and pg_prove: all cases pass"
