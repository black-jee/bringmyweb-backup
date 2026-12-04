#!/usr/bin/env bash
set -euo pipefail

: "${DATABASE_URL:?DATABASE_URL is required}"
command -v psql >/dev/null
command -v timeout >/dev/null

owner_id="c0ffee00-0000-4000-8000-000000000001"
project_id="c0ffee00-0000-4000-8000-000000000002"
run_dir="$(mktemp -d "${RUNNER_TEMP:-/tmp}/site-deletion-concurrency.XXXXXX")"
trap 'rm -rf "$run_dir"' EXIT

psql "$DATABASE_URL" -X -v ON_ERROR_STOP=1 <<SQL
delete from private.account_deletion_jobs where user_id = '$owner_id';

insert into private.site_publishing_orders(
  id, project_id, owner_user_id, plan_id, amount_minor, currency,
  duration_days, receipt, status
) values (
  'c0ffee00-0000-4000-8000-000000000005', '$project_id', '$owner_id',
  'publish_1_month', 30000, 'INR', 30, 'deletion-claim-first', 'pending'
);

SQL

wait_for_advisory_wait() {
  local app_name="$1"
  local attempt
  for attempt in $(seq 1 120); do
    local waiting
    waiting="$(psql "$DATABASE_URL" -XAtq -v ON_ERROR_STOP=1 \
      -c "select count(*) from pg_catalog.pg_stat_activity where application_name = '$app_name' and wait_event_type = 'Lock' and wait_event = 'advisory';")"
    if [ "$waiting" = "1" ]; then return 0; fi
    sleep 0.05
  done
  echo "Timed out waiting for $app_name to queue on the owner advisory lock." >&2
  return 1
}

run_order_race() {
  local case_name="$1"
  local order="$2"
  local order_id="$3"
  local first_sql="$4"
  local second_sql="$5"
  local first_expected="$6"
  local second_expected="$7"
  local prefix="site-delete-${case_name}-${order}"
  local first_app="${prefix}-first"
  local second_app="${prefix}-second"

  delete_job_sql="delete from private.account_deletion_jobs where user_id = '$owner_id';"
  psql "$DATABASE_URL" -X -v ON_ERROR_STOP=1 -c "$delete_job_sql"

  PGAPPNAME="${prefix}-blocker" psql "$DATABASE_URL" -X -v ON_ERROR_STOP=1 \
    >"$run_dir/blocker-$prefix.log" 2>&1 <<SQL &
begin;
select pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('$owner_id'::text, 0));
select pg_catalog.pg_sleep(8);
commit;
SQL
  local blocker_pid=$!
  sleep 0.2

  PGAPPNAME="$first_app" timeout 20s psql "$DATABASE_URL" -XAtq -v ON_ERROR_STOP=1 \
    -c "$first_sql" >"$run_dir/first-$prefix.log" 2>&1 &
  local first_pid=$!
  wait_for_advisory_wait "$first_app"

  PGAPPNAME="$second_app" timeout 20s psql "$DATABASE_URL" -XAtq -v ON_ERROR_STOP=1 \
    -c "$second_sql" >"$run_dir/second-$prefix.log" 2>&1 &
  local second_pid=$!
  wait_for_advisory_wait "$second_app"

  if ! wait "$blocker_pid"; then cat "$run_dir/blocker-$prefix.log"; return 1; fi

  if [ "$first_expected" = "success" ]; then
    if ! wait "$first_pid"; then cat "$run_dir/first-$prefix.log"; return 1; fi
  else
    if wait "$first_pid"; then
      echo "Expected the first $case_name operation to fail with the open-order guard." >&2
      cat "$run_dir/first-$prefix.log"
      return 1
    fi
    if ! grep -q 'site_publishing_payment_pending' "$run_dir/first-$prefix.log"; then
      echo "First $case_name operation failed for an unexpected reason." >&2
      cat "$run_dir/first-$prefix.log"
      return 1
    fi
  fi

  if [ "$second_expected" = "success" ]; then
    if ! wait "$second_pid"; then cat "$run_dir/second-$prefix.log"; return 1; fi
  else
    if wait "$second_pid"; then
      echo "Expected the second $case_name operation to fail with the open-order guard." >&2
      cat "$run_dir/second-$prefix.log"
      return 1
    fi
    if ! grep -q 'site_publishing_payment_pending' "$run_dir/second-$prefix.log"; then
      echo "Second $case_name operation failed for an unexpected reason." >&2
      cat "$run_dir/second-$prefix.log"
      return 1
    fi
  fi

  echo "PASS $case_name account-deletion race ($order)"
}

prepare_sql="select pg_catalog.set_config('request.jwt.claims', '{\"role\":\"service_role\"}', false); select public.prepare_account_deletion('$owner_id');"

# Claim wins: it commits 'requesting'; deletion must then reject and create no job.
run_order_race claim first-wins c0ffee00-0000-4000-8000-000000000005 \
  "select public.claim_site_publishing_provider_request('c0ffee00-0000-4000-8000-000000000005');" \
  "$prepare_sql" success failure
psql "$DATABASE_URL" -X -v ON_ERROR_STOP=1 <<'SQL'
do $assert$
begin
  if not exists (
    select 1 from private.site_publishing_orders
     where id = 'c0ffee00-0000-4000-8000-000000000005'
       and status = 'requesting' and provider_request_started_at is not null
  ) then raise exception 'claim_first_order_not_requesting'; end if;
  if exists (select 1 from private.account_deletion_jobs
              where user_id = 'c0ffee00-0000-4000-8000-000000000001') then
    raise exception 'deletion_job_created_despite_open_request';
  end if;
end
$assert$;
SQL
psql "$DATABASE_URL" -X -v ON_ERROR_STOP=1 -c "update private.site_publishing_orders set status = 'pending', provider_request_started_at = null where id = 'c0ffee00-0000-4000-8000-000000000005';"

# Deletion wins: it creates the durable job; claim must refuse to open Razorpay.
run_order_race claim deletion-first c0ffee00-0000-4000-8000-000000000005 \
  "$prepare_sql" \
  "select public.claim_site_publishing_provider_request('c0ffee00-0000-4000-8000-000000000005');" success success
psql "$DATABASE_URL" -X -v ON_ERROR_STOP=1 <<'SQL'
do $assert$
begin
  if not exists (
    select 1 from private.site_publishing_orders
     where id = 'c0ffee00-0000-4000-8000-000000000005'
       and status = 'pending' and provider_request_started_at is null
  ) then raise exception 'claim_succeeded_after_deletion_barrier'; end if;
  if not exists (select 1 from private.account_deletion_jobs
                  where user_id = 'c0ffee00-0000-4000-8000-000000000001') then
    raise exception 'deletion_barrier_missing';
  end if;
end
$assert$;
SQL
psql "$DATABASE_URL" -X -v ON_ERROR_STOP=1 -c "delete from private.account_deletion_jobs where user_id = '$owner_id';"
psql "$DATABASE_URL" -X -v ON_ERROR_STOP=1 -c "delete from private.site_publishing_orders where id = 'c0ffee00-0000-4000-8000-000000000005';"
psql "$DATABASE_URL" -X -v ON_ERROR_STOP=1 <<SQL
insert into private.site_publishing_orders(
  id, project_id, owner_user_id, plan_id, amount_minor, currency,
  duration_days, receipt, status, provider_request_started_at
) values (
  'c0ffee00-0000-4000-8000-000000000007', '$project_id', '$owner_id',
  'publish_1_month', 30000, 'INR', 30, 'deletion-attach-first', 'requesting',
  pg_catalog.clock_timestamp()
);
SQL

# Attach wins: it commits 'created'; deletion must reject the payable provider order.
run_order_race attach first-wins c0ffee00-0000-4000-8000-000000000007 \
  "select public.attach_site_publishing_provider_order('c0ffee00-0000-4000-8000-000000000007', 'order_deletion_attach_first');" \
  "$prepare_sql" success failure
psql "$DATABASE_URL" -X -v ON_ERROR_STOP=1 <<'SQL'
do $assert$
begin
  if not exists (
    select 1 from private.site_publishing_orders
     where id = 'c0ffee00-0000-4000-8000-000000000007'
       and status = 'created' and provider_order_id = 'order_deletion_attach_first'
  ) then raise exception 'attached_provider_order_not_created'; end if;
  if exists (select 1 from private.account_deletion_jobs
              where user_id = 'c0ffee00-0000-4000-8000-000000000001') then
    raise exception 'deletion_job_created_despite_created_order';
  end if;
end
$assert$;
SQL

# Deletion arrives first but is still blocked by the already-requesting order;
# provider attachment may then finish, leaving the order deletion-blocking.
psql "$DATABASE_URL" -X -v ON_ERROR_STOP=1 -c "delete from private.site_publishing_orders where id = 'c0ffee00-0000-4000-8000-000000000007';"
psql "$DATABASE_URL" -X -v ON_ERROR_STOP=1 <<SQL
insert into private.site_publishing_orders(
  id, project_id, owner_user_id, plan_id, amount_minor, currency,
  duration_days, receipt, status, provider_request_started_at
) values (
  'c0ffee00-0000-4000-8000-000000000008', '$project_id', '$owner_id',
  'publish_1_month', 30000, 'INR', 30, 'deletion-attach-second', 'requesting',
  pg_catalog.clock_timestamp()
);
SQL
run_order_race attach deletion-first c0ffee00-0000-4000-8000-000000000008 \
  "$prepare_sql" \
  "select public.attach_site_publishing_provider_order('c0ffee00-0000-4000-8000-000000000008', 'order_deletion_attach_second');" failure success
psql "$DATABASE_URL" -X -v ON_ERROR_STOP=1 <<'SQL'
do $assert$
begin
  if not exists (
    select 1 from private.site_publishing_orders
     where id = 'c0ffee00-0000-4000-8000-000000000008'
       and status = 'created' and provider_order_id = 'order_deletion_attach_second'
  ) then raise exception 'provider_attachment_did_not_finish_after_deletion_rejected'; end if;
  if exists (select 1 from private.account_deletion_jobs
              where user_id = 'c0ffee00-0000-4000-8000-000000000001') then
    raise exception 'deletion_job_created_despite_open_order';
  end if;
end
$assert$;
SQL
psql "$DATABASE_URL" -X -v ON_ERROR_STOP=1 -c "delete from private.site_publishing_orders where id = 'c0ffee00-0000-4000-8000-000000000008';"

echo "PASS four PostgreSQL 17 provider-claim/attachment versus account-deletion races."
