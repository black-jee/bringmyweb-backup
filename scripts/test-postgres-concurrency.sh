#!/usr/bin/env bash
set -euo pipefail

: "${DATABASE_URL:?DATABASE_URL must point to the disposable local PostgreSQL database}"
command -v psql >/dev/null
psql "$DATABASE_URL" -XAtq -v ON_ERROR_STOP=1 -c "select 1" >/dev/null

work_dir="$(mktemp -d)"
holder_pid=""
write_pid=""
user_id=""
cleanup() {
  [[ -n "$holder_pid" ]] && kill "$holder_pid" 2>/dev/null || true
  [[ -n "$write_pid" ]] && kill "$write_pid" 2>/dev/null || true
  if [[ -n "$user_id" ]]; then
    psql "$DATABASE_URL" -Xq -v ON_ERROR_STOP=1 -c "delete from private.account_deletion_jobs where user_id = '$user_id'; delete from auth.users where id = '$user_id';" >/dev/null 2>&1 || true
  fi
  rm -rf "$work_dir"
}
trap cleanup EXIT

# Hold the global counter row so two independent psql clients are both waiting
# at the same database lock before the reservation race is released.
hold_global_budget_lock() {
  local ready_file="$1"
  psql "$DATABASE_URL" -Xq -v ON_ERROR_STOP=1 <<SQL
begin;
select 1
from private.site_public_asset_budget_windows
where window_started_at = date_bin(interval '60 seconds', clock_timestamp(), timestamptz 'epoch')
  and scope_kind = 'global' and scope_key = '*'
for update;
\! touch "$ready_file"
select pg_sleep(2);
commit;
SQL
}

run_exactly_one_winner_race() {
  local label="$1"
  local query="$2"
  local project_id="$3"
  local ready_file="$work_dir/$label.ready"
  local first="$work_dir/$label.first"
  local second="$work_dir/$label.second"

  psql "$DATABASE_URL" -Xq -v ON_ERROR_STOP=1 <<SQL
insert into private.site_public_asset_budget_windows(window_started_at,scope_kind,scope_key)
values(date_bin(interval '60 seconds',clock_timestamp(),timestamptz 'epoch'),'global','*')
on conflict do nothing;
insert into private.site_public_asset_budget_windows(window_started_at,scope_kind,scope_key)
values(date_bin(interval '60 seconds',clock_timestamp(),timestamptz 'epoch'),'project','$project_id')
on conflict do nothing;
SQL

  hold_global_budget_lock "$ready_file" >"$work_dir/$label.holder.log" 2>&1 &
  holder_pid=$!
  for _ in $(seq 1 100); do
    [[ -f "$ready_file" ]] && break
    sleep 0.05
  done
  [[ -f "$ready_file" ]] || { cat "$work_dir/$label.holder.log"; echo "$label lock holder did not become ready" >&2; return 1; }

  psql "$DATABASE_URL" -XAtq -v ON_ERROR_STOP=1 -c "set role service_role; $query" >"$first" &
  local first_pid=$!
  psql "$DATABASE_URL" -XAtq -v ON_ERROR_STOP=1 -c "set role service_role; $query" >"$second" &
  local second_pid=$!
  wait "$first_pid"
  wait "$second_pid"
  wait "$holder_pid"
  holder_pid=""

  local winners
  winners="$(grep -hxc 't' "$first" "$second" | awk '{sum += $1} END {print sum+0}')"
  if [[ "$winners" != "1" ]]; then
    echo "$label expected exactly one successful reservation; got $winners" >&2
    cat "$first" "$second" >&2
    return 1
  fi
  echo "$label: two real PostgreSQL sessions contended; exactly one reservation succeeded."
}

second_now="$(date +%S)"
if (( 10#$second_now > 45 )); then sleep $((60 - 10#$second_now + 2)); fi

project_id="$(cat /proc/sys/kernel/random/uuid)"
run_exactly_one_winner_race \
  "request-budget" \
  "select public.reserve_site_public_asset_request_budget('$project_id',1,100)" \
  "$project_id"

# Use a second project/window key to prove byte reservations also serialize.
bytes_project_id="$(cat /proc/sys/kernel/random/uuid)"
run_exactly_one_winner_race \
  "byte-budget" \
  "select public.reserve_site_public_asset_bytes('$bytes_project_id',600000,1000000,2000000)" \
  "$bytes_project_id"

# Race a normal authenticated write against the service-role account-deletion
# preparation RPC. Both paths must acquire the same per-owner advisory lock.
user_id="$(cat /proc/sys/kernel/random/uuid)"
psql "$DATABASE_URL" -Xq -v ON_ERROR_STOP=1 <<SQL
insert into auth.users (
  id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at
) values (
  '$user_id', 'authenticated', 'authenticated',
  '$user_id@example.invalid', '', now(), '{}'::jsonb, '{}'::jsonb, now(), now()
);
SQL

psql "$DATABASE_URL" -XAtq -v ON_ERROR_STOP=1 <<SQL >"$work_dir/write-holder.log" 2>&1 &
begin;
set local role authenticated;
set local request.jwt.claim.sub = '$user_id';
set local request.jwt.claim.role = 'authenticated';
set local request.jwt.claims = '{"sub":"$user_id","role":"authenticated"}';
select private.is_active_account_for_write();
select pg_sleep(3);
commit;
SQL
write_pid=$!
sleep 0.5

started_ns="$(date +%s%N)"
psql "$DATABASE_URL" -Xq -v ON_ERROR_STOP=1 <<SQL >"$work_dir/delete-preparation.log" 2>&1
begin;
set local role service_role;
set local request.jwt.claim.role = 'service_role';
set local request.jwt.claims = '{"role":"service_role"}';
select public.prepare_account_deletion('$user_id');
commit;
SQL
finished_ns="$(date +%s%N)"
wait "$write_pid"
write_pid=""
if ! grep -qx 't' "$work_dir/write-holder.log"; then
  echo "The authenticated write guard did not report an active account before deletion." >&2
  cat "$work_dir/write-holder.log" >&2
  exit 1
fi

elapsed_ms=$(( (finished_ns - started_ns) / 1000000 ))
if (( elapsed_ms < 1500 )); then
  echo "Account deletion did not wait for the in-flight authenticated write (waited ${elapsed_ms}ms)." >&2
  cat "$work_dir/write-holder.log" "$work_dir/delete-preparation.log" >&2
  exit 1
fi

active_after_delete_barrier="$(psql "$DATABASE_URL" -XAtq -v ON_ERROR_STOP=1 <<SQL
begin;
set local role authenticated;
set local request.jwt.claims = '{"sub":"$user_id","role":"authenticated"}';
select private.is_active_account_for_write();
rollback;
SQL
)"
if [[ "$active_after_delete_barrier" != "f" ]]; then
  echo "Authenticated writes remained enabled after account-deletion preparation." >&2
  exit 1
fi

echo "account-write-vs-deletion: deletion waited ${elapsed_ms}ms for the write lock, then the write guard failed closed."

# The test user and job are synthetic and local-only. Always remove them.
psql "$DATABASE_URL" -Xq -v ON_ERROR_STOP=1 <<SQL
delete from private.account_deletion_jobs where user_id = '$user_id';
delete from auth.users where id = '$user_id';
SQL

echo "All multi-session PostgreSQL concurrency checks passed."
