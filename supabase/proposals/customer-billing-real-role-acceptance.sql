BEGIN;
DO $setup$
DECLARE a uuid:=gen_random_uuid(); b uuid:=gen_random_uuid(); o private.finance_v2_orders%rowtype;
BEGIN
 SELECT x.* INTO STRICT o FROM private.finance_v2_orders x JOIN private.finance_v2_captures c ON c.order_id=x.id JOIN auth.users u ON u.id=x.account_id WHERE (u.banned_until IS NULL OR u.banned_until<=now()) AND coalesce(u.raw_app_meta_data->>'account_suspended','false')<>'true' AND NOT EXISTS(SELECT 1 FROM private.account_deletion_jobs j WHERE j.user_id=u.id) LIMIT 1;
 INSERT INTO auth.users(id,email,email_confirmed_at,raw_user_meta_data) VALUES(a,'acl-'||a::text||'@example.invalid',now(),'{}'),(b,'acl-'||b::text||'@example.invalid',now(),'{}');
 PERFORM set_config('test.billing_actor',a::text,true);PERFORM set_config('test.billing_outsider',b::text,true);PERFORM set_config('test.billing_capture_order',o.id::text,true);PERFORM set_config('test.billing_capture_actor',o.account_id::text,true);
END $setup$;
SET LOCAL ROLE authenticated;
DO $checks$
DECLARE a uuid:=current_setting('test.billing_actor')::uuid; b uuid:=current_setting('test.billing_outsider')::uuid; o uuid:=current_setting('test.billing_capture_order')::uuid; v jsonb; n int:=0;
BEGIN
 IF current_user<>'authenticated' THEN RAISE EXCEPTION 'wrong_test_role';END IF;
 PERFORM set_config('request.jwt.claim.sub',a::text,true);PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',a,'role','authenticated','aal','aal1')::text,true);
 v:=public.update_my_customer_display_name('Synthetic ACL name');IF v->>'display_name'<>'Synthetic ACL name' THEN RAISE EXCEPTION 'profile_rpc_failed';END IF;n:=n+1;
 v:=public.save_my_customer_billing_profile('Synthetic ACL billing','IN','23',0);IF v->>'revision'<>'1' THEN RAISE EXCEPTION 'billing_rpc_failed';END IF;n:=n+1;
 IF public.get_my_customer_identity()->'billing'->>'billing_name'<>'Synthetic ACL billing' THEN RAISE EXCEPTION 'billing_read_failed';END IF;n:=n+1;
 BEGIN EXECUTE 'SELECT count(*) FROM private.customer_billing_profiles';RAISE EXCEPTION 'direct_billing_read_allowed';EXCEPTION WHEN insufficient_privilege THEN NULL;END;n:=n+1;
 BEGIN EXECUTE 'SELECT count(*) FROM private.finance_v2_billing_snapshots';RAISE EXCEPTION 'direct_snapshot_read_allowed';EXCEPTION WHEN insufficient_privilege THEN NULL;END;n:=n+1;
 BEGIN PERFORM public.finance_v2_my_payment_documents(o);RAISE EXCEPTION 'foreign_receipt_allowed';EXCEPTION WHEN insufficient_privilege THEN NULL;END;n:=n+1;
 BEGIN PERFORM public.owner_customer_discovery_summary();RAISE EXCEPTION 'customer_owner_report_allowed';EXCEPTION WHEN insufficient_privilege THEN NULL;END;n:=n+1;
 BEGIN PERFORM public.finance_v2_owner_billing_retention_summary();RAISE EXCEPTION 'customer_retention_report_allowed';EXCEPTION WHEN insufficient_privilege THEN NULL;END;n:=n+1;
 PERFORM set_config('request.jwt.claim.sub',b::text,true);PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',b,'role','authenticated','aal','aal1')::text,true);
 IF public.get_my_customer_identity()->'billing' IS DISTINCT FROM 'null'::jsonb THEN RAISE EXCEPTION 'cross_account_profile_allowed';END IF;n:=n+1;
 PERFORM set_config('request.jwt.claim.sub',current_setting('test.billing_capture_actor'),true);PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',current_setting('test.billing_capture_actor'),'role','authenticated','aal','aal1')::text,true);
 v:=public.finance_v2_my_payment_documents(o);IF v->>'mode'<>'test' OR v->>'order_id'<>o::text THEN RAISE EXCEPTION 'owned_receipt_failed';END IF;n:=n+1;
 IF n<>10 THEN RAISE EXCEPTION 'authenticated_checks_incomplete';END IF;
END $checks$;
RESET ROLE;
SET LOCAL ROLE anon;
DO $anon$
BEGIN
 IF current_user<>'anon' THEN RAISE EXCEPTION 'wrong_test_role';END IF;
 PERFORM set_config('request.jwt.claim.sub','',true);PERFORM set_config('request.jwt.claims','{"role":"anon"}',true);
 BEGIN PERFORM public.get_my_customer_identity();RAISE EXCEPTION 'anon_identity_allowed';EXCEPTION WHEN insufficient_privilege THEN NULL;END;
 BEGIN PERFORM public.finance_v2_my_payment_documents(current_setting('test.billing_capture_order')::uuid);RAISE EXCEPTION 'anon_receipt_allowed';EXCEPTION WHEN insufficient_privilege THEN NULL;END;
 BEGIN PERFORM public.owner_customer_discovery_summary();RAISE EXCEPTION 'anon_owner_report_allowed';EXCEPTION WHEN insufficient_privilege THEN NULL;END;
END $anon$;
RESET ROLE;
ROLLBACK;
SELECT '13_real_database_role_checks_passed' result;