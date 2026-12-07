# Disposable database only. Every psql invocation uses a separate local container session.
from concurrent.futures import ThreadPoolExecutor
from threading import Barrier
from datetime import datetime,timezone
import re

def run(psql):
 def query(sql):
  return psql(sql.encode(),'-Atq',capture=True).decode().strip().splitlines()
 def service(sql):
  return query("set statement_timeout='15s'; set role service_role; "+sql)
 def expect(actual,expected):
  if actual!=expected:raise AssertionError(f'{actual!r} != {expected!r}')
 expect(query("select current_database()||':'||(current_setting('server_version_num')::int/10000)||':'||(inet_server_addr() is null)::text;"),['bringmyweb_trial_fixture:17:true'])
 u='11111111-1111-4111-8111-111111111111'
 p='22222222-2222-4222-8222-222222222222'
 d='33333333-3333-4333-8333-333333333333'
 owner=f"select set_config('request.jwt.claim.sub','{u}',false); select set_config('request.jwt.claims','{{\"role\":\"authenticated\"}}',false);"
 query(f"""insert into auth.users(id,email,raw_user_meta_data) values('{u}','race-fixture@example.invalid','{{}}');
 insert into public.site_projects(id,owner_user_id,name,slug) values('{p}','{u}','Race fixture','race-fixture-1234abcd');
 insert into public.site_drafts(id,project_id,owner_user_id,package_id,package_version,schema_version,document) values('{d}','{p}','{u}','tpl_dimw_universal_business_v1','1.0.0',1,'{{}}');
 update private.site_asset_release_settings set public_enforcement_enabled=true,private_asset_delivery_enabled=true where singleton;
 update private.site_live_checkout_release_settings set enabled=true where singleton;
 update private.site_live_upgrade_release_settings set enabled=true where singleton;""")
 base=query(owner+f"select order_id from public.create_site_live_publishing_order('{p}','publish_1_month','44444444-4444-4444-8444-444444444444');")[-1]
 if not re.fullmatch(r'[0-9a-f-]{36}',base):raise AssertionError('invalid base fixture id')
 expect(service(f"select public.claim_site_live_publishing_provider_request('{base}');"),['t'])
 expect(service("select count(*) from public.classify_site_live_paid_order('order_race_base');"),['0'])
 expect(service(f"select public.attach_site_live_publishing_provider_order('{base}','order_race_base');"),['t'])
 expect(service("select lane from public.classify_site_live_paid_order('order_race_base');"),['base'])
 def race(lane,order_id,amount):
  stamp=datetime.now(timezone.utc).isoformat()
  args=f"'evt_race_{lane}','order_race_{lane}','pay_race_{lane}',{amount},'INR','{stamp}',repeat('a',64),'webhook'"
  prefix='site_live_publishing_payment' if lane=='base' else 'site_live_payment_upgrade'
  if lane=='upgrade':args=f"'{order_id}',"+args
  barrier=Barrier(6)
  def deliver(i):
   barrier.wait(timeout=10)
   route=service(f"select lane||':'||internal_order_id from public.classify_site_live_paid_order('order_race_{lane}');")
   expect(route,[lane+':'+order_id])
   ev=service(f"select duplicate_event from public.record_{prefix}_evidence({args});")
   applied=service(f"select applied from public.fulfill_{prefix}_evidence('evt_race_{lane}');")
   return ev,applied
  with ThreadPoolExecutor(max_workers=6) as pool:results=list(pool.map(deliver,range(6)))
  expect(sorted(x[0][0] for x in results),['f','t','t','t','t','t'])
  expect(sorted(x[1][0] for x in results),['f','f','f','f','f','t'])
  table='site_publishing_payment_evidence' if lane=='base' else 'site_live_payment_upgrade_webhook_events'
  expect(query(f"select count(*)||':'||max(delivery_count) from private.{table} where provider_event_id='evt_race_{lane}';"),['1:6'])
  print('PASS: '+lane+' six concurrent independent deliveries, exactly one evidence insertion and one fulfillment',flush=True)
 race('base',base,30000)
 query(owner+f"select public.publish_site_version('{d}',1);")
 values=query(owner+f"select upgrade_order_id||':'||amount_minor from public.reserve_site_live_payment_upgrade_order('{p}','publish_3_months','55555555-5555-4555-8555-555555555555');")[-1]
 up,amount=values.split(':')
 if not re.fullmatch(r'[0-9a-f-]{36}',up) or not amount.isdigit() or int(amount)<=0:raise AssertionError('invalid upgrade fixture')
 expect(service(f"select public.claim_site_live_payment_upgrade_provider_request('{up}');"),['t'])
 expect(service("select count(*) from public.classify_site_live_paid_order('order_race_upgrade');"),['0'])
 query(f"select public.record_site_live_payment_upgrade_provider_order('{up}','order_race_upgrade',{amount},'INR');")
 query("update private.site_live_checkout_release_settings set enabled=false where singleton;")
 race('upgrade',up,int(amount))
 expect(query(f"select billing_plan_id||':'||(billing_period_end-billing_period_start)::text from public.site_billing_accounts where project_id='{p}';"),['publish_3_months:90 days'])
 expect(query("select enabled from private.site_live_checkout_release_settings where singleton;"),['f'])
 print('PASS: captured upgrade recovery with checkout closed, exactly one 90-day entitlement',flush=True)
