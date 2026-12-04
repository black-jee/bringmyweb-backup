#!/usr/bin/env bash
set -euo pipefail

: "${DATABASE_URL:?DATABASE_URL is required}"
command -v psql >/dev/null
command -v timeout >/dev/null

owner_id="c0ffee00-0000-4000-8000-000000000001"
project_id="c0ffee00-0000-4000-8000-000000000002"
draft_id="c0ffee00-0000-4000-8000-000000000009"
run_dir="$(mktemp -d "${RUNNER_TEMP:-/tmp}/site-publish-expiry-concurrency.XXXXXX")"
trap 'rm -rf "$run_dir"' EXIT

psql "$DATABASE_URL" -X -v ON_ERROR_STOP=1 <<SQL
delete from private.account_deletion_jobs where user_id = '$owner_id';

insert into public.site_drafts(
  id, project_id, owner_user_id, revision,
  package_id, package_version, schema_version, document
) values (
  '$draft_id', '$project_id', '$owner_id', 1,
  'concurrency_test', '1.0.0', 1, '{}'::jsonb
) on conflict (project_id) do update
set id = excluded.id, owner_user_id = excluded.owner_user_id,
    revision = 1, package_id = excluded.package_id,
    package_version = excluded.package_version, schema_version = excluded.schema_version,
    document = excluded.document, updated_at = pg_catalog.clock_timestamp();

update public.site_billing_accounts
   set billing_status = 'active',
       first_published_at = null,
       trial_ends_at = null,
       amount_minor = 30000,
       currency = 'INR',
       pricing_version = 'dimw-one-time-v1',
       billing_plan_id = 'publish_1_month',
       razorpay_order_id = 'order_concurrency_5',
       razorpay_payment_id = 'pay_concurrency_5',
       razorpay_subscription_id = null,
       billing_period_start = (
         select paid_order.paid_at from private.site_publishing_orders paid_order
          where paid_order.provider_order_id = 'order_concurrency_5'
       ),
       billing_period_end = (
         select paid_order.paid_at + interval '30 days' from private.site_publishing_orders paid_order
          where paid_order.provider_order_id = 'order_concurrency_5'
       ),
       grace_ends_at = null,
       last_payment_at = (
         select paid_order.paid_at from private.site_publishing_orders paid_order
          where paid_order.provider_order_id = 'order_concurrency_5'
       ),
       cancel_at_period_end = false,
       cancellation_requested_at = null,
       cancelled_at = null,
       updated_at = pg_catalog.clock_timestamp()
 where project_id = '$project_id' and owner_user_id = '$owner_id';

update public.site_projects set status = 'published' where id = '$project_id';
update public.site_publications
   set is_published = true, updated_at = pg_catalog.clock_timestamp()
 where project_id = '$project_id';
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
  echo "Timed out waiting for $app_name to queue on the shared owner/project lock." >&2
  return 1
}

run_publish_race() {
  local scenario="$1"
  local order="$2"
  local prefix="site-publish-${scenario}-${order}"
  local publish_app="${prefix}-publish"
  local expiry_app="${prefix}-expiry"
  local publish_sql
  local expiry_sql
  local publish_expected
  local expiry_expected
  local versions_before

  if [ "$scenario" = "expired" ]; then
    publish_expected="failure"
    expiry_expected="1"
    expiry_sql="select public.expire_site_publication_entitlements(pg_catalog.statement_timestamp(), 50);"
    psql "$DATABASE_URL" -X -v ON_ERROR_STOP=1 <<SQL
update public.site_billing_accounts
   set billing_status = 'active',
       billing_period_start = (
         select paid_order.paid_at from private.site_publishing_orders paid_order
          where paid_order.provider_order_id = 'order_concurrency_5'
       ),
       billing_period_end = pg_catalog.clock_timestamp() - interval '1 second',
       last_payment_at = (
         select paid_order.paid_at from private.site_publishing_orders paid_order
          where paid_order.provider_order_id = 'order_concurrency_5'
       ),
       updated_at = pg_catalog.clock_timestamp()
 where project_id = '$project_id';
update public.site_projects set status = 'published' where id = '$project_id';
update public.site_publications set is_published = true, updated_at = pg_catalog.clock_timestamp()
 where project_id = '$project_id';
SQL
  else
    publish_expected="success"
    expiry_expected="0"
    expiry_sql="select public.expire_site_publication_entitlements(pg_catalog.clock_timestamp() + interval '31 days', 50);"
    psql "$DATABASE_URL" -X -v ON_ERROR_STOP=1 <<SQL
update public.site_billing_accounts
   set billing_status = 'active',
       billing_period_start = (
         select paid_order.paid_at from private.site_publishing_orders paid_order
          where paid_order.provider_order_id = 'order_concurrency_5'
       ),
       billing_period_end = (
         select paid_order.paid_at + interval '30 days' from private.site_publishing_orders paid_order
          where paid_order.provider_order_id = 'order_concurrency_5'
       ),
       last_payment_at = (
         select paid_order.paid_at from private.site_publishing_orders paid_order
          where paid_order.provider_order_id = 'order_concurrency_5'
       ),
       updated_at = pg_catalog.clock_timestamp()
 where project_id = '$project_id';
update public.site_projects set status = 'published' where id = '$project_id';
update public.site_publications set is_published = true, updated_at = pg_catalog.clock_timestamp()
 where project_id = '$project_id';
SQL
  fi

  versions_before="$(psql "$DATABASE_URL" -XAtq -v ON_ERROR_STOP=1 \
    -c "select count(*) from public.site_versions where project_id = '$project_id';")"

  publish_sql="select pg_catalog.set_config('request.jwt.claims', '{\"sub\":\"$owner_id\",\"role\":\"authenticated\"}', false); select pg_catalog.set_config('request.jwt.claim.sub', '$owner_id', false); select project_id from public.publish_site_version('$draft_id', 1);"

  PGAPPNAME="${prefix}-blocker" psql "$DATABASE_URL" -X -v ON_ERROR_STOP=1 \
    >"$run_dir/blocker-$prefix.log" 2>&1 <<SQL &
begin;
select pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('$owner_id'::text, 0));
select pg_catalog.pg_advisory_xact_lock(
  pg_catalog.hashtextextended('site-test-payment:' || '$project_id'::text, 0)
);
select pg_catalog.pg_sleep(8);
commit;
SQL
  local blocker_pid=$!
  sleep 0.2

  local first_app second_app first_sql second_sql
  if [ "$order" = "publish-first" ]; then
    first_app="$publish_app"; first_sql="$publish_sql"
    second_app="$expiry_app"; second_sql="$expiry_sql"
  else
    first_app="$expiry_app"; first_sql="$expiry_sql"
    second_app="$publish_app"; second_sql="$publish_sql"
  fi

  PGAPPNAME="$first_app" timeout 20s psql "$DATABASE_URL" -XAtq -v ON_ERROR_STOP=1 \
    -c "$first_sql" >"$run_dir/first-$prefix.log" 2>&1 &
  local first_pid=$!
  wait_for_advisory_wait "$first_app"

  PGAPPNAME="$second_app" timeout 20s psql "$DATABASE_URL" -XAtq -v ON_ERROR_STOP=1 \
    -c "$second_sql" >"$run_dir/second-$prefix.log" 2>&1 &
  local second_pid=$!
  wait_for_advisory_wait "$second_app"

  if ! wait "$blocker_pid"; then cat "$run_dir/blocker-$prefix.log"; return 1; fi

  if [ "$order" = "publish-first" ]; then
    if [ "$publish_expected" = "success" ]; then
      if ! wait "$first_pid"; then cat "$run_dir/first-$prefix.log"; return 1; fi
    else
      if wait "$first_pid"; then echo "Expired entitlement unexpectedly published ($prefix)." >&2; return 1; fi
      if ! grep -q 'paid publishing entitlement required' "$run_dir/first-$prefix.log"; then cat "$run_dir/first-$prefix.log"; return 1; fi
    fi
    if ! wait "$second_pid"; then cat "$run_dir/second-$prefix.log"; return 1; fi
  else
    if ! wait "$first_pid"; then cat "$run_dir/first-$prefix.log"; return 1; fi
    if [ "$publish_expected" = "success" ]; then
      if ! wait "$second_pid"; then cat "$run_dir/second-$prefix.log"; return 1; fi
    else
      if wait "$second_pid"; then echo "Expired entitlement unexpectedly published ($prefix)." >&2; return 1; fi
      if ! grep -q 'paid publishing entitlement required' "$run_dir/second-$prefix.log"; then cat "$run_dir/second-$prefix.log"; return 1; fi
    fi
  fi

  local expiry_log="$run_dir/first-$prefix.log"
  if [ "$order" = "publish-first" ]; then expiry_log="$run_dir/second-$prefix.log"; fi
  if ! grep -Eq "^[[:space:]]*${expiry_expected}[[:space:]]*$" "$expiry_log"; then
    echo "Expiry worker returned an unexpected count for $prefix; expected $expiry_expected." >&2
    cat "$expiry_log"
    return 1
  fi

  if [ "$scenario" = "expired" ]; then
    psql "$DATABASE_URL" -X -v ON_ERROR_STOP=1 <<SQL
do \$assert\$
begin
  if not exists (
    select 1 from public.site_billing_accounts
     where project_id = '$project_id' and billing_status = 'paused'
       and billing_period_end <= pg_catalog.clock_timestamp()
  ) then raise exception 'expired_publish_race_billing_not_paused_$prefix'; end if;
  if not exists (
    select 1 from public.site_projects where id = '$project_id' and status = 'draft'
  ) then raise exception 'expired_publish_race_project_not_draft_$prefix'; end if;
  if not exists (
    select 1 from public.site_publications where project_id = '$project_id' and is_published = false
  ) then raise exception 'expired_publish_race_publication_still_live_$prefix'; end if;
  if (select count(*) from public.site_versions where project_id = '$project_id') <> $versions_before then
    raise exception 'expired_publish_race_created_a_version_$prefix';
  end if;
end
\$assert\$;
SQL
  else
    psql "$DATABASE_URL" -X -v ON_ERROR_STOP=1 <<SQL
do \$assert\$
begin
  if not exists (
    select 1 from public.site_billing_accounts
     where project_id = '$project_id' and billing_status = 'active'
       and billing_period_end > pg_catalog.clock_timestamp()
  ) then raise exception 'valid_publish_race_billing_expired_$prefix'; end if;
  if not exists (
    select 1 from public.site_projects where id = '$project_id' and status = 'published'
  ) then raise exception 'valid_publish_race_project_not_published_$prefix'; end if;
  if not exists (
    select 1 from public.site_publications where project_id = '$project_id' and is_published = true
  ) then raise exception 'valid_publish_race_publication_not_live_$prefix'; end if;
  if (select count(*) from public.site_versions where project_id = '$project_id') <> $((versions_before + 1)) then
    raise exception 'valid_publish_race_did_not_create_exactly_one_version_$prefix';
  end if;
end
\$assert\$;
SQL
  fi

  echo "PASS paid-publication-versus-expiry race ($scenario, $order)"
}

run_publish_race expired publish-first
run_publish_race expired expiry-first
run_publish_race valid publish-first
run_publish_race valid expiry-first

echo "PASS four PostgreSQL 17 paid-publication-versus-expiry races."
