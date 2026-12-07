#!/usr/bin/env python3
"""Replay pinned Production payment and R2 candidates in an isolated PG17 container. Never accepts a hosted database connection."""
import hashlib, os, subprocess, time, uuid, runpy, sys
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
R2_PINS=[["supabase/proposals/production-r2/01-quota-foundation.sql","09cd5f8a9b1717849d27c7be71c899d0b2862d64"],["supabase/proposals/production-r2/02-read-authorization.sql","685da4e1fc2f79d152a382548eff4342f9ca3c48"],["supabase/proposals/r2-account-cleanup.sql","be2562503a688b2b1b4e81285c0296f55a6b4b90"],["supabase/proposals/r2-upload-session-authorization.sql","8174fd6fc58da1a3e5605c32954408e2b1264cbc"],["supabase/proposals/production-r2/05-put-receipt.sql","26ab2275950b26a930b9ab762984f9c89c52786e"],["supabase/proposals/r2-uncertain-put-fence.sql","d90aad5438f86bd272cb9bf3e08b3d414f5f296c"],["supabase/proposals/r2-active-account-recovery-discovery.sql","48e9c955e5bb72671a304d690657beeb64ff051a"],["supabase/proposals/r2-active-account-recovery-claim.sql","800dd5f7a49288768fd1887d9bf1b459bccafcab"],["supabase/proposals/r2-active-account-recovery-finalizer.sql","a6f7af4a5bba9b87158dc36df3669be0599e3f88"],["supabase/proposals/r2-active-account-recovery-retry.sql","99209be3fbf631951fe300f5237c326e412c426c"],["supabase/proposals/r2-stored-orphan-protection.sql","f1830e883102e270068c9e88cce71ee36bd45e9a"]]
MODULES=['production-payment-mode-boundary.sql','production-payment-legacy-mode-guards.sql','production-payment-live-rpcs.sql','production-payment-live-upgrades.sql','production-payment-live-history-refund-review.sql','production-payment-live-upgrade-claim.sql','production-payment-trial-entitlement.sql','production-payment-live-retention.sql','production-payment-live-refund-operator.sql','production-payment-legacy-closure.sql','production-payment-live-upgrade-integrity.sql']
def run():
 if os.environ.get('GITHUB_ACTIONS')!='true':raise RuntimeError('Only disposable CI execution is supported')
 original=[]
 for line in PINS.splitlines():
  path,pin=line.split(); data=(ROOT/path).read_bytes()
  if hashlib.sha1(f'blob {len(data)}\0'.encode()+data).hexdigest()!=pin:raise ValueError('Baseline drift: '+path)
  original.append((path,data))
 name='bmw-production-r2-'+uuid.uuid4().hex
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
  psql((ROOT/'tests/site-studio/production-trial-lifecycle.pg17.sql').read_bytes())
  psql((ROOT/'tests/site-studio/production-payment-api-roles.pg17.sql').read_bytes())
  psql((ROOT/'tests/site-studio/production-live-upgrade-integrity.pg17.sql').read_bytes())
  # Only this disposable Auth stub is extended; no hosted auth/session write.
  psql(b'create table auth.sessions(id uuid primary key, user_id uuid not null references auth.users(id) on delete cascade, not_after timestamptz);')
  if '--closed' in sys.argv:
   assemble=runpy.run_path(str(ROOT/'scripts/assemble-production-r2-closed.py'))['assemble']
   package=assemble()
   # Deliberate final statement failure: all objects must roll back.
   if not package.endswith('commit;\n'):raise RuntimeError('atomic wrapper missing')
   # Existing document reconciliation must also roll back every new object.
   psql(b"insert into auth.users(id,email) values ('77777777-7777-4777-8777-777777777777','rollback@example.invalid'); insert into public.site_projects(id,owner_user_id,name,slug) values ('eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee','77777777-7777-4777-8777-777777777777','Rollback fixture','rollback-1234abcd'); insert into public.site_drafts(id,project_id,owner_user_id,package_id,package_version,schema_version,document) values ('dddddddd-dddd-4ddd-8ddd-dddddddddddd','eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee','77777777-7777-4777-8777-777777777777','tpl_dimw_universal_business_v1','1.0.0',1,'{\"treeJson\":\"invalid\"}');")
   try:psql(package.encode(),capture=True)
   except subprocess.CalledProcessError as err:
    if b'production_r2_existing_document_reconciliation_required' not in err.stderr:raise
   else:raise RuntimeError('malformed document accepted')
   if psql(b"select count(*) from pg_tables where schemaname='private' and tablename like 'site_r2_%';",'-Atq',capture=True).strip()!=b'0':raise RuntimeError('partial installation persisted')
   psql(b"update public.site_drafts set document='{}' where id='dddddddd-dddd-4ddd-8ddd-dddddddddddd';")
   psql(package.encode())
   psql((ROOT/'tests/site-studio/production-r2-closed.pg17.sql').read_bytes())
   psql((ROOT/'tests/site-studio/production-r2-auth-deletion.pg17.sql').read_bytes())
   print('PASS: malformed document rejects entire atomic installation; clean retry succeeds',flush=True)
   release=runpy.run_path(str(ROOT/'scripts/assemble-production-r2-closed.py'))['assemble_service_release']().encode()
   psql(release)
   psql((ROOT/'tests/site-studio/production-r2-service-release.pg17.sql').read_bytes())
   try:psql(release,capture=True)
   except subprocess.CalledProcessError as err:
    if b'production_r2_grant_not_closed' not in err.stderr:raise
   else:raise RuntimeError('second release accepted')
   print('PASS: repeat grant release fails closed',flush=True)
   return
  for path,pin in R2_PINS:
   data=(ROOT/path).read_bytes()
   if hashlib.sha1(f'blob {len(data)}\0'.encode()+data).hexdigest()!=pin:raise ValueError('R2 candidate drift: '+path)
   print('REPLAY '+path,flush=True);psql(data)
  psql((ROOT/'tests/site-studio/production-r2-compatibility.pg17.sql').read_bytes())
  psql((ROOT/'supabase/proposals/production-r2/11b-shared-budget.sql').read_bytes())
  budget=(ROOT/'tests/site-studio/r2-shared-budget.pg17.sql').read_bytes()
  psql(b"set bmw.r2_budget_lane='production';\n"+budget)
  # A synthetic Preview-shaped fixture uses the exact previously observed hosted function bodies and ACLs.
  psql(b"drop function private.site_project_has_public_entitlement_at(uuid,timestamptz) cascade; create function public.is_account_active_for_user(uuid) returns boolean language sql as 'select true'; create function private.site_project_has_preview_entitlement(uuid) returns boolean language sql as 'select false'; grant select on public.site_projects to service_role;")
  psql((ROOT/'tests/site-studio/r2-preview-budget-source.pg17.sql').read_bytes())
  psql((ROOT/'supabase/proposals/r2-preview-shared-budget.sql').read_bytes())
  psql(b"set bmw.r2_budget_lane='preview';\n"+budget)
 finally:docker('rm','-f',name,stdout=subprocess.DEVNULL)
if __name__=='__main__':run()
