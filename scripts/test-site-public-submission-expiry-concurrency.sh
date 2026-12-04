#!/usr/bin/env bash
set -euo pipefail

: "${DATABASE_URL:?DATABASE_URL is required}"
command -v psql >/dev/null
command -v timeout >/dev/null

owner_id="c0ffee00-0000-4000-8000-000000000001"
project_id="c0ffee00-0000-4000-8000-000000000002"
version_id="c0ffee00-0000-4000-8000-000000000003"
privacy_id="c0ffee00-0000-4000-8000-000000000004"
run_dir="$(mktemp -d "${RUNNER_TEMP:-/tmp}/site-submission-concurrency.XXXXXX")"
trap 'rm -rf "$run_dir"' EXIT

psql "$DATABASE_URL" -X -v ON_ERROR_STOP=1 <<SQL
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
on conflict (id) do update set status = 'published';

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

insert into public.site_privacy_config_versions(
  id, project_id, site_version_id, owner_user_id,
  form_id, form_version, notice_version, config_snapshot, config_hash
) values (
  '$privacy_id', '$project_id', '$version_id', '$owner_id',
  'contact-form', '1.0.0', '1.0', '{}'::jsonb, repeat('b', 64)
) on conflict (id) do nothing;

-- These are test-only toggles in this disposable database. The public
-- enforcement and private-asset release switches remain false.
update private.site_public_submission_release_settings
   set enquiries_enabled = true, forms_enabled = true, reviews_enabled = true
 where singleton = true;
update private.site_asset_release_settings
   set public_enforcement_enabled = false,
       private_asset_delivery_enabled = false,
       preview_publishing_enabled = false
 where singleton = true;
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
  echo "Timed out waiting for $app_name to queue on the shared advisory lock." >&2
  return 1
}

run_submission_race() {
  local kind="$1"
  local order="$2"
  local iteration="$3"
  local prefix="site-${kind}-${order}-${iteration}"
  local submit_app="${prefix}-submit"
  local expiry_app="${prefix}-expiry"
  local submit_sql
  local row_check
  local expected_count

  case "$kind" in
    enquiry)
      submit_sql="insert into public.site_enquiries(project_id, version_id, owner_user_id, sender_name, sender_email, message) values ('$project_id', '$version_id', '$owner_id', 'Race Visitor', 'race@example.invalid', 'race-enquiry-$iteration');"
      row_check="select count(*) from public.site_enquiries where project_id = '$project_id' and message = 'race-enquiry-$iteration';"
      ;;
    form)
      submit_sql="insert into public.site_form_submissions(project_id, site_version_id, owner_user_id, privacy_config_version_id, form_id, form_version, form_title_snapshot, answers_snapshot, summary_snapshot, consent_choices, submission_key) values ('$project_id', '$version_id', '$owner_id', '$privacy_id', 'contact-form', '1.0.0', 'Contact form', '[]'::jsonb, '{}'::jsonb, '{}'::jsonb, 'race-form-$iteration');"
      row_check="select count(*) from public.site_form_submissions where project_id = '$project_id' and submission_key = 'race-form-$iteration';"
      ;;
    review)
      submit_sql="insert into private.site_customer_reviews(project_id, owner_user_id, site_slug_snapshot, author_name, author_email, rating, review_text) values ('$project_id', '$owner_id', 'concurrency-validation-c0ffee01', 'Race Visitor', 'race@example.invalid', 5, 'race-review-$iteration');"
      row_check="select count(*) from private.site_customer_reviews where project_id = '$project_id' and review_text = 'race-review-$iteration';"
      ;;
    *)
      echo "Unknown submission kind: $kind" >&2
      return 1
      ;;
  esac

  if [ "$order" = "submit-first" ]; then
    expected_count=1
  else
    expected_count=0
  fi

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
SQL

  # Hold owner -> project locks. Queue the first real transaction, wait until
  # PostgreSQL confirms it is blocked, then queue the competing transaction.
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
  if [ "$order" = "submit-first" ]; then
    first_app="$submit_app"; first_sql="$submit_sql"
    second_app="$expiry_app"; second_sql="select public.expire_site_publication_entitlements(pg_catalog.statement_timestamp(), 50);"
  else
    first_app="$expiry_app"; first_sql="select public.expire_site_publication_entitlements(pg_catalog.statement_timestamp(), 50);"
    second_app="$submit_app"; second_sql="$submit_sql"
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

  if [ "$order" = "submit-first" ]; then
    if ! wait "$first_pid"; then cat "$run_dir/first-$prefix.log"; return 1; fi
    if ! wait "$second_pid"; then cat "$run_dir/second-$prefix.log"; return 1; fi
  else
    if ! wait "$first_pid"; then cat "$run_dir/first-$prefix.log"; return 1; fi
    if wait "$second_pid"; then
      echo "Expected $kind submission to be rejected after expiry, but it succeeded." >&2
      cat "$run_dir/second-$prefix.log"
      return 1
    fi
  fi

  local actual_count
  actual_count="$(psql "$DATABASE_URL" -XAtq -v ON_ERROR_STOP=1 -c "$row_check")"
  if [ "$actual_count" != "$expected_count" ]; then
    echo "Expected $expected_count $kind submissions for $order, found $actual_count." >&2
    cat "$run_dir/first-$prefix.log" "$run_dir/second-$prefix.log"
    return 1
  fi

  psql "$DATABASE_URL" -X -v ON_ERROR_STOP=1 <<SQL
do \$assert\$
begin
  if not exists (
    select 1 from public.site_billing_accounts
     where project_id = '$project_id' and billing_status = 'paused'
       and billing_period_end <= pg_catalog.clock_timestamp()
  ) then
    raise exception 'submission_expiry_race_billing_not_expired_$prefix';
  end if;
  if not exists (
    select 1 from public.site_projects
     where id = '$project_id' and status = 'draft'
  ) then
    raise exception 'submission_expiry_race_project_not_unpublished_$prefix';
  end if;
  if not exists (
    select 1 from public.site_publications
     where project_id = '$project_id' and is_published = false
  ) then
    raise exception 'submission_expiry_race_publication_not_unpublished_$prefix';
  end if;
end
\$assert\$;
SQL

  echo "PASS $kind-versus-expiry race ($order)"
}

run_submission_race enquiry submit-first 1
run_submission_race enquiry expiry-first 2
run_submission_race form submit-first 3
run_submission_race form expiry-first 4
run_submission_race review submit-first 5
run_submission_race review expiry-first 6

psql "$DATABASE_URL" -X -v ON_ERROR_STOP=1 <<SQL
update private.site_public_submission_release_settings
   set enquiries_enabled = false, forms_enabled = false, reviews_enabled = false
 where singleton = true;

do \$assert\$
begin
  if not exists (
    select 1 from private.site_public_submission_release_settings
     where singleton = true
       and enquiries_enabled = false and forms_enabled = false and reviews_enabled = false
  ) then
    raise exception 'submission_release_switches_not_restored_to_fail_closed';
  end if;
  if not exists (
    select 1 from private.site_asset_release_settings
     where singleton = true
       and public_enforcement_enabled = false
       and private_asset_delivery_enabled = false
       and preview_publishing_enabled = false
  ) then
    raise exception 'asset_or_public_enforcement_switch_changed_during_test';
  end if;
end
\$assert\$;
SQL

echo "PASS six PostgreSQL 17 submission-versus-expiry races; release switches restored to fail-closed."
