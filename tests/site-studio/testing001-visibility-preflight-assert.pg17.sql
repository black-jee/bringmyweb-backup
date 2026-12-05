\set ON_ERROR_STOP on
do $test$ begin
 if current_database()<>'test_visibility_guard_fixture' or current_setting('server_version_num')::int/10000<>17 then raise exception 'not disposable PG17';end if;
 if not private.site_project_has_preview_entitlement('22222222-2222-4222-8222-222222222222') or not public.site_project_has_public_entitlement('22222222-2222-4222-8222-222222222222') then raise exception 'existing visibility lost';end if;
 if md5(pg_get_functiondef('private.site_project_has_preview_entitlement(uuid)'::regprocedure))<>'7b573c9028c35912bd23f075adb1c7d7'
 or md5(pg_get_functiondef('public.site_project_has_public_entitlement(uuid)'::regprocedure))<>'05a9b2e48e9ebfa4f55f82456af14b7e'
 or md5(pg_get_functiondef('public.create_site_test_payment_order(uuid,text,uuid)'::regprocedure))<>'0e80cd8c0fd81364b20e97a5c32db52c' then raise exception 'partial package applied';end if;
 if to_regprocedure('private.test_billing_has_verified_capture(uuid,uuid,timestamptz)') is not null or to_regprocedure('public.claim_site_test_payment_upgrade_provider_request(uuid)') is not null then raise exception 'early module survived rollback';end if;
 if not exists(select 1 from public.site_billing_accounts where project_id='22222222-2222-4222-8222-222222222222' and billing_status='active' and razorpay_payment_id='pay_missing_fixture') then raise exception 'existing evidence altered';end if;
end;$test$;
select 'PASS: unmatched existing payment aborts entire atomic installation; old readers and billing remain intact' as result;
