#!/usr/bin/env python3
"""Offline candidate builder; no database or network operations."""
import hashlib,json,re,sys
from pathlib import Path
ROOT=Path(__file__).resolve().parent.parent
FOLDER='supabase/proposals/live-webhook-routing/'
PINS={
  "supabase/proposals/live-webhook-routing/RELEASE-PLAN.json": "a4ca644218b474a2104392c2560e029767785a61",
  "supabase/proposals/live-webhook-routing/closed-after-classifier.sql": "6e657e607abd86759eff34b171828e93f1133e64",
  "supabase/proposals/live-webhook-routing/classifier.sql": "c09c505f1a17b0355637e2d15a68aa7ef5e2da33",
  "supabase/proposals/live-webhook-routing/index.ts": "f06baf3697e14befa23b41416baa9ea1a6800333",
  "supabase/proposals/live-webhook-routing/handler.ts": "e48c6d556c15e0b19ddd065f4286d3b1d67fe75a",
  "supabase/proposals/live-webhook-routing/routing.mjs": "53de69f5c383f97a312860366717b01a01d853b7",
  "supabase/functions/_shared/request-body.ts": "4862b00c0026e4031589e7eef62107e2305bb718",
  "supabase/functions/_shared/razorpay-webhook-core.js": "efa1736ea326a36a0a950ebcbbe30fbbc254d468",
  "supabase/verification/production-live-closed-preflight.sql": "db72c3b779a3199b61ed7205ae30194fc541a04c",
  "supabase/production-packages/live-payment-v1/API-ROLE-REVIEW.json": "6a6bed04e30b637b242b96fd7f80bf764821c566",
  "scripts/assemble-live-customer-grants.py": "339e1e9cbda323fc1e4863da8a2d4dab68b2f512"
}
def pinned(path):
 data=(ROOT/path).read_bytes()
 if hashlib.sha1(f'blob {len(data)}\0'.encode()+data).hexdigest()!=PINS[path]:raise ValueError('Unified webhook input drift: '+path)
 return data.decode()
def assemble():
 for path in PINS:pinned(path)
 plan=json.loads(pinned(FOLDER+'RELEASE-PLAN.json'))
 review=plan['entries']
 preflight=pinned(FOLDER+'closed-after-classifier.sql').strip().removesuffix(';')
 if plan['target_project']!='gttcbcmwibafbvkebhhh' or plan['status']!='review_only_no_grants_no_activation' or len(review)!=31 or len({e['sig'] for e in review})!=31:raise ValueError('wrong reviewed plan')
 allowed={'customer':'authenticated','edge_only':'service_role'}
 for e in review:
  if not re.fullmatch(r'[a-z_]+\([a-z0-9_,\[\]]+\)',e['sig']) or e['planned_grant']!=allowed.get(e['scope']):raise ValueError('unsafe signature or role')
 if any(sum(e['scope']==scope for e in review)!=12 for scope in allowed):raise ValueError('role count')
 roles={e['sig']:e['planned_grant'] for e in review}
 if roles.get('classify_site_live_paid_order(text)')!='service_role' or 'get_site_live_payment_upgrade_webhook_context(text)' not in roles or roles['get_site_live_payment_upgrade_webhook_context(text)'] is not None:raise ValueError('routing role mismatch')
 selected=[e for e in review if e['planned_grant']]
 grant_sql='\n'.join('grant execute on function public.'+e['sig']+' to '+e['planned_grant']+';' for e in selected)
 expected=',\n'.join("('public."+e['sig']+"',"+("'"+e['planned_grant']+"'" if e['planned_grant'] else "null::text")+")" for e in review)
 return """-- REVIEW ONLY. No hosted grant or gate activation authorized.
-- Verify exact Production project, deployed handler and function-body parity separately.
begin;
set local lock_timeout='5s';
lock table private.site_live_checkout_release_settings,private.site_live_upgrade_release_settings,
 private.site_production_trial_release_settings,private.site_live_refund_operator_settings,
 private.site_asset_release_settings,private.site_public_submission_release_settings,
 private.site_publishing_orders,private.site_publishing_payment_evidence,\n private.site_live_payment_upgrade_orders,private.site_live_payment_upgrade_webhook_events in share row exclusive mode;
do $preflight$
declare n integer; failures integer;
begin
 select count(*),count(*) filter(where passed is distinct from true) into n,failures from (
"""+preflight+"""
 ) checks;
 if n<>61 or failures<>0 then raise exception 'unified_live_grants_closed_preflight_failed';end if;
end $preflight$;
"""+grant_sql+"""
do $verify$
declare r record; actor text;
begin
 for r in select * from (values
"""+expected+"""
 ) v(sig,expected_role) loop
  foreach actor in array array['anon','authenticated','service_role'] loop
   if has_function_privilege(actor,r.sig,'EXECUTE') is distinct from coalesce(actor=r.expected_role,false) then raise exception 'unified_live_grants_role_mismatch';end if;
  end loop;
 end loop;
end $verify$;
commit;
"""
if __name__=='__main__':
 if len(sys.argv)!=1:raise SystemExit('usage: assemble-unified-live-grants.py')
 sys.stdout.write(assemble())
