"""Disposable PG17 only: real concurrent sessions, actual refund SQL and ACLs."""
import os, subprocess, time
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor

container = os.environ["PG_CONTAINER"]
root = Path(__file__).resolve().parents[2]
db = "commercial_refund_race"
def sql(statement, database=db, check=True):
    p = subprocess.run(["docker","exec","-i",container,"psql","-XAt","-U","postgres","-d",database,"-v","ON_ERROR_STOP=1"],input=statement,text=True,capture_output=True,timeout=25)
    if check and p.returncode:
        raise AssertionError(p.stderr)
    return p
sql("create database "+db, "postgres")
sql("""
create schema private;
-- API roles already exist in the workflow's primary fixture database; roles are cluster-wide.
create table private.site_test_payment_orders(id uuid primary key, owner_user_id uuid not null, project_id uuid not null, commercial_terms_id uuid, provider_payment_id text,provider_order_id text,status text,verification_status text,amount_minor int,currency text,paid_at timestamptz);
create table private.commercial_test_order_terms(order_id uuid primary key,payment_mode text,amount_minor int,currency text);
create table private.commercial_test_settlements(order_id uuid primary key,provider_payment_id text,provider_order_id text,paid_at timestamptz);
create table private.commercial_test_upgrade_reservations(id uuid primary key,account_id uuid not null,project_id uuid not null);
create table private.commercial_test_upgrade_captures(reservation_id uuid primary key,provider_payment_id text,amount_minor int,currency text);
create table private.commercial_test_upgrade_provider_orders(reservation_id uuid primary key,provider_order_id text,amount_minor int,currency text);
create table private.commercial_test_upgrade_activations(reservation_id uuid primary key);
create function private.commercial_test_immutable_evidence() returns trigger language plpgsql as $$begin raise exception 'immutable';end$$;
insert into private.site_test_payment_orders values ('00000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000002','00000000-0000-0000-0000-000000000003','00000000-0000-0000-0000-000000000001','pay_base','order_base','paid','verified',1000,'INR','2020-01-01Z');
insert into private.commercial_test_order_terms values ('00000000-0000-0000-0000-000000000001','test',1000,'INR');
insert into private.commercial_test_settlements values ('00000000-0000-0000-0000-000000000001','pay_base','order_base','2020-01-01Z');
insert into private.commercial_test_upgrade_reservations values ('00000000-0000-0000-0000-000000000004','00000000-0000-0000-0000-000000000002','00000000-0000-0000-0000-000000000003');
insert into private.commercial_test_upgrade_captures values ('00000000-0000-0000-0000-000000000004','pay_upgrade',1000,'INR');
insert into private.commercial_test_upgrade_provider_orders values ('00000000-0000-0000-0000-000000000004','order_upgrade',1000,'INR');
""")
for name in ["commercial-test-verified-refunds","commercial-test-upgrade-verified-refunds","commercial-test-refund-lock-order"]:
    sql((root/"supabase/proposals"/(name+".sql")).read_text())
def base(key, amount):
    return f"select public.commercial_test_record_verified_refund('{key}','pay_base','order_base',{amount},1000,'INR','2020-01-01Z');"
def upgrade(key, amount):
    return f"select private.commercial_test_record_upgrade_verified_refund('{key}','pay_upgrade','order_upgrade',{amount},1000,'INR','2020-01-01Z');"
def race(first, second, expected_error=None, expected_output='"duplicate": true'):
    # The first writer holds its transaction until the observer sees the second
    # session waiting on an advisory lock; then commit the first writer.
    holder = subprocess.Popen(["docker","exec","-i",container,"psql","-XAt","-U","postgres","-d",db,"-v","ON_ERROR_STOP=1"],stdin=subprocess.PIPE,stdout=subprocess.PIPE,stderr=subprocess.PIPE,text=True,bufsize=1)
    try:
        holder.stdin.write("begin; set local statement_timeout='15s'; set local lock_timeout='10s';"+first+"\n")
        holder.stdin.flush()
        # The marker is emitted only after the first SQL statement completes.
        holder.stdin.write("select 'ready';\n");holder.stdin.flush()
        while True:
            line=holder.stdout.readline()
            if not line: raise AssertionError("first writer exited: "+holder.stderr.read())
            if line.strip()=="ready": break
        with ThreadPoolExecutor(max_workers=1) as pool:
            future=pool.submit(sql,"set application_name='refund_race_waiter'; set statement_timeout='15s'; set lock_timeout='10s';"+second,db,False)
            try:
                deadline=time.monotonic()+5
                while time.monotonic()<deadline:
                    if sql("select count(*) from pg_stat_activity where datname=current_database() and application_name='refund_race_waiter' and wait_event_type='Lock' and wait_event='advisory';").stdout.strip()=="1": break
                    if future.done(): raise AssertionError("second writer did not wait: "+future.result().stderr)
                    time.sleep(.05)
                else: raise AssertionError("second writer never reached advisory lock")
            finally:
                holder.stdin.write("commit;\n\\q\n");holder.stdin.flush()
            result=future.result(timeout=20)
            if expected_error:
                assert result.returncode and expected_error in result.stderr,result.stderr
            else:
                assert result.returncode==0 and expected_output in result.stdout,result.stdout+result.stderr
        assert holder.wait(timeout=5)==0,holder.stderr.read()
    finally:
        if holder.poll() is None: holder.kill();holder.wait()
for role in ["anon","authenticated"]:
    p=sql("set role "+role+";"+base("rfnd_denied",1),check=False)
    assert p.returncode and "permission denied" in p.stderr,p.stderr
p=sql("set role service_role; select * from private.commercial_test_verified_refunds;",check=False)
assert p.returncode and "permission denied" in p.stderr,p.stderr
race("set local role service_role;"+base("rfnd_duplicate",100),"set role service_role;"+base("rfnd_duplicate",100))
race(base("rfnd_cross",100),upgrade("rfnd_cross",100),"refund_identity_conflict")
race(base("rfnd_limit",700),base("rfnd_excess",101),"refund_exceeds_capture")
race(upgrade("rfnd_up_duplicate",200),upgrade("rfnd_up_duplicate",200))
race(upgrade("rfnd_up_limit",800),upgrade("rfnd_up_excess",1),"refund_exceeds_capture")
assert sql("select count(*)||':'||sum(amount_minor) from private.commercial_test_verified_refunds;").stdout.strip()=="3:900"
assert sql("select count(*)||':'||sum(amount_minor) from private.commercial_test_upgrade_verified_refunds;").stdout.strip()=="2:1000"
print("PASS: five observed independent-session refund races; customer ACL and service raw-table denial")

# Dispute evidence candidate uses the same real non-remapped capture ledgers.
sql((root/"supabase/proposals/commercial-test-dispute-evidence.sql").read_text())
def dispute(event, dispute_id="disp_base", lane="base", kind="created", status="open", amount=100, deducted=0, mode="test", stamp="2020-01-02Z", digest="a"*64):
    return f"select private.commercial_test_record_dispute_event('{mode}','{event}','{dispute_id}','pay_{lane}','order_{lane}',1000,{amount},{deducted},'INR','{kind}','{status}','{stamp}','{digest}');"
def reject(statement, expected):
    p=sql(statement,check=False)
    assert p.returncode and expected in p.stderr,p.stderr
race(dispute("evt_dispute_replay"),dispute("evt_dispute_replay"))
reject(dispute("evt_dispute_replay",amount=200),"dispute_event_conflict")
reject(dispute("evt_identity",lane="upgrade"),"dispute_identity_conflict")
reject(dispute("evt_live",mode="live"),"dispute_evidence_invalid")
reject(dispute("evt_over",amount=1001),"dispute_evidence_invalid")
reject(dispute("evt_bad_status",kind="won",status="open"),"dispute_evidence_invalid")
reject(dispute("evt_unknown",lane="unknown"),"query returned no rows")
for role in ["anon","authenticated","service_role"]:
    reject("set role "+role+";"+dispute("evt_denied"),"permission denied")
sql(dispute("evt_won",kind="won",status="won",stamp="2020-01-04Z"))
sql(dispute("evt_delayed",kind="under_review",status="under_review",stamp="2020-01-03Z"))
assert sql("select review_status||':'||financial_hold_required from private.commercial_test_dispute_review where dispute_id='disp_base';").stdout.strip()=="win_review:true"
sql(dispute("evt_conflicting_terminal",kind="lost",status="lost",deducted=100,stamp="2020-01-05Z"))
assert sql("select review_status from private.commercial_test_dispute_review where dispute_id='disp_base';").stdout.strip()=="conflicting_terminal_review"
sql(dispute("evt_upgrade",dispute_id="disp_upgrade",lane="upgrade",kind="closed",status="closed"))
assert sql("select lane||':'||review_status from private.commercial_test_dispute_review where dispute_id='disp_upgrade';").stdout.strip()=="upgrade:closure_review"
reject("delete from private.commercial_test_dispute_events;","immutable")
assert sql("select count(*) from private.commercial_test_dispute_events;").stdout.strip()=="5"
print("PASS: dispute replay race, exact identity, Test Mode, role restrictions, late events, conflicting terminal outcomes and immutable evidence")

# Real triggers over a reduced schema. Full activation/entitlement ledger replay
# remains a separate acceptance requirement.
sql("""
alter table private.commercial_test_upgrade_reservations add column source_order_id uuid;
alter table private.commercial_test_upgrade_reservations add column review jsonb;
create table private.commercial_test_upgrade_submission_intents(reservation_id uuid primary key);
""")
def uid(n):
    return f"00000000-0000-0000-0000-{n:012d}"
account, project = uid(2), uid(3)
def funding(n):
    order=uid(n)
    sql(f"""
    insert into private.site_test_payment_orders values ('{order}','{account}','{project}','{order}','pay_fund{n}','order_fund{n}','paid','verified',1000,'INR','2020-01-01Z');
    insert into private.commercial_test_order_terms values ('{order}','test',1000,'INR');
    insert into private.commercial_test_settlements values ('{order}','pay_fund{n}','order_fund{n}','2020-01-01Z');
    """)
def reserve(n, source, segments=None, owner=account):
    segments = segments or [source]
    import json
    review=json.dumps({"credit_segments":[{"order_id":uid(x)} for x in segments]})
    return f"insert into private.commercial_test_upgrade_reservations(id,account_id,project_id,source_order_id,review) values ('{uid(n)}','{owner}','{project}','{uid(source)}','{review}'::jsonb);"
def submit(n):
    return f"insert into private.commercial_test_upgrade_submission_intents values ('{uid(n)}');"
def activate(n):
    return f"insert into private.commercial_test_upgrade_activations values ('{uid(n)}');"
def fund_refund(n):
    return f"select public.commercial_test_record_verified_refund('rfnd_fund{n}','pay_fund{n}','order_fund{n}',100,1000,'INR','2020-01-01Z');"
def capture(n):
    sql(f"insert into private.commercial_test_upgrade_captures values ('{uid(n)}','pay_cap{n}',1000,'INR'); insert into private.commercial_test_upgrade_provider_orders values ('{uid(n)}','order_cap{n}',1000,'INR');")
for n in range(10,16): funding(n)
sql((root/"supabase/proposals/commercial-test-upgrade-financial-holds.sql").read_text())
sql(reserve(20,10)+submit(20)+activate(20))
reject(reserve(21,1),"commercial_upgrade_source_financial_review_required")
reject(reserve(22,10,[10,1]),"commercial_upgrade_source_financial_review_required")
reject(reserve(23,10,owner=uid(99)),"commercial_upgrade_credit_identity_invalid")
sql(reserve(24,11))
race(fund_refund(11),submit(24),"commercial_upgrade_source_financial_review_required")
sql(reserve(25,12)+submit(25))
race(fund_refund(12),activate(25),"commercial_upgrade_source_financial_review_required")
sql(reserve(26,13)+submit(26))
capture(26)
race(dispute("evt_capture_hold",dispute_id="disp_cap26",lane="cap26"),activate(26),"commercial_upgrade_capture_financial_review_required")
sql(reserve(27,14)+submit(27))
race(dispute("evt_source_hold",dispute_id="disp_fund14",lane="fund14"),activate(27),"commercial_upgrade_source_financial_review_required")
sql(reserve(28,15)+submit(28))
capture(28)
sql("select private.commercial_test_record_upgrade_verified_refund('rfnd_cap28','pay_cap28','order_cap28',100,1000,'INR','2020-01-01Z');")
# Both refund guards may reject; trigger order is alphabetical.
reject(activate(28),"commercial_upgrade_capture_financial_review_required")
assert sql("select count(*) from private.commercial_test_upgrade_activations;").stdout.strip()=="1"
assert sql("select count(*) from private.commercial_test_upgrade_submission_intents where reservation_id='"+uid(24)+"';").stdout.strip()=="0"
print("PASS: clean upgrade guard path, all funding segments checked, wrong owner denied, four observed refund/dispute versus submission/activation races")

# Payout SQL itself is real; synthetic candidate/snapshot rows isolate its
# financial transaction contract from upstream acquisition fixture generation.
sql("""
create table private.commercial_test_affiliate_snapshots(order_id uuid primary key,affiliate_id uuid);
create table private.commercial_test_affiliate_candidates(order_id uuid primary key,affiliate_id uuid,amount_minor int,rate_bps int,payable boolean,gross_simulated_commission_minor int,candidate_status text);
""")
sql((root/"supabase/proposals/commercial-test-payout-simulation.sql").read_text())
sql((root/"supabase/proposals/commercial-test-affiliate-financial-holds.sql").read_text())
def partner_funding(n):
    order, partner = uid(n),uid(n+100)
    sql(f"""
    insert into private.site_test_payment_orders values ('{order}','{account}','{project}','{order}','pay_fund{n}','order_fund{n}','paid','verified',200000,'INR','2020-01-01Z');
    insert into private.commercial_test_order_terms values ('{order}','test',200000,'INR');
    insert into private.commercial_test_settlements values ('{order}','pay_fund{n}','order_fund{n}','2020-01-01Z');
    insert into private.commercial_test_affiliate_snapshots values ('{order}','{partner}');
    insert into private.commercial_test_affiliate_candidates values ('{order}','{partner}',200000,5000,false,100000,'basis_and_refund_validation_required');
    select private.commercial_test_simulation_add_commission('{order}');
    """)
def request(n):
    return f"select private.commercial_test_simulation_request_payout('{uid(n+100)}','{uid(n+200)}');"
def transition(n,status,ref=None):
    ref_sql="null" if ref is None else "'"+ref+"'"
    return f"select private.commercial_test_simulation_transition_payout((select id from private.commercial_test_payout_simulations where affiliate_id='{uid(n+100)}'),'{status}',{ref_sql});"
def verified(n,amount=20000):
    return f"select public.commercial_test_record_verified_refund('rfnd_payout{n}','pay_fund{n}','order_fund{n}',{amount},200000,'INR','2020-01-02Z');"
def payout_dispute(n):
    return dispute(f"evt_payout{n}",dispute_id=f"disp_payout{n}",lane=f"fund{n}").replace(",1000,100,0,",",200000,100,0,")
def balance(n):
    return sql(f"select net_minor||':'||recorded_minor||':'||available_minor||':'||recovery_debt_minor||':'||review_required from private.commercial_test_simulation_balance('{uid(n+100)}');").stdout.strip()
for n in range(30,36): partner_funding(n)
assert balance(30)=="100000:0:100000:0:false"
race(verified(30),request(30),"simulation_payout_review_required")
assert balance(30)=="90000:0:0:0:true"
# Exact correspondence clears the refund-only review; amount counted once.
sql(f"select private.commercial_test_simulation_record_refund('rfnd_payout30','{uid(30)}','pay_fund30',20000,'2020-01-02Z');")
assert balance(30)=="90000:0:90000:0:false"
sql(request(30)+transition(30,"reviewing")+transition(30,"recorded_simulated","SIM-TEST0030"))
assert balance(30)=="90000:90000:0:0:false"
race(payout_dispute(31),request(31),"simulation_payout_review_required")
sql(request(32)+transition(32,"reviewing"))
race(verified(32),transition(32,"recorded_simulated","SIM-TEST0032"),"simulation_payout_balance_changed")
sql(request(33)+transition(33,"reviewing"))
race(payout_dispute(33),transition(33,"recorded_simulated","SIM-TEST0033"),"simulation_payout_balance_changed")
sql(transition(33,"rejected"))
sql(request(34)+transition(34,"reviewing")+transition(34,"recorded_simulated","SIM-TEST0034"))
sql(verified(34))
assert balance(34)=="90000:100000:0:10000:true"
sql(f"select private.commercial_test_simulation_record_refund('rfnd_payout35','{uid(35)}','pay_fund35',20000,'2020-01-02Z');")
assert balance(35)=="100000:0:0:0:true"
reject(request(35),"simulation_payout_review_required")
assert sql("select count(*) from private.commercial_test_payout_simulations where status='recorded_simulated';").stdout.strip()=="2"
print("PASS: four observed payout/evidence races, exact refund correspondence, late-refund recovery debt, unmatched adjustment hold and historical payout retention")

# Payment-segment reconciliation, exact intervals and retired upgrade sources.
# The runner uses reduced schema definitions, not a hosted entitlement writer.
sql("""
create table public.site_projects(id uuid primary key,owner_user_id uuid not null);
alter table private.commercial_test_settlements add column starts_at timestamptz not null default '2020-01-01Z';
alter table private.commercial_test_settlements add column expires_at timestamptz not null default '2020-01-31Z';
create table private.commercial_test_upgrade_settlements(reservation_id uuid primary key,account_id uuid,project_id uuid,provider_payment_id text,provider_order_id text,starts_at timestamptz,expires_at timestamptz,captured_minor int,currency text);
create table private.commercial_test_upgrade_credit_consumptions(source_order_id uuid primary key,reservation_id uuid);
create table public.fixture_publication(project_id uuid primary key, is_published boolean, document jsonb);
create table public.fixture_complimentary_access(project_id uuid primary key, expires_at timestamptz);
""")
sql(f"insert into public.site_projects values ('{project}','{account}'); insert into public.fixture_publication values ('{project}',true,'{{}}'); insert into public.fixture_complimentary_access values ('{project}','2030-01-01Z');")
for n in range(40,46): funding(n)
sql(f"""
update private.commercial_test_settlements set starts_at='2020-01-31Z',expires_at='2020-03-01Z' where order_id='{uid(41)}';
update private.commercial_test_settlements set starts_at='2020-03-01Z',expires_at='2020-03-31Z' where order_id='{uid(42)}';
""")
sql(reserve(50,43)+submit(50))
capture(50)
sql(activate(50))
sql(f"""
insert into private.commercial_test_upgrade_settlements values ('{uid(50)}','{account}','{project}','pay_cap50','order_cap50','2020-02-01Z','2020-05-01Z',1000,'INR');
insert into private.commercial_test_upgrade_credit_consumptions values ('{uid(43)}','{uid(50)}');
""")
sql((root/"supabase/proposals/commercial-test-entitlement-reconciliation.sql").read_text())
def segment(n):
    return sql(f"select review_status||':'||refunded_minor||':'||source_refunded_minor from private.commercial_test_entitlement_reconciliation_segments where purchase_id='{uid(n)}';").stdout.strip()
def snapshot():
    return f"select private.commercial_test_entitlement_reconciliation_snapshot('{account}','{project}');"
def full(n):
    return fund_refund(n).replace(",100,1000,",",1000,1000,")
assert segment(40)=="independent_paid_segment:0:0"
assert segment(43)=="replaced_by_upgrade:0:0"
assert segment(50)=="independent_paid_segment:0:0"
race(full(40),snapshot(),expected_output='"review_status": "fully_refunded_review"')
assert segment(40)=="fully_refunded_review:1000:0"
assert segment(41)=="independent_paid_segment:0:0"
assert sql(f"select starts_at::date||':'||expires_at::date from private.commercial_test_entitlement_reconciliation_segments where purchase_id='{uid(41)}';").stdout.strip()=="2020-01-31:2020-03-01"
sql(fund_refund(42))
assert segment(42)=="partial_refund_review:100:0"
sql(fund_refund(43))
assert segment(43)=="replaced_by_upgrade:100:0"
assert segment(50)=="consumed_source_refund_review:0:100"
sql(dispute("evt_reconciliation_source",dispute_id="disp_fund43",lane="fund43"))
assert segment(50)=="dispute_review:0:100"
sql("select private.commercial_test_record_upgrade_verified_refund('rfnd_cap50','pay_cap50','order_cap50',1000,1000,'INR','2020-01-01Z');")
assert segment(50)=="dispute_review:1000:100"
reject(f"select private.commercial_test_entitlement_reconciliation_snapshot('{uid(99)}','{project}');","entitlement_reconciliation_not_owned")
for role in ["anon","authenticated","service_role"]:
    reject("set role "+role+";"+snapshot(),"permission denied")
import json
facts=json.loads(sql(snapshot()).stdout)
assert facts["review_only"] and not facts["authorization_changed"]
assert sql("select is_published from public.fixture_publication;").stdout.strip()=="t"
assert sql("select expires_at::date from public.fixture_complimentary_access;").stdout.strip()=="2030-01-01"
print("PASS: locked entitlement inventory, refund versus snapshot race, independent renewal intervals, consumed credit review, dispute precedence and ownership restrictions")

# Exact evidence-bound immutable acknowledgements. A late dispute with the
# same aggregate status must still invalidate an earlier unrecorded decision.
def review(n, facts, disposition="preserve_access_pending_review", reason="review only"):
    payload=json.dumps(facts).replace("'","''")
    return f"select private.commercial_test_record_entitlement_review('{uid(n)}','{account}','{project}','{disposition}','{reason}','{payload}'::jsonb);"
old=json.loads(sql(snapshot()).stdout)
race(review(60,old),review(60,old))
assert sql("select count(*) from private.commercial_test_entitlement_review_records;").stdout.strip()=="1"
reject(review(60,old,reason="changed reason"),"entitlement_review_identity_conflict")
reject(review(61,old,disposition="revoke_access"),"entitlement_review_invalid")
# The existing dispute already holds upgrade 50; new evidence doesn't change
# its classification. The exact evidence set must nonetheless change.
sql(dispute("evt_reconciliation_source_late",dispute_id="disp_fund43",lane="fund43",kind="action_required"))
assert segment(50)=="dispute_review:1000:100"
reject(review(61,old),"entitlement_review_stale_snapshot")
assert json.loads(sql(review(60,old)).stdout)["snapshot_current"] is False
new=json.loads(sql(snapshot()).stdout)
race(fund_refund(44),review(62,new),"entitlement_review_stale_snapshot")
current=json.loads(sql(snapshot()).stdout)
assert json.loads(sql(review(62,current,"escalate_financial_review")).stdout)["duplicate"] is False
for role in ["anon","authenticated","service_role"]:
    reject("set role "+role+";"+review(63,current),"permission denied")
reject("update private.commercial_test_entitlement_review_records set reason='overwrite';","immutable")
reject("delete from private.commercial_test_entitlement_review_records;","immutable")
assert sql("select count(*) from private.commercial_test_entitlement_review_records;").stdout.strip()=="2"
assert sql("select is_published from public.fixture_publication;").stdout.strip()=="t"
assert sql("select expires_at::date from public.fixture_complimentary_access;").stdout.strip()=="2030-01-01"
print("PASS: immutable review acknowledgements, exact event binding, concurrent replay and late-refund stale decision rejection")

# Isolated account/project prevents unrelated synthetic overlapping periods
# from masking a full refund or making an unfunded gap appear paid.
sql((root/"supabase/proposals/commercial-test-entitlement-coverage-assessment.sql").read_text())
a2,p2=uid(901),uid(902)
sql(f"insert into public.site_projects values ('{p2}','{a2}');")
def isolated(n,start,end):
    sql(f"""
    insert into private.site_test_payment_orders values ('{uid(n)}','{a2}','{p2}','{uid(n)}','pay_iso{n}','order_iso{n}','paid','verified',1000,'INR','2020-01-01Z');
    insert into private.commercial_test_order_terms values ('{uid(n)}','test',1000,'INR');
    insert into private.commercial_test_settlements(order_id,provider_payment_id,provider_order_id,paid_at,starts_at,expires_at)
    values ('{uid(n)}','pay_iso{n}','order_iso{n}','2020-01-01Z','{start}','{end}');
    """)
isolated(910,"2020-01-01Z","2020-01-11Z")
isolated(911,"2020-01-21Z","2020-01-31Z")
def assess(at):
    return f"select private.commercial_test_assess_paid_coverage('{a2}','{p2}','{at}');"
def status(at):
    return json.loads(sql(assess(at)).stdout)["paid_coverage_status"]
assert status("2020-01-01Z")=="independent_segment_present"
assert status("2020-01-11Z")=="no_current_paid_segment_observed"
assert status("2020-01-20Z")=="no_current_paid_segment_observed"
assert status("2020-01-21Z")=="independent_segment_present"
assert status("2020-01-31Z")=="no_current_paid_segment_observed"
def iso_refund(n,amount,key):
    return f"select public.commercial_test_record_verified_refund('rfnd_iso{key}','pay_iso{n}','order_iso{n}',{amount},1000,'INR','2020-01-02Z');"
sql(iso_refund(910,300,1))
assert status("2020-01-05Z")=="financial_review_required"
race(iso_refund(910,700,2),assess("2020-01-05Z"),expected_output='"paid_coverage_status": "fully_refunded_ordinary_only"')
assert status("2020-01-05Z")=="fully_refunded_ordinary_only"
assert status("2020-01-11Z")=="no_current_paid_segment_observed"
assert status("2020-01-21Z")=="independent_segment_present"
assert json.loads(sql(assess("2020-01-05Z")).stdout)["authorization_changed"] is False
reject(assess("infinity"),"entitlement_assessment_invalid_time")
for role in ["anon","authenticated","service_role"]:
    reject("set role "+role+";"+assess("2020-01-05Z"),"permission denied")
print("PASS: coverage half-open interval boundaries, unfunded gaps, partial and full refunds, concurrent refund assessment and private ACL")

# Service-only ingestion bridge; signature/provider verification tested in JS.
sql((root/"supabase/proposals/commercial-test-dispute-ingestion.sql").read_text())
def ingest(key="a",mode="test",event=None,amount=200):
    digest=key*64
    event=event or "sha256:"+digest
    return f"select public.commercial_test_ingest_verified_dispute('{mode}','{event}','disp_iso910','pay_iso910','order_iso910',1000,{amount},0,'INR','created','open','2020-01-03Z','{digest}');"
reject("set role service_role;"+ingest(),"dispute_ingestion_disabled")
for role in ["anon","authenticated"]:
    reject("set role "+role+";"+ingest(),"permission denied")
reject("set role service_role;"+ingest(mode="live"),"dispute_test_mode_required")
reject("set role service_role;"+ingest(event="evt_forged"),"dispute_signed_digest_required")
sql("update private.commercial_test_dispute_ingestion_release set enabled=true;")
race("set role service_role;"+ingest(),"set role service_role;"+ingest())
assert sql("select count(*) from private.commercial_test_dispute_events where dispute_id='disp_iso910';").stdout.strip()=="1"
reject("set role service_role;"+ingest(amount=201),"dispute_event_conflict")
for role in ["anon","authenticated","service_role"]:
    reject("set role "+role+"; update private.commercial_test_dispute_ingestion_release set enabled=false;","permission denied")
    reject("set role "+role+"; select * from private.commercial_test_dispute_events;","permission denied")
sql("update private.commercial_test_dispute_ingestion_release set enabled=false;")
reject("set role service_role;"+ingest("b"),"dispute_ingestion_disabled")
print("PASS: service-only signed-digest ingestion gate, duplicate delivery race and raw ledger denial")
