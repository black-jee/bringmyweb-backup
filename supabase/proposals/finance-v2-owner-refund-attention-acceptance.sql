BEGIN;
-- Minimal owner dashboard notification counts; no financial mutations or customer PII.
CREATE FUNCTION public.finance_v2_owner_refund_attention() RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $f$
DECLARE a uuid; pending bigint; processing bigint; inconsistent bigint;
BEGIN
 a:=private.finance_v2_require_owner();
 IF NOT coalesce(private.is_active_account(),false) THEN RAISE EXCEPTION 'refund_attention_owner_unavailable' USING ERRCODE='42501';END IF;
 PERFORM private.finance_v2_require_refund_intake();
 SELECT count(*) FILTER(WHERE r.status='requested' AND c.order_id IS NOT NULL),
        count(*) FILTER(WHERE r.status='approved' AND c.order_id IS NOT NULL),
        count(*) FILTER(WHERE c.order_id IS NULL)
 INTO pending,processing,inconsistent
 FROM private.finance_v2_refund_requests r
 LEFT JOIN private.finance_v2_orders o ON o.id=r.order_id AND o.account_id=r.account_id AND o.payment_mode='test'
 LEFT JOIN private.finance_v2_captures c ON c.order_id=o.id AND c.amount_minor=r.captured_minor AND c.currency='INR'
 WHERE r.status IN ('requested','approved');
 RETURN jsonb_build_object('version',1,'mode','test','awaiting_review',pending,'awaiting_completion',processing,'evidence_mismatch',inconsistent);
END $f$;
REVOKE ALL ON FUNCTION public.finance_v2_owner_refund_attention() FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.finance_v2_owner_refund_attention() TO authenticated;

DO $setup$
DECLARE o private.finance_v2_orders%rowtype; c private.finance_v2_captures%rowtype; owner_id uuid; baseline bigint; t timestamptz:=clock_timestamp();
BEGIN
 SELECT id INTO STRICT owner_id FROM public.profiles WHERE platform_role='owner';
 SELECT x.* INTO STRICT o FROM private.finance_v2_orders x JOIN private.finance_v2_captures z ON z.order_id=x.id WHERE NOT EXISTS(SELECT 1 FROM private.finance_v2_refund_requests r WHERE r.order_id=x.id) LIMIT 1;
 SELECT * INTO STRICT c FROM private.finance_v2_captures WHERE order_id=o.id;
 SELECT count(*) INTO baseline FROM private.finance_v2_refund_requests r JOIN private.finance_v2_orders x ON x.id=r.order_id AND x.account_id=r.account_id AND x.payment_mode='test' JOIN private.finance_v2_captures z ON z.order_id=x.id AND z.amount_minor=r.captured_minor AND z.currency='INR' WHERE r.status='requested';
 PERFORM set_config('test.refund_attention_owner',owner_id::text,true);PERFORM set_config('test.refund_attention_customer',o.account_id::text,true);PERFORM set_config('test.refund_attention_expected',(baseline+1)::text,true);
 INSERT INTO private.finance_v2_refund_requests(order_id,account_id,request_key,reason,details,policy_version,capture_recorded_at,standard_deadline,requested_at,within_window,captured_minor,remaining_at_request_minor,status,mobile_number)
 VALUES(o.id,o.account_id,gen_random_uuid(),'technical_failure','Synthetic attention count test','legacy-manual-review',c.recorded_at,c.recorded_at+interval '72 hours',t,t<=c.recorded_at+interval '72 hours',c.amount_minor,c.amount_minor,'requested','0000000000');
END $setup$;
SET LOCAL ROLE authenticated;
DO $test$
DECLARE o uuid:=current_setting('test.refund_attention_owner')::uuid; a uuid:=current_setting('test.refund_attention_customer')::uuid; v jsonb;
BEGIN
 PERFORM set_config('request.jwt.claim.sub',a::text,true);PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',a,'role','authenticated','aal','aal1')::text,true);
 BEGIN PERFORM public.finance_v2_owner_refund_attention();RAISE EXCEPTION 'customer_access_allowed';EXCEPTION WHEN insufficient_privilege THEN NULL;END;
 PERFORM set_config('request.jwt.claim.sub',o::text,true);PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',o,'role','authenticated','aal','aal1')::text,true);
 BEGIN PERFORM public.finance_v2_owner_refund_attention();RAISE EXCEPTION 'owner_without_mfa_allowed';EXCEPTION WHEN insufficient_privilege THEN NULL;END;
 PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',o,'role','authenticated','aal','aal2')::text,true);
 v:=public.finance_v2_owner_refund_attention();
 IF v->>'mode'<>'test' OR v->>'version'<>'1' OR v->>'awaiting_review'<>current_setting('test.refund_attention_expected') OR (SELECT count(*) FROM jsonb_object_keys(v))<>5 THEN RAISE EXCEPTION 'attention_count_invalid';END IF;
END $test$;
RESET ROLE;
SET LOCAL ROLE anon;
DO $anon$
BEGIN
 BEGIN PERFORM public.finance_v2_owner_refund_attention();RAISE EXCEPTION 'anon_access_allowed';EXCEPTION WHEN insufficient_privilege THEN NULL;END;
END $anon$;
RESET ROLE;
ROLLBACK;
SELECT '4_refund_attention_checks_passed' result;