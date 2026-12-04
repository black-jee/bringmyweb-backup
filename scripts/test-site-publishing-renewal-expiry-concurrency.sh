#!/usr/bin/env bash
set -euo pipefail

: "${DATABASE_URL:?DATABASE_URL is required}"
command -v psql >/dev/null
command -v timeout >/dev/null

owner_id="c0ffee00-0000-4000-8000-000000000001"
project_id="c0ffee00-0000-4000-8000-000000000002"
version_id="c0ffee00-0000-4000-8000-000000000003"
run_dir="$(mktemp -d "${RUNNER_TEMP:-/tmp}/site-publishing-concurrency.XXXXXX")"
trap 'rm -rf "$run_dir"' EXIT

psql "$DATABASE_URL" -X -v ON_ERROR_STOP=1 <<SQL
-- The package's cron schedule is part of replay validation, but this harness
-- calls the worker explicitly; prevent the disposable scheduler racing fixtures.
delete from cron.job where jobname = 'site-entitlement-expiry';

insert into auth.users (
  id, aud, role, email, raw_app_meta_data, raw_user_meta_data, created_at, updated_at
) values (
  '$owner_id', 'authenticated', 'authenticated',
  'site-publishing-concurrency@example.invalid',
  '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb,
  pg_catalog.clock_timestamp(), pg_catalog.clock_timestamp()
) on conflict (id) do nothing;

insert into public.site_package_releases(package_id, package_version, schema_version, is_active)
values ('concurrency_test', '1.0.0', 1, true)
on conflict (package_id, package_version, schema_version)
do update set is_active = true;

insert into public.site_projects(id, owner_user_id, name, slug, status)
values ('$project_id', '$owner_id', 'Concurrency validation', 'concurrency-validation-c0ffee01', 'published')
on conflict (id) do nothing;

insert into public.site_versions(
  id, project_id, owner_user_id, version_number,
  package_id, package_version, schema_version, document
) values (
  '$version_id', '$project_id', '$owner_id', 1,
  'concurrency_test', '1.0.0', 1, '{}'::jsonb
) on conflict (id) do nothing;

insert into public.site_publications(
  project_id, version_id, owner_user_id, is_published, published_at, updated_at
) values (
  '$project_id', '$version_id', '$owner_id', true,
  pg_catalog.clock_timestamp() - interval '30 days',
  pg_catalog.clock_timestamp() - interval '30 days'
) on conflict (project_id) do update
set version_id = excluded.version_id, owner_user_id = excluded.owner_user_id,
    is_published = true, published_at = excluded.published_at, updated_at = excluded.updated_at;

insert into public.site_billing_accounts(
  project_id, owner_user_id, billing_status, first_published_at, trial_ends_at,
  amount_minor, currency, pricing_version, tax_treatment, billing_plan_id,
  billing_period_start, billing_period_end, last_payment_at
) values (
  '$project_id', '$owner_id', 'active', null, null,
  30000, 'INR', 'dimw-one-time-v1', 'unconfirmed', 'publish_1_month',
  pg_catalog.clock_timestamp() - interval '30 days',
  pg_catalog.clock_timestamp() - interval '1 second',
  pg_catalog.clock_timestamp() - interval '30 days'
) on conflict (project_id) do update
set billing_status = 'active', first_published_at = null, trial_ends_at = null,
    billing_plan_id = 'publish_1_month',
    billing_period_start = pg_catalog.clock_timestamp() - interval '30 days',
    billing_period_end = pg_catalog.clock_timestamp() - interval '1 second',
    grace_ends_at = null, last_payment_at = pg_catalog.clock_timestamp() - interval '30 days',
    cancel_at_period_end = false, cancellation_requested_at = null, cancelled_at = null,
    updated_at = pg_catalog.clock_timestamp();
SQL

for iteration in 1 2 3 4 5; do
  provider_order_id="order_concurrency_${iteration}"
  provider_payment_id="pay_concurrency_${iteration}"
  event_id="evt_concurrency_${iteration}"
  receipt="concurrency-receipt-${iteration}"

  psql "$DATABASE_URL" -X -v ON_ERROR_STOP=1 <<SQL
update public.site_projects set status = 'published' where id = '$project_id';
update public.site_publications
   set is_published = true, updated_at = pg_catalog.clock_timestamp()
 where project_id = '$project_id';
update public.site_billing_accounts
   set billing_status = 'active',
       billing_period_start = pg_catalog.clock_timestamp() - interval '30 days',
       billing_period_end = pg_catalog.clock_timestamp() - interval '1 second',
       last_payment_at = pg_catalog.clock_timestamp() - interval '30 days',
       updated_at = pg_catalog.clock_timestamp()
 where project_id = '$project_id';

insert into private.site_publishing_orders(
  project_id, owner_user_id, plan_id, amount_minor, currency, duration_days,
  receipt, provider_order_id, status, provider_order_created_at
) values (
  '$project_id', '$owner_id', 'publish_1_month', 30000, 'INR', 30,
  '$receipt', '$provider_order_id', 'created', pg_catalog.clock_timestamp()
);

select recorded
  from public.record_site_publishing_payment_evidence(
    '$event_id', '$provider_order_id', '$provider_payment_id', 30000, 'INR',
    pg_catalog.clock_timestamp(), repeat('a', 64), 'checkout_api'
  );
SQL

  # Hold the exact owner -> project mutex hierarchy so both real workers
  # queue behind the same lock, then release them into a genuine two-session race.
  psql "$DATABASE_URL" -X -v ON_ERROR_STOP=1 >"$run_dir/blocker-$iteration.log" 2>&1 <<SQL &
begin;
select pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('$owner_id'::text, 0));
select pg_catalog.pg_advisory_xact_lock(
  pg_catalog.hashtextextended('site-test-payment:' || '$project_id'::text, 0)
);
select pg_catalog.pg_sleep(0.8);
commit;
SQL
  blocker_pid=$!
  sleep 0.15

  timeout 20s psql "$DATABASE_URL" -X -v ON_ERROR_STOP=1 \
    -c "select public.expire_site_publication_entitlements(pg_catalog.statement_timestamp(), 50);" \
    >"$run_dir/expiry-$iteration.log" 2>&1 &
  expiry_pid=$!

  timeout 20s psql "$DATABASE_URL" -X -v ON_ERROR_STOP=1 \
    -c "select applied from public.fulfill_site_publishing_payment_evidence('$event_id');" \
    >"$run_dir/fulfill-$iteration.log" 2>&1 &
  fulfill_pid=$!

  if ! wait "$blocker_pid"; then cat "$run_dir/blocker-$iteration.log"; exit 1; fi
  if ! wait "$expiry_pid"; then cat "$run_dir/expiry-$iteration.log"; exit 1; fi
  if ! wait "$fulfill_pid"; then cat "$run_dir/fulfill-$iteration.log"; exit 1; fi

  psql "$DATABASE_URL" -X -v ON_ERROR_STOP=1 <<SQL
do \$assert\$
begin
  if not exists (
    select 1 from public.site_billing_accounts
     where project_id = '$project_id'
       and billing_status = 'active'
       and billing_period_end > pg_catalog.clock_timestamp()
  ) then
    raise exception 'renewal_expiry_race_left_invalid_billing_state_iteration_${iteration}';
  end if;

  if not exists (
    select 1 from private.site_publishing_orders
     where provider_order_id = '$provider_order_id'
       and status = 'paid'
       and provider_payment_id = '$provider_payment_id'
       and paid_at is not null
  ) then
    raise exception 'renewal_expiry_race_order_not_paid_iteration_${iteration}';
  end if;

  if not exists (
    select 1 from private.site_publishing_payment_evidence
     where provider_event_id = '$event_id'
       and processing_status = 'processed'
       and processed_at is not null
  ) then
    raise exception 'renewal_expiry_race_evidence_not_processed_iteration_${iteration}';
  end if;

  if exists (
    select 1
      from public.site_publications publication
      join public.site_projects project on project.id = publication.project_id
     where publication.project_id = '$project_id'
       and publication.is_published
       and project.status <> 'published'
  ) then
    raise exception 'publication_project_state_mismatch_iteration_${iteration}';
  end if;
end
\$assert\$;
SQL

  echo "PASS renewal-vs-expiry two-session race iteration $iteration"
done

echo "PASS five PostgreSQL 17 renewal-vs-expiry races; all sessions completed without deadlock."
