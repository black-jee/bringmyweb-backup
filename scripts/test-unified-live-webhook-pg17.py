#!/usr/bin/env python3
"""Run a new isolated PG17 container. No remote database connection is accepted."""
import hashlib, os, subprocess, time, uuid, runpy
from pathlib import Path
ROOT=Path(__file__).resolve().parent.parent
PINS="""scripts/production-baseline-postgres17-bootstrap.sql f7604257feb26154e5297acda266e9cdedac5710
supabase/production-baseline/001_identity.sql 920d1d24ff9d1b50fde618dc99b0b7db6d617211
supabase/production-baseline/002_account_state.sql 2e864c93fb0b7507826e3bddc7fbff55a225328b
supabase/production-baseline/003_site_studio_core.sql bb8f20fc8b4c5e51bb8cc7beddf792a6296eae97
supabase/production-baseline/004_active_package_releases.sql 01a143572de44cc1c33a64bf76093b0d5e2fc7c5
supabase/production-baseline/005_owner_access_and_publication_rpcs.sql 2a99f5bbce9b0c06b689d0a8dccf3e0abae2eb2b
supabase/production-baseline/006_immutable_versions_and_unpublish.sql 2c9f27485ae227d32c157215cdb444d4a3abf993
supabase/production-baseline/007_private_site_asset_storage.sql b3b3cad40fdde4cf1f65a2fe8dea31facb21509d
supabase/production-baseline/008_public_asset_proxy_budgets.sql 3b3fc60476a262cb9aa77f70a0595dadfd389edc
supabase/production-baseline/009_billing_entitlement_records.sql 27f550c9f36ff01b595cbab66bf957b33b044c0d
supabase/production-baseline/010_private_asset_release_settings.sql 60772e174aeb2fae53b10e131292d8fa9af75b73
supabase/production-baseline/011_public_site_asset_entitlement.sql 655761d720cb9fe55a4e80f29faa0a75988de6e6
supabase/production-baseline/012_public_site_read_entitlement.sql 1ea11d82219559dcdbfa82a2f4a4b39b11590a3b
supabase/production-baseline/013_unified_forms_privacy.sql 93998f58dbe0b2351cc42b642f47e7581b1d96f0
supabase/production-baseline/014_public_customer_reviews.sql 9c457d74619d2c547e18938e7f61afc3cfce39f6
supabase/production-baseline/015_customer_support.sql 0991c0796817384ce1454c7fa00fb65129514780
supabase/production-baseline/016_owner_billing_notification_reads.sql 91e86381a982a18f3026a0c0a7b4b65e654fc950
supabase/production-baseline/017_platform_owner_aal2_operations.sql cc4c2eddc0f1ac8fb3a3ece2f0c78eda57c2d69b
supabase/production-baseline/018_entitlement_lifecycle_operations.sql 82fa28c98ee35da70ee6fd81dcbbd4a1f8c239df
supabase/production-baseline/019_account_deletion_operations.sql 45f03e406e7e01970c085c39d2806f1683b309ed
supabase/production-baseline/020_public_submission_privacy_release.sql fb42834cd9b6a64ca2890256b05747e982b8c3c0
supabase/migrations/20261203120000_production_owner_bootstrap_aal2.sql 44f5ab515454a365810aa9b43c2527b64da7d9ba
supabase/migrations/20261204094238_site_studio_one_time_publishing_orders.sql cd346bd02c1ff313688c1cc207e0d009c2a69938
supabase/migrations/20261204094255_split_site_publishing_payment_evidence_and_fulfillment.sql d14467f90fdb2d729685cc5f8516ba49446d60ac
supabase/migrations/20261204094303_site_publishing_order_checkout_contract.sql 6c2821ad6326909ed544fafec58a06a8e0a57279
supabase/migrations/20261204094311_site_publishing_customer_order_recovery.sql 1bcab32f62383081d80506df33f2143b62a72abb
supabase/migrations/20261204094318_block_account_deletion_with_open_site_orders.sql be53a8f9c83be407400ca1f25f4d71add4ac32aa
supabase/migrations/20261204094325_strict_paid_site_publication_gate.sql cc8b1589cf2b66e8bf84e0df4a1b85d824201f95
supabase/migrations/20261204094333_serialized_public_submission_entitlement.sql ef69aef6d9ad1755c690a7068e29e15558dc1ec8
supabase/migrations/20261204094341_serialized_expiry_and_unpublish_writer_protocol.sql 29f2aef027bd83d41cafe662eb2513d42db81d31
supabase/migrations/20261204094348_anonymize_site_publishing_orders_on_account_deletion.sql 45d5aa1baaa28c7e8ba1fc461c6e96ee0cb230ae"""
MODULES=['production-payment-mode-boundary.sql','production-payment-legacy-mode-guards.sql','production-payment-live-rpcs.sql','production-payment-live-upgrades.sql','production-payment-live-history-refund-review.sql','production-payment-live-upgrade-claim.sql','production-payment-trial-entitlement.sql','production-payment-live-retention.sql','production-payment-live-refund-operator.sql','production-payment-legacy-closure.sql','production-payment-live-upgrade-integrity.sql']
def run():
 if os.environ.get('GITHUB_ACTIONS')!='true':raise RuntimeError('Only disposable CI execution is supported')
 original=[]
 for line in PINS.splitlines():
  path,pin=line.split(); data=(ROOT/path).read_bytes()
  if hashlib.sha1(f'blob {len(data)}\0'.encode()+data).hexdigest()!=pin:raise ValueError('Baseline drift: '+path)
  original.append((path,data))
 name='bmw-trial-'+uuid.uuid4().hex
 db='bringmyweb_trial_fixture'
 env={k:v for k,v in os.environ.items() if not k.startswith(('PG','DOCKER','SUPABASE','RAZORPAY'))}
 def docker(*args,**kwargs):return subprocess.run(['docker','--host','unix:///var/run/docker.sock',*args],check=True,env=env,**kwargs)
 def psql(data,*args,capture=False):return docker('exec','-i',name,'psql','-X','-w','-v','ON_ERROR_STOP=1','-U','postgres','-d',db,*args,input=data,capture_output=capture).stdout
 docker('run','-d','--rm','--network','none','--name',name,'-e','POSTGRES_HOST_AUTH_METHOD=trust','-e','POSTGRES_DB='+db,'postgres:17')
 try:
  for i in range(90):
   if subprocess.run(['docker','--host','unix:///var/run/docker.sock','exec',name,'pg_isready','-U','postgres','-d',db],env=env,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL).returncode==0:break
   time.sleep(1)
  else:raise RuntimeError('Disposable PostgreSQL not ready')
  result=psql(b"select current_database()||':'||(current_setting('server_version_num')::int/10000)||':'||(inet_server_addr() is null)::text;",'-Atq',capture=True).decode().strip()
  if result!=db+':17:true':raise RuntimeError('Fixture guard failed')
  psql(original[0][1])
  psql(b"alter table auth.users add column email_confirmed_at timestamptz, add column is_sso_user boolean default false; create function auth.role() returns text language sql stable as $$ select auth.jwt()->>'role' $$;")
  for path,body in original[1:]:
   print('REPLAY '+path,flush=True);psql(body)
  # Validate the actual all-or-nothing installation, not merely individual commits.
  assembly=runpy.run_path(str(ROOT/'scripts/assemble-launch-payment-candidate.py'))['assemble']
  print('REPLAY atomic eleven-module Production candidate',flush=True)
  psql(assembly('production').encode())
  psql((ROOT/'tests/site-studio/production-hosted-live-fingerprint.pg17.sql').read_bytes())
  psql((ROOT/'tests/site-studio/production-trial-lifecycle.pg17.sql').read_bytes())
  psql((ROOT/'tests/site-studio/production-payment-api-roles.pg17.sql').read_bytes())
  psql((ROOT/'tests/site-studio/production-live-upgrade-integrity.pg17.sql').read_bytes())
  psql((ROOT/'supabase/proposals/live-webhook-routing/classifier.sql').read_bytes())
  psql((ROOT/'tests/site-studio/unified-live-webhook-lifecycle.pg17.sql').read_bytes())
  # Execute the exact review-only grant package, not a hand-written approximation.
  grant=runpy.run_path(str(ROOT/'scripts/assemble-unified-live-grants.py'))['assemble']().encode()
  preflight=(ROOT/'supabase/proposals/live-webhook-routing/closed-after-classifier.sql').read_text().strip().removesuffix(';')
  # Bare PostgreSQL lacks Supabase's managed extensions schema. Recreate
  # only the exact missing fixture boundary; never bypass any preflight row.
  failures=psql(('select check_name from ('+preflight+') t where passed is distinct from true order by check_name;').encode(),'-Atq',capture=True).decode().splitlines()
  if failures==['schema:extensions']:
   if psql(b"select to_regnamespace('extensions') is null;",'-Atq',capture=True).strip()!=b't':raise RuntimeError('unsafe extensions schema already exists')
   psql(b'create schema extensions; revoke create on schema extensions from public,anon,authenticated,service_role;')
   print('Fixture-only: supplied absent managed extensions schema, no API CREATE privilege',flush=True)
  elif failures:raise RuntimeError('closed preflight failed: '+repr(failures))
  def closed():
   result=psql(('select count(*)::text||\':\'||count(*) filter(where passed)::text from ('+preflight+') t;').encode(),'-Atq',capture=True).strip()
   if result!=b'61:61':raise RuntimeError('closed grant preflight mismatch '+repr(result))
  closed()
  # Reject any unsafe release flag; restore only the disposable fixture.
  psql(b"update private.site_live_checkout_release_settings set enabled=true where singleton;")
  try:psql(grant,capture=True)
  except subprocess.CalledProcessError as err:
   if b'unified_live_grants_closed_preflight_failed' not in err.stderr:raise
  else:raise RuntimeError('enabled gate accepted')
  psql(b"update private.site_live_checkout_release_settings set enabled=false where singleton;")
  closed()
  try:psql(grant.removesuffix(b'commit;\n')+b"select 1/0;\ncommit;\n",capture=True)
  except subprocess.CalledProcessError as err:
   if b'division by zero' not in err.stderr:raise
  else:raise RuntimeError('late failure accepted')
  closed()
  psql(grant)
  psql(b"""set role service_role;
do $rolecheck$ begin
 if exists(select 1 from public.classify_site_live_paid_order('order_unattached_fixture')) then raise exception 'unknown order resolved';end if;
 begin perform public.get_site_live_payment_upgrade_webhook_context('order_unattached_fixture');raise exception 'retired webhook lookup granted';exception when insufficient_privilege then null;end;
end $rolecheck$;
reset role;
set role authenticated;
do $rolecheck$ begin
 begin perform public.classify_site_live_paid_order('order_unattached_fixture');raise exception 'customer classifier access';exception when insufficient_privilege then null;end;
end $rolecheck$;
reset role;""")
  psql((ROOT/'tests/site-studio/production-live-customer-grants.pg17.sql').read_bytes())
  try:psql(grant,capture=True)
  except subprocess.CalledProcessError as err:
   if b'unified_live_grants_closed_preflight_failed' not in err.stderr:raise
  else:raise RuntimeError('repeat grant release accepted')
  print('PASS: exact 24 customer/Edge RPC grants, seven excluded; open flag and repeat release rejected; late failure atomic rollback',flush=True)
  runpy.run_path(str(ROOT/'scripts/test-unified-live-webhook-concurrency.py'))['run'](psql)
 finally:docker('rm','-f',name,stdout=subprocess.DEVNULL)
if __name__=='__main__':run()
