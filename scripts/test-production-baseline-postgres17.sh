#!/usr/bin/env sh
set -eu

: "${PGHOST:=127.0.0.1}"
: "${PGPORT:=5432}"
: "${PGUSER:=postgres}"
: "${PGDATABASE:=postgres}"
: "${PGPASSWORD:=postgres}"
export PGHOST PGPORT PGUSER PGDATABASE PGPASSWORD

PSQL="psql -X -v ON_ERROR_STOP=1"

echo "==> Bootstrapping disposable Supabase Auth/Storage catalog stubs on PostgreSQL 17"
$PSQL -f scripts/production-baseline-postgres17-bootstrap.sql

for migration in \
  supabase/production-baseline/001_identity.sql \
  supabase/production-baseline/002_account_state.sql \
  supabase/production-baseline/003_site_studio_core.sql \
  supabase/production-baseline/004_active_package_releases.sql \
  supabase/production-baseline/005_owner_access_and_publication_rpcs.sql \
  supabase/production-baseline/006_immutable_versions_and_unpublish.sql \
  supabase/production-baseline/007_private_site_asset_storage.sql \
  supabase/production-baseline/008_public_asset_proxy_budgets.sql \
  supabase/production-baseline/009_billing_entitlement_records.sql \
  supabase/production-baseline/010_private_asset_release_settings.sql \
  supabase/production-baseline/011_public_site_asset_entitlement.sql \
  supabase/production-baseline/012_public_site_read_entitlement.sql \
  supabase/production-baseline/013_unified_forms_privacy.sql \
  supabase/production-baseline/014_public_customer_reviews.sql \
  supabase/production-baseline/015_customer_support.sql \
  supabase/production-baseline/016_owner_billing_notification_reads.sql \
  supabase/production-baseline/017_platform_owner_aal2_operations.sql \
  supabase/production-baseline/018_entitlement_lifecycle_operations.sql \
  supabase/production-baseline/019_account_deletion_operations.sql \
  supabase/production-baseline/020_public_submission_privacy_release.sql
do
  echo "==> Applying ${migration}"
  $PSQL -f "$migration"
done

echo "==> Running PostgreSQL 17 catalog, RLS, bucket, ACL and entitlement assertions"
$PSQL -f scripts/production-baseline-postgres17-assertions.sql
echo "==> Running account-deletion manifest, receipt and recovery contracts"
$PSQL -f scripts/production-baseline-account-deletion-tests.sql
echo "==> Running public submission privacy release and retention contracts"
$PSQL -f scripts/production-baseline-public-submission-tests.sql

echo "==> Verifying anon cannot execute the service-role-only public entitlement RPC"
if $PSQL -At -c "set role anon; select public.site_project_has_public_entitlement('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa');" >/tmp/anon-entitlement.out 2>/tmp/anon-entitlement.err; then
  echo "ERROR: anon unexpectedly executed public entitlement RPC" >&2
  exit 1
fi
grep -qi "permission denied" /tmp/anon-entitlement.err

echo "==> Verifying service_role can execute the same RPC"
service_result=$($PSQL -qAt -c "set role service_role" -c "select public.site_project_has_public_entitlement('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa');")
[ "$service_result" = "f" ] || {
  echo "ERROR: expected service_role call to succeed and return false for paused fixture; got: $service_result" >&2
  exit 1
}


echo "==> Stress-testing atomic request-budget reservations with 12 concurrent sessions"
tmpdir=$(mktemp -d "${TMPDIR:-/tmp}/production-baseline-pg17.XXXXXX")
trap 'rm -rf "$tmpdir"' EXIT HUP INT TERM

i=1
while [ "$i" -le 12 ]; do
  (
    psql -X -qAt -v ON_ERROR_STOP=1 \
      -c "set role service_role" \
      -c "select public.reserve_site_public_asset_request_budget('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',5,5);"
  ) > "$tmpdir/request.$i" 2> "$tmpdir/request.$i.err" &
  i=$((i + 1))
done
wait

request_granted=$(grep -h -x 't' "$tmpdir"/request.* | wc -l | tr -d ' ')
request_results=$(grep -h -E '^(t|f)' "$tmpdir"/request.* | wc -l | tr -d ' ')
[ "$request_granted" = "5" ] && [ "$request_results" = "12" ] || {
  echo "ERROR: expected exactly 5 of 12 concurrent request reservations; granted=$request_granted results=$request_results" >&2
  cat "$tmpdir"/request.*.err >&2
  exit 1
}

echo "==> Stress-testing atomic byte-budget reservations with 8 concurrent sessions"
i=1
while [ "$i" -le 8 ]; do
  (
    psql -X -qAt -v ON_ERROR_STOP=1 \
      -c "set role service_role" \
      -c "select public.reserve_site_public_asset_bytes('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',1048576,3145728,3145728);"
  ) > "$tmpdir/bytes.$i" 2> "$tmpdir/bytes.$i.err" &
  i=$((i + 1))
done
wait

bytes_granted=$(grep -h -x 't' "$tmpdir"/bytes.* | wc -l | tr -d ' ')
bytes_results=$(grep -h -E '^(t|f)' "$tmpdir"/bytes.* | wc -l | tr -d ' ')
[ "$bytes_granted" = "3" ] && [ "$bytes_results" = "8" ] || {
  echo "ERROR: expected exactly 3 of 8 concurrent 1 MiB byte reservations; granted=$bytes_granted results=$bytes_results" >&2
  cat "$tmpdir"/bytes.*.err >&2
  exit 1
}


echo "==> Verifying account-write helper serializes against the shared deletion advisory-lock key"
lock_user="11111111-1111-4111-8111-111111111111"
(
  psql -X -qAt -v ON_ERROR_STOP=1 \
    -c "begin" \
    -c "set role authenticated" \
    -c "select set_config('request.jwt.claim.sub','$lock_user',false)" \
    -c "select private.is_active_account_for_write()" \
    -c "select pg_sleep(2)" \
    -c "commit"
) > "$tmpdir/account-lock-holder.out" 2> "$tmpdir/account-lock-holder.err" &
holder_pid=$!

attempt=0
while ! grep -q '^t' "$tmpdir/account-lock-holder.out"; do
  attempt=$((attempt + 1))
  if [ "$attempt" -ge 30 ]; then
    echo "ERROR: account-write helper did not acquire its lock in time" >&2
    cat "$tmpdir/account-lock-holder.err" >&2
    exit 1
  fi
  sleep 0.1
done

lock_start=$(date +%s)
psql -X -qAt -v ON_ERROR_STOP=1 \
  -c "begin" \
  -c "select pg_advisory_xact_lock(hashtextextended('$lock_user',0))" \
  -c "select 1" \
  -c "commit" > "$tmpdir/deletion-lock-waiter.out" 2> "$tmpdir/deletion-lock-waiter.err"
lock_end=$(date +%s)
lock_elapsed=$((lock_end - lock_start))
wait "$holder_pid"

[ "$lock_elapsed" -ge 1 ] && grep -q '^1' "$tmpdir/deletion-lock-waiter.out" || {
  echo "ERROR: shared deletion/write lock was not serialized; elapsed_seconds=$lock_elapsed" >&2
  cat "$tmpdir/account-lock-holder.err" "$tmpdir/deletion-lock-waiter.err" >&2
  exit 1
}

echo "PASS: all 20 modules replayed; PostgreSQL 17 catalog, ACL, entitlement, budget concurrency and shared account-lock contracts passed"
