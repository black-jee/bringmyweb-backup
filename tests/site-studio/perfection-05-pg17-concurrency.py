"""Disposable CI-only PostgreSQL 17 concurrency rehearsal of phase-two reserve RPC.
The fixture uses synthetic auth/legal helpers; this does not certify hosted authorization.
Never accepts a database URL from the caller.
"""
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
import json
import os
import re
import subprocess

assert os.environ.get("GITHUB_ACTIONS") == "true"
DB = "postgresql://postgres:disposable_fixture_only@127.0.0.1:5432/publishing_fixture"
def sql(s, check=True):
    p = subprocess.run(["psql", DB, "-X", "-qAt", "-v", "ON_ERROR_STOP=1"], input=s, text=True, capture_output=True, timeout=90)
    if check and p.returncode:
        raise RuntimeError(p.stderr)
    return p
def read(p):
    return Path(p).read_text()
def uid(n):
    return f"00000000-0000-4000-8000-{n:012d}"
def scalar(s):
    return sql(s).stdout.strip().splitlines()[-1]
assert 170000 <= int(scalar("show server_version_num;")) < 180000
assert scalar("select current_database();") == "publishing_fixture"
sql(read("tests/site-studio/fixtures/finance-v2-site-scoped-integration-schema.sql"))
sql("insert into private.finance_v2_checkout_release(singleton,enabled,legacy_new_orders_retired) values(true,true,true); insert into private.site_test_payment_lane_settings(singleton,enabled) values(true,true);")
sql(read("supabase/proposals/finance-v2-site-scoped-checkout-phase-one.sql"))
sql("""
alter table private.finance_v2_orders alter column id set default gen_random_uuid(),alter column status set default 'reserved',alter column payment_mode set default 'test',alter column currency set default 'INR',alter column created_at set default now();
create unique index finance_v2_one_open_order on private.finance_v2_orders(account_id) where status='reserved';
create unique index fixture_request_identity on private.finance_v2_orders(account_id,request_id);
create function private.site_preview_publishing_release_ready() returns boolean language sql as $$select true$$;
create function private.site_studio_schema_installation_ready() returns boolean language sql as $$select true$$;
create function private.finance_v2_bind_legacy_order(uuid,uuid) returns void language plpgsql as $$begin return;end$$;
create function private.finance_v2_freeze_affiliate(uuid,uuid) returns void language plpgsql as $$begin return;end$$;
""")
rollback=read("supabase/proposals/finance-v2-site-scoped-checkout-phase-two-rollback.sql")
sql(rollback[rollback.index("CREATE OR REPLACE FUNCTION"):rollback.index("drop function private.finance_v2_other_checkout_blocks")])
forward=read("supabase/proposals/finance-v2-site-scoped-checkout-phase-two.sql")
# Recompute fixture-only baseline hashes, matching the existing PGlite test.
for signature, old in re.findall(r"pg_get_functiondef\('([^']+)'::regprocedure\)\) is distinct from '([a-f0-9]{32})'",forward):
    h=scalar(f"select md5(pg_get_functiondef('{signature}'::regprocedure));")
    forward=forward.replace(old,h)
sql(forward)
for p,d,u in [(11,21,1),(12,22,1),(13,23,2)]:
    sql(f"insert into public.site_projects(id,owner_user_id,status) values('{uid(p)}','{uid(u)}','draft'); insert into public.site_drafts(id,project_id,owner_user_id,revision,package_id,package_version,schema_version) values('{uid(d)}','{uid(p)}','{uid(u)}',1,'tpl_skillbridge_education_v1','1',1);")
sql(f"""insert into public.site_package_releases(package_id,package_version,schema_version,is_active) values('tpl_skillbridge_education_v1','1',1,true);
insert into private.finance_v2_plans(id,package_id) values('{uid(31)}','tpl_skillbridge_education_v1');
insert into private.finance_v2_plan_revisions(plan_id,revision,label,days,amount_minor,first_amount_minor,enabled,affiliate_bps) values('{uid(31)}',1,'Weekly',7,4900,null,true,1500);""")
def reserve(req,draft=21,actor=1,amount=4900):
    return sql(f"select set_config('fixture.actor','{uid(actor)}',false); select public.finance_v2_reserve_order('{uid(draft)}','{uid(31)}',1,{amount},1,'{uid(req)}');",check=False)
def result(p):
    assert p.returncode == 0, p.stderr
    return json.loads(p.stdout.strip().splitlines()[-1])
with ThreadPoolExecutor(max_workers=6) as pool:
    races=list(pool.map(reserve,range(41,47)))
winners=[(n,result(p)) for n,p in zip(range(41,47),races) if p.returncode==0]
assert len(winners)==1, [(p.returncode,p.stderr) for p in races]
assert all("finance_v2_existing_order" in p.stderr for p in races if p.returncode), [p.stderr for p in races]
req,order=winners[0]
with ThreadPoolExecutor(max_workers=6) as pool:
    replays=list(pool.map(reserve,[req]*6))
assert all(result(p)["id"]==order["id"] for p in replays)
assert scalar("select count(*) from private.finance_v2_orders;")=="1"
other=result(reserve(51,draft=22))
assert other["project_id"]==uid(12) and other["id"]!=order["id"]
cross=reserve(52,draft=23)
assert cross.returncode and "draft_not_owned" in cross.stderr
conflict=reserve(req,amount=5000)
assert conflict.returncode and "finance_v2_request_conflict" in conflict.stderr
assert scalar("select count(*) from private.finance_v2_orders;")=="2"
print("PASS: six competing same-site requests, six exact replays, separate website, cross-owner denial, changed request identity. No provider calls.")
