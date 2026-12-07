#!/usr/bin/env python3
"""Build review-only Live customer RPC grants; no network or database connection."""
import hashlib,json,re,sys
from pathlib import Path
ROOT=Path(__file__).resolve().parent.parent
FOLDER='supabase/production-packages/live-payment-v1/'
PINS={
 FOLDER+'API-ROLE-REVIEW.json':'6a6bed04e30b637b242b96fd7f80bf764821c566',
 FOLDER+'CUSTOMER-LAUNCH-ROLE-PLAN.json':'924cc13f2e67f0795547864b17492b3c821e5413',
 'supabase/verification/production-live-closed-preflight.sql':'db72c3b779a3199b61ed7205ae30194fc541a04c'
}
def pinned(path):
 data=(ROOT/path).read_bytes()
 if hashlib.sha1(f'blob {len(data)}\0'.encode()+data).hexdigest()!=PINS[path]:raise ValueError('Live grant input drift: '+path)
 return data.decode()
def assemble():
 review=json.loads(pinned(FOLDER+'API-ROLE-REVIEW.json'))['entries']
 plan=json.loads(pinned(FOLDER+'CUSTOMER-LAUNCH-ROLE-PLAN.json'))
 preflight=pinned('supabase/verification/production-live-closed-preflight.sql').strip().removesuffix(';')
 if plan['target_project']!='gttcbcmwibafbvkebhhh' or plan['status']!='review_only_no_grants_no_activation' or len(review)!=30 or len({e['sig'] for e in review})!=30:raise ValueError('wrong reviewed plan')
 allowed={'customer':'authenticated','edge_only':'service_role'}
 selected=[e for e in review if e['scope'] in allowed]
 excluded=[e['sig'] for e in review if e['scope'] not in allowed]
 if excluded!=plan['excluded_operator_and_retired'] or len(excluded)!=6 or any(e['role']!=allowed[e['scope']] for e in selected):raise ValueError('role plan mismatch')
 for scope in allowed:
  if sum(e['scope']==scope for e in selected)!=12:raise ValueError('role inventory mismatch')
 for e in review:
  if not re.fullmatch(r'[a-z_]+\([a-z0-9_,\[\]]+\)',e['sig']):raise ValueError('unsafe function signature')
 grant_sql='\n'.join('grant execute on function public.'+e['sig']+' to '+e['role']+';' for e in selected)
 expected=',\n'.join("('public."+e['sig']+"',"+("'"+e['role']+"'" if e in selected else "null::text")+")" for e in review)
 return """-- REVIEW ONLY. No hosted grant or gate activation authorized.
-- Verify exact Production project, deployed handler and function-body parity separately.
begin;
set local lock_timeout='5s';
lock table private.site_live_checkout_release_settings,private.site_live_upgrade_release_settings,
 private.site_production_trial_release_settings,private.site_live_refund_operator_settings,
 private.site_asset_release_settings,private.site_public_submission_release_settings,
 private.site_publishing_orders,private.site_publishing_payment_evidence in share row exclusive mode;
do $preflight$
declare n integer; failures integer;
begin
 select count(*),count(*) filter(where passed is distinct from true) into n,failures from (
"""+preflight+"""
 ) checks;
 if n<>60 or failures<>0 then raise exception 'live_customer_grants_closed_preflight_failed';end if;
end $preflight$;
"""+grant_sql+"""
do $verify$
declare r record; actor text;
begin
 for r in select * from (values
"""+expected+"""
 ) v(sig,expected_role) loop
  foreach actor in array array['anon','authenticated','service_role'] loop
   if has_function_privilege(actor,r.sig,'EXECUTE') is distinct from coalesce(actor=r.expected_role,false) then raise exception 'live_customer_grants_role_mismatch';end if;
  end loop;
 end loop;
end $verify$;
commit;
"""
if __name__=='__main__':
 if len(sys.argv)!=1:raise SystemExit('usage: assemble-live-customer-grants.py')
 sys.stdout.write(assemble())
