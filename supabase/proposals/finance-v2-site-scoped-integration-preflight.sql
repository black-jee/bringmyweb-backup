-- Read-only Testing001 preflight for forward bundle bdf29900f7d5cd55b456cc205eda583ab77b0232.
-- Passing preflight does not replace disposable full integration and owner approval.
with baseline(signature,expected) as (values
 ('public.finance_v2_publish_state(uuid)','eedd5ef2eed0bed83787d0424cfc4a4c'),
 ('private.finance_v2_assert_paid_intent(uuid,uuid,uuid)','9c48814805d128d93991ea3f72e9ddc0'),
 ('private.finance_v2_price(uuid,uuid,uuid,integer)','6c738cb62f6f4c096430011ecbb5d951'),
 ('private.finance_v2_prior_acquisition(uuid,uuid)','bad2555a977144e2efb2b0426f536edf'),
 ('private.publish_site_version_internal(uuid,bigint)','0dc44d28ce383a9509ed00210dce881c'),
 ('private.create_site_billing_trial_on_first_publication()','71df52c9f6ede4bc170ae5abea8404cc'),
 ('private.finance_v2_has_verified_capture(uuid,uuid,timestamptz)','c39f1c1484ffd03b5b687b30db91c741'),
 ('private.finance_v2_account_payment_review(uuid)','2a54975629fb8fe6d5b776cf7d0e37dc'),
 ('public.cancel_my_unclaimed_test_order(uuid,uuid)','36c18d2ec6f5ee8d504f0f3ca7d04a6e')
), checks as (
 select 'baseline: '||signature as check_name,coalesce(md5(pg_get_functiondef(to_regprocedure(signature)))=expected,false) passed from baseline
 union all select 'checkout closed',coalesce((select not enabled from private.finance_v2_checkout_release where singleton),false)
 union all select 'no reserved Finance V2 orders',not exists(select 1 from private.finance_v2_orders where status='reserved')
 union all select 'exact standalone diagnostic installed',coalesce(md5(pg_get_functiondef(to_regprocedure('public.finance_v2_owner_legacy_order_targets(integer)')))='84debcad9adec34774c1c49c464656a3',false)
 union all select 'diagnostic ACL and owner',exists(select 1 from pg_proc p where p.oid=to_regprocedure('public.finance_v2_owner_legacy_order_targets(integer)') and p.prosecdef and p.provolatile='s' and p.proconfig=array['search_path=""'] and pg_get_userbyid(p.proowner)='postgres' and not has_function_privilege('anon',p.oid,'EXECUTE') and has_function_privilege('authenticated',p.oid,'EXECUTE') and not has_function_privilege('service_role',p.oid,'EXECUTE'))
 union all select 'forward helpers not already installed',to_regprocedure('public.finance_v2_site_recovery_targets(uuid)') is null and to_regprocedure('private.finance_v2_verified_paid_republish(uuid,uuid,text,timestamptz)') is null
)
select check_name,passed from checks order by check_name;
