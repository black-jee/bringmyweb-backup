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
  supabase/production-baseline/011_public_site_asset_entitlement.sql
do
  echo "==> Applying ${migration}"
  $PSQL -f "$migration"
done

echo "==> Running PostgreSQL 17 catalog, RLS, bucket, ACL and entitlement assertions"
$PSQL -f scripts/production-baseline-postgres17-assertions.sql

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

echo "PASS: all 11 clean-baseline modules replayed on PostgreSQL 17"
