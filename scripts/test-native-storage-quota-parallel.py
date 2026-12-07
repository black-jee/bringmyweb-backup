import os, subprocess, concurrent.futures
url=os.environ["DATABASE_URL"]
def psql(sql):
    return subprocess.run(["psql",url,"-X","-v","ON_ERROR_STOP=1","-Atq","-c",sql],text=True,capture_output=True)
def reserve(i):
    return psql("begin; set local role authenticated; set local request.jwt.claim.sub='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'; set local fixture.active='yes'; select public.reserve_native_site_asset_upload('22222222-2222-4222-8222-222222222222','ast_parallel000"+str(i)+"'); select pg_sleep(0.5); commit;")
with concurrent.futures.ThreadPoolExecutor(max_workers=2) as pool:
    results=list(pool.map(reserve,[1,2]))
assert sum(r.returncode==0 for r in results)==1, "expected exactly one allocation"
assert sum("native_asset_platform_capacity_reached" in r.stderr for r in results)==1, "expected platform capacity rejection"
r=psql("select reserved_count || ':' || (select count(*) from private.native_site_asset_reservations) from private.native_site_asset_quota")
assert r.returncode==0 and r.stdout.strip()=="150:150", "quota drift"
print("PASS parallel last-slot reservation: one succeeds, one denied; 150/150")
