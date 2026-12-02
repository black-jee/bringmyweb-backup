#!/usr/bin/env bash
set -euo pipefail

: "${DATABASE_URL:?DATABASE_URL must point to the disposable local PostgreSQL database}"
# This test mutates fixtures and the readiness marker. Refuse every non-local
# connection string so it cannot accidentally run against Testing001/Production.
case "$DATABASE_URL" in
  postgresql://postgres:postgres@127.0.0.1:54322/postgres|postgresql://postgres:postgres@localhost:54322/postgres) ;;
  *) echo "Refusing non-local DATABASE_URL; use the disposable Supabase database on 127.0.0.1:54322." >&2; exit 2 ;;
esac
command -v psql >/dev/null
psql "$DATABASE_URL" -XAtq -v ON_ERROR_STOP=1 -c "select 1" >/dev/null

work_dir="$(mktemp -d)"
holder_pid=""
write_pid=""
user_id=""
project_id_race=""
order_id_race=""
cleanup() {
  [[ -n "$holder_pid" ]] && kill "$holder_pid" 2>/dev/null || true
  [[ -n "$write_pid" ]] && kill "$write_pid" 2>/dev/null || true
  if [[ -n "$order_id_race" ]]; then
    psql "$DATABASE_URL" -Xq -v ON_ERROR_STOP=1 -c "delete from private.site_test_payment_webhook_events where provider_event_id='evt_concurrency_race'; delete from private.site_test_payment_orders where id='$order_id_race';" >/dev/null 2>&1 || true
  fi
  if [[ -n "$user_id" ]]; then
    psql "$DATABASE_URL" -Xq -v ON_ERROR_STOP=1 -c "delete from private.account_deletion_jobs where user_id = '$user_id'; delete from auth.users where id = '$user_id';" >/dev/null 2>&1 || true
  fi
  if [[ -n "$project_id_race" ]]; then
    psql "$DATABASE_URL" -Xq -v ON_ERROR_STOP=1 -c "delete from public.site_projects where id='$project_id_race';" >/dev/null 2>&1 || true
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
if (( 10#$second_now > 30 )); then sleep $((60 - 10#$second_now + 2)); fi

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

# This script runs only against the disposable local Supabase database. The
# payment-order INSERT below is guarded by the independent schema-installation
# readiness marker, so model a verified installation in this isolated fixture
# rather than weakening or bypassing the production guard.
psql "$DATABASE_URL" -Xq -v ON_ERROR_STOP=1 <<'SQL'
update private.site_studio_schema_installation_state
   set ready = true,
       verified_at = statement_timestamp(),
       verification_reference = 'disposable-postgres-concurrency-test-fixture',
       updated_at = statement_timestamp()
 where singleton = true;
do $fixture$
begin
  if not coalesce((select private.site_studio_schema_installation_ready()), false) then
    raise exception 'disposable_schema_installation_fixture_not_ready';
  end if;
end
$fixture$;
SQL

project_id_race="$(cat /proc/sys/kernel/random/uuid)"
order_id_race="$(cat /proc/sys/kernel/random/uuid)"
client_request_id_race="$(cat /proc/sys/kernel/random/uuid)"
psql "$DATABASE_URL" -Xq -v ON_ERROR_STOP=1 <<SQL
insert into public.site_projects(id,owner_user_id,name,slug,status)
values ('$project_id_race','$user_id','Concurrency race fixture','concurrency-race-$user_id','draft');

insert into private.site_test_payment_orders(
  id, project_id, owner_user_id, client_request_id, plan_id,
  amount_minor, currency, duration_days, receipt,
  provider_order_id, status, verification_status, provider_order_created_at
) values (
  '$order_id_race','$project_id_race','$user_id','$client_request_id_race',
  'publish_1_month',30000,'INR',30,'concurrency-race-$user_id',
  'order_concurrency_race','created','pending',now()
);
SQL

write_ready="$work_dir/write.ready"
psql "$DATABASE_URL" -XAtq -v ON_ERROR_STOP=1 <<SQL >"$work_dir/write-holder.log" 2>&1 &
begin;
set local role authenticated;
set local request.jwt.claim.sub = '$user_id';
set local request.jwt.claim.role = 'authenticated';
set local request.jwt.claims = '{"sub":"$user_id","role":"authenticated"}';
select private.is_active_account_for_write();
\! touch "$write_ready"
set local role service_role;
set local request.jwt.claim.role = 'service_role';
set local request.jwt.claims = '{"sub":"$user_id","role":"service_role"}';
select * from public.record_site_test_payment_webhook_evidence(
  'evt_concurrency_race',
  'order_concurrency_race',
  'pay_concurrency_race',
  30000,
  'INR',
  now(),
  repeat('d',64),
  'webhook'
);
select pg_sleep(3);
commit;
SQL
write_pid=$!
for _ in $(seq 1 100); do
  [[ -f "$write_ready" ]] && break
  sleep 0.05
done
[[ -f "$write_ready" ]] || { cat "$work_dir/write-holder.log"; echo "Authenticated write did not acquire its lock." >&2; exit 1; }
if ! grep -qx 't' "$work_dir/write-holder.log"; then
  cat "$work_dir/write-holder.log" >&2
  echo "The authenticated write guard did not report an active account." >&2
  exit 1
fi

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
elapsed_ms=$(( (finished_ns - started_ns) / 1000000 ))
if (( elapsed_ms < 1500 )); then
  echo "Account deletion did not wait for the in-flight authenticated write (waited ${elapsed_ms}ms)." >&2
  cat "$work_dir/write-holder.log" "$work_dir/delete-preparation.log" >&2
  exit 1
fi

active_after_delete_barrier="$(psql "$DATABASE_URL" -XAtq -v ON_ERROR_STOP=1 <<SQL
begin;
set local role authenticated;
set local request.jwt.claim.sub = '$user_id';
set local request.jwt.claim.role = 'authenticated';
set local request.jwt.claims = '{"sub":"$user_id","role":"authenticated"}';
select private.is_active_account_for_write();
rollback;
SQL
)"
if [[ "$active_after_delete_barrier" != "f" ]]; then
  echo "Authenticated writes remained enabled after account-deletion preparation." >&2
  exit 1
fi

echo "payment-evidence-vs-deletion: deletion waited ${elapsed_ms}ms for the evidence transaction; the account write guard then failed closed."

# Remove the Auth identity. Historical payment and webhook evidence must remain.
psql "$DATABASE_URL" -Xq -v ON_ERROR_STOP=1 <<SQL
delete from auth.users where id = '$user_id';
SQL
retained_order_count="$(psql "$DATABASE_URL" -XAtq -v ON_ERROR_STOP=1 -c "select count(*) from private.site_test_payment_orders where id='$order_id_race' and provider_order_id='order_concurrency_race'")"
retained_event_count="$(psql "$DATABASE_URL" -XAtq -v ON_ERROR_STOP=1 -c "select count(*) from private.site_test_payment_webhook_events where provider_event_id='evt_concurrency_race' and order_id='$order_id_race'")"
if [[ "$retained_order_count" != "1" || "$retained_event_count" != "1" ]]; then
  echo "Captured payment evidence was not retained after Auth deletion (orders=$retained_order_count, events=$retained_event_count)." >&2
  exit 1
fi
echo "retained-payment-evidence: order and webhook event survived Auth/project deletion."

# Remove the synthetic retained records and deletion job from the disposable database.
psql "$DATABASE_URL" -Xq -v ON_ERROR_STOP=1 <<SQL
delete from private.site_test_payment_webhook_events where provider_event_id='evt_concurrency_race';
delete from private.site_test_payment_orders where id='$order_id_race';
delete from private.account_deletion_jobs where user_id = '$user_id';
SQL

echo "All multi-session PostgreSQL concurrency checks passed."
