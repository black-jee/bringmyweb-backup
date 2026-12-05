#!/usr/bin/env bash
# Runs only in the isolated CI PostgreSQL service. No remote URL accepted.
set -euo pipefail
[[ "${GITHUB_ACTIONS:-}" == true ]]
export PGPASSWORD=disposable_fixture_only
unset PGHOST PGPORT PGDATABASE PGUSER PGSERVICE PGSERVICEFILE PGOPTIONS
createdb -h 127.0.0.1 -p 5432 -U postgres test_upgrade_claim_fixture
p() { psql -X -qAt -h 127.0.0.1 -p 5432 -U postgres -d test_upgrade_claim_fixture -v ON_ERROR_STOP=1 "$@"; }
[[ "$(p -c "select current_database()||':'||(current_setting('server_version_num')::int/10000)")" == test_upgrade_claim_fixture:17 ]]
p <<'SQL'
DO $roles$
BEGIN
 IF NOT EXISTS(select 1 from pg_roles where rolname='anon') THEN create role anon nologin; END IF;
 IF NOT EXISTS(select 1 from pg_roles where rolname='authenticated') THEN create role authenticated nologin; END IF;
 IF NOT EXISTS(select 1 from pg_roles where rolname='service_role') THEN create role service_role nologin; END IF;
END;
$roles$;
create schema private;
create schema auth;
create function auth.jwt() returns jsonb language sql stable as $$select coalesce(nullif(current_setting('request.jwt.claims',true),''),'{}')::jsonb$$;
create table auth.users(id uuid primary key,banned_until timestamptz,raw_app_meta_data jsonb);
create table public.site_projects(id uuid primary key,owner_user_id uuid);
create table private.account_deletion_jobs(user_id uuid primary key);
create table private.site_test_payment_lane_settings(singleton boolean primary key,enabled boolean);
insert into private.site_test_payment_lane_settings values(true,false);
create table private.fixture_gates(preview boolean,ready boolean);
insert into private.fixture_gates values(true,true);
create function private.site_preview_publishing_release_ready() returns boolean language sql as $$select preview from private.fixture_gates$$;
create function private.site_studio_schema_installation_ready() returns boolean language sql as $$select ready from private.fixture_gates$$;
create table private.site_test_payment_upgrade_orders(id uuid primary key,owner_user_id uuid,project_id uuid,status text,provider_order_id text,quote_expires_at timestamptz,updated_at timestamptz);
SQL
p -f supabase/validation/site_test_payment_upgrade_provider_claim.sql
p <<'SQL'
insert into auth.users values('00000000-0000-4000-8000-000000000001',null,'{}');
insert into public.site_projects values('00000000-0000-4000-8000-000000000002','00000000-0000-4000-8000-000000000001');
insert into private.site_test_payment_upgrade_orders values
('00000000-0000-4000-8000-000000000003','00000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000002','reserved',null,now()+interval '1 hour',now()),
('00000000-0000-4000-8000-000000000004','00000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000002','reserved',null,now()-interval '1 hour',now()),
('00000000-0000-4000-8000-000000000005','00000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000002','reserved',null,now()+interval '1 hour',now());
SQL
claim() { p -c "set role service_role; set request.jwt.claims = '{\"role\":\"service_role\"}'; select public.claim_site_test_payment_upgrade_provider_request('$1');"; }
oid=00000000-0000-4000-8000-000000000003
expired=00000000-0000-4000-8000-000000000004
blocked=00000000-0000-4000-8000-000000000005
[[ "$(p -c "select count(*) from pg_roles where rolname in ('anon','authenticated') and has_function_privilege(rolname,'public.claim_site_test_payment_upgrade_provider_request(uuid)','execute')")" == 0 ]]
[[ "$(claim "$oid")" == f ]]
p -c 'update private.site_test_payment_lane_settings set enabled=true;update private.fixture_gates set preview=false;'
[[ "$(claim "$oid")" == f ]]
p -c 'update private.fixture_gates set preview=true,ready=false;'
[[ "$(claim "$oid")" == f ]]
p -c 'update private.fixture_gates set ready=true;'
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
pids=()
for i in {1..8}; do claim "$oid" >"$tmp/$i" & pids+=("$!"); done
for pid in "${pids[@]}"; do wait "$pid"; done
[[ "$(grep -xhc t "$tmp/"* | awk '{s+=$1} END{print s}')" == 1 ]]
[[ "$(grep -xhc f "$tmp/"* | awk '{s+=$1} END{print s}')" == 7 ]]
[[ "$(claim "$oid")" == f ]]
[[ "$(claim "$expired")" == f ]]
[[ "$(p -c "select status from private.site_test_payment_upgrade_orders where id='$oid'")" == provider_unknown ]]
p -c "insert into private.account_deletion_jobs values('00000000-0000-4000-8000-000000000001')"
[[ "$(claim "$blocked")" == f ]]
p -c "delete from private.account_deletion_jobs; update auth.users set banned_until=now()+interval '1 hour'"
[[ "$(claim "$blocked")" == f ]]
echo 'PASS: 8 PostgreSQL 17 sessions, 1 claim winner, 7 denied, expiry, release gates, deletion, suspension and ACL'
