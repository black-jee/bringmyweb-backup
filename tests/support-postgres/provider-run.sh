#!/usr/bin/env bash
set -euo pipefail
: "${PG_CONTAINER:?Disposable PostgreSQL container required}"
tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT
sql(){ docker exec -i "$PG_CONTAINER" psql -X -qAt -U postgres -d postgres -v ON_ERROR_STOP=1 "$@"; }
a=10000000-0000-4000-8000-000000000001
b=10000000-0000-4000-8000-000000000002
sql < tests/support-postgres/setup.sql
sql < supabase/proposals/intelligent-support-ai/provider-usage.sql
sql < supabase/proposals/intelligent-support-ai/provider-retention.sql
test "$(sql -c "set role service_role;select public.reserve_support_ai_provider_usage('$a')")" = f
sql -c "update private.support_ai_provider_settings set enabled=true,eligibility_reviewed=true,privacy_reviewed=true,free_project_verified=true,account_daily=2,global_daily=3,global_minute=5"
reserve(){ sql -c "set role service_role;select count(*) filter(where ok) from (select public.reserve_support_ai_provider_usage('$1') ok from generate_series(1,4)) q"; }
reserve "$a" > "$tmp/a" & p1=$!
reserve "$b" > "$tmp/b" & p2=$!
wait "$p1";wait "$p2"
test "$(( $(cat "$tmp/a") + $(cat "$tmp/b") ))" = 3
test "$(sql -c "select max(attempts)<=2 and sum(attempts)=3 from private.support_ai_provider_account_usage")" = t
test "$(sql -c "select sum(attempts) from private.support_ai_provider_global_usage where bucket_kind='day'")" = 3
echo 'Provider concurrent daily and account caps passed'
sql -c "update private.support_ai_provider_settings set enabled=false"
test "$(sql -c "set role service_role;select public.reserve_support_ai_provider_usage('$a')")" = f
echo 'Provider disable gate passed'
