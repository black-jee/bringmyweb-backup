"""Real competing PostgreSQL sessions against a disposable CI database only."""
import concurrent.futures
import os
import subprocess
import sys
import threading

DB = sys.argv[1]
if os.environ.get("GITHUB_ACTIONS") != "true" or DB != "postgresql://postgres:disposable_fixture_only@127.0.0.1:5432/affiliate_concurrency_fixture":
    raise SystemExit("disposable CI fixture required")

def sql(query):
    return subprocess.check_output(["psql", DB, "-X", "-qAt", "-v", "ON_ERROR_STOP=1", "-c", query], text=True, timeout=35).strip()

A = "50000000-0000-4000-8000-000000000001"
OWNER = "50000000-0000-4000-8000-000000000002"
PARTNER = "50000000-0000-4000-8000-000000000003"

sql(f"""
insert into auth.users(id) values('{A}'),('{OWNER}');
insert into private.bmw_affiliates(id,owner_user_id,referral_code,status) values('{PARTNER}','{A}','CONCURRENCYFIXTURE001','active');
update private.bmw_affiliate_program_settings set enabled=true,operator_enabled=true,accrual_enabled=true,withdrawals_enabled=true;
select private.bmw_affiliate_record_verified_destination('{PARTNER}','fixture-concurrency-destination','***@fixture',repeat('d',64),now());
do $fixture$
declare u uuid; c uuid; i integer;
begin
 for i in 1..3 loop
  u:=gen_random_uuid();
  insert into auth.users(id) values(u);
  insert into private.bmw_affiliate_attributions(referred_user_id,affiliate_id,attributed_at,expires_at) values(u,'{PARTNER}',now()-interval '20 days',now()+interval '10 days');
  insert into private.bmw_affiliate_commissions(affiliate_id,referred_user_id,provider_payment_id,payment_mode,currency,eligible_amount_minor,captured_at,eligible_after,status) values('{PARTNER}',u,'pay_concurrency_'||i,'live','INR',120000,now()-interval '19 days',now()-interval '4 days','approved') returning id into c;
  insert into private.bmw_affiliate_payment_clearance values(c,now(),'pay_concurrency_'||i,repeat('a',64),true);
 end loop;
end $fixture$;
""")

def race(commands):
    barrier = threading.Barrier(len(commands))
    def run(query):
        barrier.wait(timeout=10)
        return sql(query)
    with concurrent.futures.ThreadPoolExecutor(max_workers=len(commands)) as pool:
        return list(pool.map(run, commands))

# Each session holds its transaction briefly so competing requests overlap.
request = f"""
begin;
set local statement_timeout='15s';
set local fixture.uid='{A}';
select private.bmw_affiliate_request_withdrawal();
select pg_sleep(0.15);
commit;
"""
ids = [result.strip() for result in race([request]*6)]
assert len(set(ids)) == 1 and ids[0], ids
pid = ids[0]
assert sql(f"select count(*)||':'||sum(amount_minor) from private.bmw_affiliate_payouts where affiliate_id='{PARTNER}'") == "1:72000"
assert sql(f"select count(*) from private.bmw_affiliate_payout_reservations where payout_id='{pid}'") == "3"
print("PASS: six simultaneous withdrawal requests reserve funds once")

# Concurrent owner cancellation vs rejection: one state transition can win.
def transition(next_state):
    return f"""
begin;
set local statement_timeout='15s';
set local fixture.uid='{OWNER}';
set local fixture.owner='yes';
set local fixture.aal='aal2';
do $race$
begin
 perform private.bmw_affiliate_review_payout('{pid}','requested','{next_state}');
exception when serialization_failure then null;
end $race$;
select pg_sleep(0.15);
commit;
"""
race([transition("cancelled"),transition("rejected")])
assert sql(f"select status from private.bmw_affiliate_payouts where id='{pid}'") in ("cancelled","rejected")
assert sql(f"select count(*) from private.bmw_affiliate_payout_events where payout_id='{pid}'") == "1"
assert sql(f"select count(*) from private.bmw_affiliate_payout_reservations where payout_id='{pid}'") == "0"
print("PASS: competing owner actions record one transition and release reservations once")

# Concurrent request retries after release must produce a different, unique payout.
second = race([request]*4)
assert len(set(second)) == 1 and second[0] != pid, second
assert sql(f"select count(*) from private.bmw_affiliate_payouts where affiliate_id='{PARTNER}' and status in ('requested','reviewing')") == "1"
assert sql("select count(*) from private.bmw_affiliate_payout_reservations") == "3"
print("PASS: released commissions can be reserved once in a new payout")
