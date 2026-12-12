#!/usr/bin/env bash
# Disposable CI only: never accept a remote database URL.
set -euo pipefail
: "${PG_CONTAINER:?Disposable container required}"
sql(){ docker exec -i "$PG_CONTAINER" psql -X -qAt -U postgres -d postgres -v ON_ERROR_STOP=1 "$@"; }
tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT
# Separate database in the disposable container; roles already exist from provider-run.
docker exec "$PG_CONTAINER" createdb -U postgres support_package_rehearsal
sql(){ docker exec -i "$PG_CONTAINER" psql -X -qAt -U postgres -d support_package_rehearsal -v ON_ERROR_STOP=1 "$@"; }
sed 's/^create role anon;create role authenticated;create role service_role;//' tests/support-postgres/setup.sql | sql
sql < supabase/validation/site_studio_customer_support_proposal.sql
sql -c "alter table private.site_customer_support_tickets add column test_refund_payment_id text; update private.site_customer_support_settings set enabled=true"
bash supabase/proposals/intelligent-support-activation/package.sh "$tmp/package"
(cd "$tmp/package";sha256sum -c SHA256SUMS)
for f in "$tmp/package"/0*.sql; do sql < "$f"; done
test "$(sql -c 'select enabled and not threads_enabled and not intelligence_enabled from private.site_customer_support_settings where singleton')" = t
test "$(sql -c 'select not enabled from private.support_ai_provider_settings where singleton')" = t
a=10000000-0000-4000-8000-000000000001
ticket=$(sql -c "set role authenticated;set request.jwt.claim.sub='$a';select public.create_my_support_ticket(null,'technical_issue','Rollback fixture','Preserve this ticket')")
sql -c "update private.site_customer_support_settings set threads_enabled=true,intelligence_enabled=true;update private.support_ai_provider_settings set enabled=true;update private.support_ai_mock_settings set enabled=true"
sql -c "set role authenticated;set request.jwt.claim.sub='$a';select public.send_support_thread_message('$ticket',false,'30000000-0000-4000-8000-000000000001','Preserve this reply',false)" >/dev/null
sql < "$tmp/package/disable.sql"
test "$(sql -c 'select enabled and not threads_enabled and not intelligence_enabled from private.site_customer_support_settings where singleton')" = t
test "$(sql -c 'select not enabled from private.support_ai_provider_settings where singleton')" = t
test "$(sql -c 'select not enabled from private.support_ai_mock_settings where singleton')" = t
test "$(sql -c "select count(*) from private.site_customer_support_tickets where id='$ticket'")" = 1
test "$(sql -c "select count(*) from private.site_support_thread_messages where ticket_id='$ticket'")" = 1
echo 'Full six-stage SQL package and data-preserving disable rehearsal passed'
