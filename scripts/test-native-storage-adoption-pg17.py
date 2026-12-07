#!/usr/bin/env python3
"""Disposable PG17 adoption acceptance. No hosted connection or Storage API."""
import hashlib, os, subprocess
from pathlib import Path
ROOT=Path(__file__).resolve().parent.parent
URL="postgresql://postgres:disposable_fixture_only@127.0.0.1:5432/native_quota_fixture"
def run(sql,ok=True,expected=None):
    p=subprocess.run(["psql",URL,"-X","-v","ON_ERROR_STOP=1","-Atq"],input=sql,text=True,capture_output=True)
    if ok and p.returncode:raise RuntimeError(p.stderr)
    if not ok and (not p.returncode or expected not in p.stderr):raise AssertionError(p.stderr)
    return p.stdout.strip()
def pin(path,sha):
    data=(ROOT/path).read_bytes()
    if hashlib.sha1(f"blob {len(data)}\0".encode()+data).hexdigest()!=sha:raise ValueError("fixture drift: "+path)
    return data.decode()
if os.environ.get("GITHUB_ACTIONS")!="true" or os.environ.get("DATABASE_URL")!=URL:raise RuntimeError("disposable CI only")
if run("select current_database()||':'||(current_setting('server_version_num')::int/10000)||':'||inet_server_addr()::text;")!="native_quota_fixture:17:172.17.0.2":
    # Service container addresses vary. Reject anything other than the expected database/version and an RFC1918 Docker service address.
    if run("select current_database()='native_quota_fixture' and current_setting('server_version_num')::int/10000=17 and inet_server_addr() << inet '172.16.0.0/12';")!="t":raise RuntimeError("not disposable PG17")
old=pin("tests/site-studio/native-storage-quota.pg17.sql","f906a44a5c8a202b1e59c8bd6ff9e8b84ccf8119")
candidate=pin("supabase/proposals/native-site-asset-upload-quota-adoption.sql","2e32d8c915f74c525bebce2043bc71695cc1845b")
marker=r"\ir ../../supabase/proposals/native-site-asset-upload-quota.sql"
setup,tail=old.split(marker)
run(setup)
run("alter table storage.objects add column metadata jsonb not null default '{\"size\":100,\"mimetype\":\"image/webp\"}'::jsonb;")
a="aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"
b="bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb"
proj="11111111-1111-4111-8111-111111111111"
table="storage.objects"
bucket="site-studio-assets-private"
def seed(name,owner=a,meta=None):
    m=meta or '{"size":42312,"mimetype":"image/webp"}'
    return f"insert into {table}(bucket_id,name,owner_id,metadata) values('{bucket}','{proj}/{name}','{owner}','{m}'::jsonb);"
def snapshot():
    return run("select md5(coalesce(jsonb_agg(to_jsonb(o) order by bucket_id,name)::text,'')) from storage.objects o;")
def absent():
    assert run("select to_regclass('private.native_site_asset_quota') is null and to_regprocedure('public.reserve_native_site_asset_upload(uuid,text)') is null and not exists(select 1 from pg_policies where policyname='site studio native quota upload restriction');")=="t"
run(seed("ast_existing01")+seed("ast_existing02"))
baseline=snapshot()
def rejected(change,restore,expected):
    run(change)
    before=snapshot()
    run(candidate,False,expected)
    absent()
    assert snapshot()==before, "failed installation changed objects"
    run(restore)
    assert snapshot()==baseline, "fixture restore drift"
bad="ast_invalid001"
delete_bad=f"delete from {table} where name='{proj}/{bad}';"
rejected(seed(bad,b),delete_bad,"native_asset_adoption_invalid_existing_object")
rejected(seed(bad,meta='{"size":3145729,"mimetype":"image/webp"}'),delete_bad,"native_asset_adoption_invalid_existing_object")
rejected(seed(bad,meta='{"size":1,"mimetype":"text/plain"}'),delete_bad,"native_asset_adoption_invalid_existing_object")
rejected(seed(bad,meta='{"mimetype":"image/webp"}'),delete_bad,"native_asset_adoption_invalid_existing_object")
rejected(seed("not_an_asset"),f"delete from {table} where name='{proj}/not_an_asset';","native_asset_adoption_invalid_existing_object")
rejected("".join(seed("ast_excess"+str(i).zfill(4)) for i in range(11)),f"delete from {table} where name like '{proj}/ast_excess%';","native_asset_adoption_capacity_exceeded")
# Inject failure before commit to prove both reservation schema and policy roll back.
assert candidate.endswith("commit;\n")
run(candidate.removesuffix("commit;\n")+"select 1/0;\ncommit;",False,"division by zero")
absent()
assert snapshot()==baseline
run(candidate)
assert snapshot()==baseline
assert run("select reserved_count||':'||(select count(*) from private.native_site_asset_reservations) from private.native_site_asset_quota;")=="2:2"
# Existing paths are already charged and idempotent. Exercise actual owner reservation.
prefix=f"set role authenticated; set request.jwt.claim.sub='{a}'; set fixture.active='yes'; "
assert run(prefix+f"select public.reserve_native_site_asset_upload('{proj}','ast_existing01');")==proj+"/ast_existing01"
assert run("select reserved_count from private.native_site_asset_quota;")=="2"
# Reuse the previously validated owner/permission tests. The two adopted paths
# leave 10 slots rather than 12. Explicit INSERT column lists are needed now.
tail=tail.replace("insert into storage.objects values(","insert into storage.objects(bucket_id,name,owner_id) values(")
tail=tail.replace("for i in 2..12 loop","for i in 2..10 loop").replace("ast_image0013","ast_image0011")
assert "for i in 2..10 loop" in tail
run(tail)
assert run("select count(*) from storage.objects where name like '%/ast_existing0%';")=="2"
print("PASS adoption: existing objects unchanged, two slots counted, six invalid baselines rejected, late-failure rollback, 12-slot owner quota and ACL")
