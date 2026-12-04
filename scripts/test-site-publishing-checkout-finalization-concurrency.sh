#!/usr/bin/env bash
set -euo pipefail

: "${DATABASE_URL:?DATABASE_URL is required}"
command -v psql >/dev/null
command -v timeout >/dev/null

owner_id="c0ffee00-0000-4000-8000-000000000001"
project_id="c0ffee00-0000-4000-8000-000000000002"
order_id="c0ffee00-0000-4000-8000-000000000020"
client_request_id="c0ffee00-0000-4000-8000-000000000021"
provider_order_id="order_checkout_finalize_race"
provider_payment_id="pay_checkout_finalize_race"
event_id="evt_checkout_finalize_race"
run_dir="$(mktemp -d "${RUNNER_TEMP:-/tmp}/site-checkout-finalize.XXXXXX")"
trap 'rm -rf "$run_dir"' EXIT

# The preceding renewal/expiry race script created the disposable owner and
# project fixtures. Expire the old entitlement, then stage one payable order
# and its verified provider evidence without fulfilling it.
psql "$DATABASE_URL" -X -v ON_ERROR_STOP=1 <<SQL
update public.site_billing_accounts
   set billing_status = 'active',
       billing_period_start = pg_catalog.clock_timestamp() - interval '30 days',
       billing_period_end = pg_catalog.clock_timestamp() - interval '1 second',
       last_payment_at = pg_catalog.clock_timestamp() - interval '30 days',
       updated_at = pg_catalog.clock_timestamp()
 where project_id = '$project_id' and owner_user_id = '$owner_id';

insert into private.site_publishing_orders(
  id, project_id, owner_user_id, plan_id, amount_minor, currency, duration_days,
  receipt, provider_order_id, status, provider_order_created_at, client_request_id
) values (
  '$order_id', '$project_id', '$owner_id', 'publish_1_month', 30000, 'INR', 30,
  'checkout-finalize-concurrency-receipt', '$provider_order_id', 'created',
  pg_catalog.clock_timestamp(), '$client_request_id'
);

select recorded
  from public.record_site_publishing_payment_evidence(
    '$event_id', '$provider_order_id', '$provider_payment_id', 30000, 'INR',
    pg_catalog.clock_timestamp(), repeat('b', 64), 'checkout_api'
  );
SQL

# Force both real RPCs to queue on the common owner -> project lock hierarchy.
PGAPPNAME="site-checkout-finalize-blocker" psql "$DATABASE_URL" -X -v ON_ERROR_STOP=1 \
  >"$run_dir/blocker.log" 2>&1 <<SQL &
begin;
select pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('$owner_id'::text, 0));
select pg_catalog.pg_advisory_xact_lock(
  pg_catalog.hashtextextended('site-test-payment:' || '$project_id'::text, 0)
);
select pg_catalog.pg_sleep(1);
commit;
SQL
blocker_pid=$!
sleep 0.2

PGAPPNAME="site-checkout-finalize-create" timeout 20s psql "$DATABASE_URL" -XAtq -v ON_ERROR_STOP=1 \
  -c "begin; select pg_catalog.set_config('request.jwt.claim.sub', '$owner_id', true); select order_id from public.create_site_publishing_order('$project_id', 'publish_1_month', '$client_request_id'); commit;" \
  >"$run_dir/create.log" 2>&1 &
create_pid=$!

PGAPPNAME="site-checkout-finalize-fulfill" timeout 20s psql "$DATABASE_URL" -XAtq -v ON_ERROR_STOP=1 \
  -c "select applied from public.fulfill_site_publishing_payment_evidence('$event_id');" \
  >"$run_dir/fulfill.log" 2>&1 &
fulfill_pid=$!

wait_for_lock_wait() {
  local app_name="$1"
  local attempt
  for attempt in $(seq 1 120); do
    local waiting
    waiting="$(psql "$DATABASE_URL" -XAtq -v ON_ERROR_STOP=1 \
      -c "select count(*) from pg_catalog.pg_stat_activity where application_name = '$app_name' and wait_event_type = 'Lock' and wait_event = 'advisory';")"
    if [ "$waiting" = "1" ]; then return 0; fi
    sleep 0.05
  done
  echo "Timed out waiting for $app_name to queue on owner/project advisory locks." >&2
  return 1
}

wait_for_lock_wait "site-checkout-finalize-create"
wait_for_lock_wait "site-checkout-finalize-fulfill"
if ! wait "$blocker_pid"; then cat "$run_dir/blocker.log"; exit 1; fi
if ! wait "$create_pid"; then cat "$run_dir/create.log"; exit 1; fi
if ! wait "$fulfill_pid"; then cat "$run_dir/fulfill.log"; exit 1; fi

psql "$DATABASE_URL" -X -v ON_ERROR_STOP=1 <<SQL
do \$assert\$
begin
  if (select count(*) from private.site_publishing_orders
       where owner_user_id = '$owner_id'
         and project_id = '$project_id'
         and client_request_id = '$client_request_id') <> 1 then
    raise exception 'checkout_finalization_race_created_duplicate_order';
  end if;
  if not exists (
    select 1 from private.site_publishing_orders
     where id = '$order_id'
       and status = 'paid'
       and provider_payment_id = '$provider_payment_id'
       and paid_at is not null
  ) then
    raise exception 'checkout_finalization_race_order_not_paid';
  end if;
  if not exists (
    select 1 from private.site_publishing_payment_evidence
     where provider_event_id = '$event_id'
       and processing_status = 'processed'
       and processed_at is not null
  ) then
    raise exception 'checkout_finalization_race_evidence_not_processed';
  end if;
  if not exists (
    select 1 from public.site_billing_accounts
     where project_id = '$project_id'
       and owner_user_id = '$owner_id'
       and billing_status = 'active'
       and billing_period_end > pg_catalog.clock_timestamp()
       and razorpay_order_id = '$provider_order_id'
       and razorpay_payment_id = '$provider_payment_id'
  ) then
    raise exception 'checkout_finalization_race_billing_not_active';
  end if;
end
\$assert\$;
SQL

echo "PASS real checkout-create versus payment-finalization two-session race"
