#!/usr/bin/env bash
# Disposable GitHub Actions service only. Disconnect external interfaces before
# SQL/host fixture execution. Host test processes share the service's loopback.
set -euo pipefail
test "${GITHUB_ACTIONS:-}" = true
test "${GITHUB_REF_NAME:-}" = work/perfection-combined-validation-20261212
: "${PG_CONTAINER:?}" "${PG_DATABASE:?}" "${RUNNER_TEMP:?}" "${GITHUB_WORKSPACE:?}"
[[ "$PG_CONTAINER" =~ ^[a-f0-9]{64}$ ]]
case "$PG_DATABASE" in bringmyweb_acl_fixture|publishing_fixture|affiliate_fixture|postgres) ;; *) echo 'Unexpected fixture database'; exit 1;; esac
test "$(docker inspect --type container --format '{{.Id}}' "$PG_CONTAINER")" = "$PG_CONTAINER"
case "$(docker inspect --format '{{.Config.Image}}' "$PG_CONTAINER")" in postgres:17|postgres:17.11|postgres:17.12) ;; *) echo 'Unexpected PostgreSQL image'; exit 1;; esac
config=$(docker inspect --format '{{range .Config.Env}}{{println .}}{{end}}' "$PG_CONTAINER")
grep -Fxq 'POSTGRES_PASSWORD=disposable_fixture_only' <<< "$config"
if [ "$PG_DATABASE" != postgres ]; then grep -Fxq "POSTGRES_DB=$PG_DATABASE" <<< "$config"; fi
test "$(docker inspect --format '{{.State.Running}}' "$PG_CONTAINER")" = true
pid=$(docker inspect --format '{{.State.Pid}}' "$PG_CONTAINER")
[[ "$pid" =~ ^[1-9][0-9]*$ ]]
test "$(sudo readlink "/proc/$pid/ns/net")" != "$(readlink /proc/self/ns/net)"
unset config
assert_isolated(){
  test "$(sudo nsenter -t "$pid" -n -- ip -o link show | wc -l)" -eq 1
  sudo nsenter -t "$pid" -n -- ip -o link show lo | grep -q 'UP'
  # Check command success separately from route-table emptiness.
  local routes4 routes6
  routes4=$(sudo nsenter -t "$pid" -n -- ip -4 route show default)
  routes6=$(sudo nsenter -t "$pid" -n -- ip -6 route show default)
  test -z "$routes4"
  test -z "$routes6"
  if sudo nsenter -t "$pid" -n -- ip -4 route get 192.0.2.1 >/dev/null 2>&1; then echo 'External IPv4 route exists'; exit 1; fi
  if sudo nsenter -t "$pid" -n -- ip -6 route get 2001:db8::1 >/dev/null 2>&1; then echo 'External IPv6 route exists'; exit 1; fi
}
case "${1:-run}" in
 isolate)
  networks=$(docker inspect --format '{{range $key, $value := .NetworkSettings.Networks}}{{println $key}}{{end}}' "$PG_CONTAINER")
  while IFS= read -r network; do
   [ -n "$network" ] || continue
   [[ "$network" =~ ^[A-Za-z0-9_.-]+$ ]]
   docker network disconnect "$network" "$PG_CONTAINER"
  done <<< "$networks"
  assert_isolated
  version=$(docker exec "$PG_CONTAINER" psql -X -U postgres -d "$PG_DATABASE" -v ON_ERROR_STOP=1 -qAtc 'show server_version_num')
  [[ "$version" =~ ^17[0-9]{4}$ ]]
  stage=$(mktemp -d "$RUNNER_TEMP/bmw-pg-stage.XXXXXX")
  mkdir -p "$stage/bin" "$stage/sql"
  cp "$GITHUB_WORKSPACE/scripts/combined-local-psql.py" "$stage/bin/docker"
  chmod 700 "$stage/bin/docker"
  python3 -m py_compile "$stage/bin/docker"
  printf 'PG_CONTAINER=%s\nPG_DATABASE=%s\nPG_FIXTURE_STAGE=%s\n' "$PG_CONTAINER" "$PG_DATABASE" "$stage" >> "${GITHUB_ENV:?}"
  ;;
 run)
  assert_isolated
  body=$(mktemp "$RUNNER_TEMP/bmw-pg.XXXXXX")
  trap 'rm -f "$body"' EXIT
  cat > "$body"; bash -n "$body"
  : "${PG_FIXTURE_STAGE:?}"
  stage=$(realpath "$PG_FIXTURE_STAGE")
  [[ "$stage" == "$RUNNER_TEMP"/bmw-pg-stage.* ]]
  test -x "$stage/bin/docker"
  cd "$GITHUB_WORKSPACE"
  # The reviewed compatibility adapter routes psql to the service loopback.
  # Mask the host Docker socket and disable privilege escalation in this runtime.
  sudo nsenter -t "$pid" -n -- unshare --mount --propagation private bash -c '
    set -euo pipefail
    for socket in /run/docker.sock /var/run/docker.sock; do
      if [ -S "$socket" ]; then mount --bind /dev/null "$socket"; fi
      test ! -S "$socket"
    done
    exec runuser -u "$1" -- setpriv --no-new-privs env -i "${@:2}"
  ' bmw-pg "$(id -un)" \
    "PATH=$stage/bin:$PATH" "HOME=$HOME" "USER=$(id -un)" "LANG=C.UTF-8" "CI=true" \
    "GITHUB_ACTIONS=true" "GITHUB_REF_NAME=$GITHUB_REF_NAME" "GITHUB_WORKSPACE=$GITHUB_WORKSPACE" \
    "RUNNER_TEMP=$RUNNER_TEMP" "TMPDIR=$RUNNER_TEMP" "PG_CONTAINER=$PG_CONTAINER" "PG_DATABASE=$PG_DATABASE" \
    "PG_FIXTURE_STAGE=$stage" "PGHOST=127.0.0.1" "PGPORT=5432" "PGPASSWORD=disposable_fixture_only" "PGCONNECT_TIMEOUT=5" "PGSSLMODE=disable" \
    bash "$body"
  assert_isolated
  ;;
 *) echo 'Unknown fixture mode'; exit 1;;
esac
