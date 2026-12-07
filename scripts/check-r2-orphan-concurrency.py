#!/usr/bin/env python3
"""Disposable PG17 only: prove both document-save/orphan-claim interleavings."""
import os
import subprocess
import time

BASE=["psql","-X","-qAt","-v","ON_ERROR_STOP=1","-h","localhost","-U","postgres","-d","fixture"]
P="a5555555-5555-4555-8555-555555555555"
U="a6666666-6666-4666-8666-666666666666"
D="a7777777-7777-4777-8777-777777777777"
KEEP="ast_r2_race_keep01"
DROP="ast_r2_race_drop01"
def run(sql):
    p=subprocess.run(BASE+["-c",sql],text=True,capture_output=True,timeout=20,check=True)
    return p.stdout.strip()
def spawn(name,sql):
    return subprocess.Popen(BASE+["-c",sql],env={**os.environ,"PGAPPNAME":name},text=True,stdout=subprocess.PIPE,stderr=subprocess.PIPE)
def await_state(name,where,seconds=5):
    end=time.monotonic()+seconds
    while time.monotonic()<end:
        if run("select exists(select 1 from pg_stat_activity where application_name='"+name+"' and "+where+")")=="t":
            return
        time.sleep(.08)
    raise AssertionError("expected database wait not observed: "+name)
def collect(p,success=True):
    out,err=p.communicate(timeout=20)
    if success and p.returncode!=0: raise AssertionError(err)
    if not success and p.returncode==0: raise AssertionError("unexpected successful conflicting write")
    return out.strip(),err

run(f"""begin;
insert into auth.users(id,banned_until,raw_app_meta_data) values ('{U}',null,'{{}}');
insert into public.site_projects(id,owner_user_id) values ('{P}','{U}');
set local role service_role;
do $$begin
 if not public.reserve_site_r2_upload('{U}','{P}','{KEEP}',100) or not public.reserve_site_r2_upload('{U}','{P}','{DROP}',100) then raise exception 'reserve failed'; end if;
 if public.record_site_r2_put_receipt('{P}','{KEEP}') is distinct from 'stored' or public.record_site_r2_put_receipt('{P}','{DROP}') is distinct from 'stored' then raise exception 'receipt failed'; end if;
end$$;
reset role;
update private.site_r2_asset_reservations set stored_at=statement_timestamp()-interval '8 days' where project_id='{P}';
insert into public.site_drafts values ('{D}','{P}','{U}','{{}}');
set local role service_role;
do $$begin if (select count(*) from public.list_site_r2_stored_orphans() where project_id='{P}')<>2 then raise exception 'race selection failed'; end if; end$$;
commit;""")
procs=[]
try:
    writer=spawn("r2-race-writer-first",f"begin; update public.site_drafts set document=jsonb_build_object('assetId','{KEEP}') where id='{D}'; select pg_sleep(6); commit;")
    procs.append(writer)
    await_state("r2-race-writer-first","wait_event='PgSleep'")
    claimant=spawn("r2-race-claim-second",f"set statement_timeout='15s'; set role service_role; select coalesce(public.claim_site_r2_stored_orphan('{P}','{KEEP}')::text,'denied');")
    procs.append(claimant)
    await_state("r2-race-claim-second","wait_event_type='Lock'")
    collect(writer)
    out,_=collect(claimant)
    assert out=="denied",out
    assert run(f"select state from private.site_r2_asset_reservations where project_id='{P}' and asset_id='{KEEP}'")=="stored"
    print("PASS: save commits first; orphan claim waits and rejects referenced image")
    claimant=spawn("r2-race-claim-first",f"begin; set local role service_role; select public.claim_site_r2_stored_orphan('{P}','{DROP}'); select pg_sleep(6); commit;")
    procs.append(claimant)
    await_state("r2-race-claim-first","wait_event='PgSleep'")
    writer=spawn("r2-race-writer-second",f"set statement_timeout='15s'; update public.site_drafts set document=jsonb_build_object('assetId','{DROP}') where id='{D}';")
    procs.append(writer)
    await_state("r2-race-writer-second","wait_event_type='Lock'")
    out,_=collect(claimant)
    assert out and len(out.splitlines()[0])==36,out
    _,err=collect(writer,False)
    assert "site_r2_reference_unavailable" in err,err
    assert run(f"select document->>'assetId' from public.site_drafts where id='{D}'")==KEEP
    assert run(f"select state from private.site_r2_asset_reservations where project_id='{P}' and asset_id='{DROP}'")=="quarantined"
    print("PASS: quarantine commits first; later save waits and rejects stale image reference")
finally:
    for p in procs:
        if p.poll() is None: p.kill();p.communicate()
