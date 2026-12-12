#!/usr/bin/env bash
set -euo pipefail
: "${PG_CONTAINER:?Disposable service container required}"
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
psql_local(){ docker exec -i "$PG_CONTAINER" psql -X -qAt -U postgres -d postgres -v ON_ERROR_STOP=1 "$@"; }
a=10000000-0000-4000-8000-000000000001
b=10000000-0000-4000-8000-000000000002
o=10000000-0000-4000-8000-000000000003
k=30000000-0000-4000-8000-000000000001
psql_local < tests/support-postgres/setup.sql
psql_local < supabase/validation/site_studio_customer_support_proposal.sql
psql_local -c "alter table private.site_customer_support_tickets add column test_refund_payment_id text; update private.site_customer_support_settings set enabled=true"
psql_local < supabase/proposals/intelligent-support-threads.sql
psql_local < supabase/proposals/intelligent-support-ai/usage.sql
psql_local < supabase/proposals/intelligent-support-intelligence.sql
psql_local < supabase/proposals/intelligent-support-retention.sql
psql_local -c "update private.site_customer_support_settings set threads_enabled=true,intelligence_enabled=true; update private.support_ai_mock_settings set enabled=true,eligibility_reviewed=true,privacy_reviewed=true,account_daily=2,global_daily=3,global_minute=5"
as_customer(){ local actor="$1"; shift; psql_local -c "set role authenticated; set request.jwt.claim.sub='$actor'; $*"; }
# Two actual database sessions compete for the same rolling account cap.
for n in 1 2; do as_customer "$a" "select count(*) filter(where ok) from (select public.record_support_question(gen_random_uuid(),'edit','2026-12-12.1') ok from generate_series(1,30)) q" > "$tmp/cap$n" & if [ "$n" = 1 ]; then p1=$!; else p2=$!; fi; done
wait "$p1";wait "$p2"
test "$(( $(cat "$tmp/cap1") + $(cat "$tmp/cap2") ))" = 50
test "$(psql_local -c "select count(*) from private.support_intelligence_questions where actor_id='$a'")" = 50
echo "SUPPORT_CONCURRENCY account cap 50/60 attempts correct"
# Concurrent same-event replay must not double count.
as_customer "$b" "select public.record_support_question('$k','edit','2026-12-12.1')" > "$tmp/replay1" & p1=$!
as_customer "$b" "select public.record_support_question('$k','edit','2026-12-12.1')" > "$tmp/replay2" & p2=$!
wait "$p1";wait "$p2";test "$(cat "$tmp/replay1")" = t;test "$(cat "$tmp/replay2")" = t
test "$(psql_local -c "select count(*) from private.support_intelligence_questions where actor_id='$b'")" = 1
echo "SUPPORT_CONCURRENCY event idempotency correct"
# Two sessions compete for a shared daily provider cap, no provider calls.
psql_local -c "set role service_role;select count(*) filter(where ok) from (select public.reserve_support_ai_mock_usage('$a') ok from generate_series(1,4)) q" > "$tmp/quota1" & p1=$!
psql_local -c "set role service_role;select count(*) filter(where ok) from (select public.reserve_support_ai_mock_usage('$b') ok from generate_series(1,4)) q" > "$tmp/quota2" & p2=$!
wait "$p1";wait "$p2";test "$(( $(cat "$tmp/quota1") + $(cat "$tmp/quota2") ))" = 3
test "$(psql_local -c "select sum(attempts) from private.support_ai_mock_account_usage")" = 3
echo "SUPPORT_CONCURRENCY global reservation cap correct"
ticket=$(as_customer "$b" "select public.create_my_support_ticket(null,'technical_issue','Synthetic concurrency','Original request')")
psql_local -c "set role authenticated;set request.jwt.claim.sub='$o';set request.jwt.claim.aal='aal2';select public.update_site_customer_support_ticket_status('$ticket','resolved')" >/dev/null
# Concurrent reopen replay: one reply and one audited status transition.
as_customer "$b" "select public.send_support_thread_message('$ticket',false,'$k','Still needs help',true)->>'message_id'" > "$tmp/msg1" & p1=$!
as_customer "$b" "select public.send_support_thread_message('$ticket',false,'$k','Still needs help',true)->>'message_id'" > "$tmp/msg2" & p2=$!
wait "$p1";wait "$p2";test "$(cat "$tmp/msg1")" = "$(cat "$tmp/msg2")"
test "$(psql_local -c "select count(*) from private.site_support_thread_messages where ticket_id='$ticket'")" = 1
test "$(psql_local -c "select count(*) from private.site_customer_support_ticket_events where ticket_id='$ticket' and new_status='in_progress'")" = 1
echo "SUPPORT_CONCURRENCY reopen replay correct"
# Account-deletion transaction holds the exact existing advisory lock. A later
# customer mutation must wait, then deny after the deletion marker commits.
psql_local > "$tmp/deletion" <<SQL &
begin;
select pg_advisory_xact_lock(hashtextextended('$b',0));
insert into private.account_deletion_jobs values('$b');
\echo LOCKED
select pg_sleep(3);
commit;
SQL
p1=$!
for i in $(seq 1 100);do grep -q LOCKED "$tmp/deletion" && break;sleep 0.05;done
grep -q LOCKED "$tmp/deletion"
if as_customer "$b" "select public.record_support_question(gen_random_uuid(),'edit','2026-12-12.1')" > "$tmp/deny" 2>&1;then echo "unexpected write during deletion";exit 1;fi
wait "$p1";grep -q support_intelligence_denied "$tmp/deny"
test "$(psql_local -c "select count(*) from private.support_intelligence_questions where actor_id='$b'")" = 1
echo "SUPPORT_CONCURRENCY account deletion fence correct"
