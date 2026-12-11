BEGIN;
-- Read-only TEST MODE payment and refund evidence. Not a tax invoice or credit note.
-- Derive reference numbers from existing unique identities; never issue a second payment.
-- Do not freeze invented historical billing details or imply fulfillment from capture.
CREATE FUNCTION public.finance_v2_my_payment_documents(p_order uuid) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $f$
DECLARE v_actor uuid:=auth.uid(); o private.finance_v2_orders%rowtype; c private.finance_v2_captures%rowtype; b jsonb; r jsonb; refunded bigint; r_count bigint; bad bigint;
BEGIN
 IF v_actor IS NULL OR NOT coalesce(private.is_active_account(),false) THEN RAISE EXCEPTION 'payment_documents_unavailable' USING ERRCODE='42501';END IF;
 SELECT * INTO o FROM private.finance_v2_orders WHERE id=p_order AND account_id=v_actor AND payment_mode='test';
 IF NOT FOUND THEN RAISE EXCEPTION 'payment_document_not_owned' USING ERRCODE='42501';END IF;
 SELECT * INTO c FROM private.finance_v2_captures WHERE order_id=o.id;
 IF NOT FOUND THEN RETURN NULL;END IF;
 IF c.amount_minor<>o.amount_minor OR c.currency<>o.currency OR NOT isfinite(c.provider_created_at) OR NOT isfinite(c.recorded_at)
 OR NOT EXISTS(SELECT 1 FROM private.finance_v2_provider_orders p WHERE p.order_id=o.id AND p.provider_order_id=c.provider_order_id)
 THEN RAISE EXCEPTION 'payment_document_evidence_inconsistent' USING ERRCODE='55000';END IF;
 SELECT count(*),coalesce(sum(amount_minor),0),count(*) FILTER(WHERE provider_payment_id<>c.provider_payment_id OR currency<>c.currency OR NOT isfinite(recorded_at))
 INTO r_count,refunded,bad FROM private.finance_v2_refunds WHERE order_id=o.id;
 IF refunded>c.amount_minor OR bad>0 OR r_count>100 THEN RAISE EXCEPTION 'payment_document_refunds_need_review' USING ERRCODE='55000';END IF;
 SELECT jsonb_build_object('billing_name',billing_name,'country_code',country_code,'state_code',state_code,'verified_email',verified_email)
 INTO b FROM private.finance_v2_billing_snapshots WHERE order_id=o.id;
 SELECT coalesce(jsonb_agg(jsonb_build_object('reference','BMW-TEST-R-'||refund_id,'provider_refund_reference',refund_id,'amount_minor',amount_minor,'provider_created_at',provider_created_at,'recorded_at',recorded_at) ORDER BY recorded_at,refund_id),'[]'::jsonb)
 INTO r FROM private.finance_v2_refunds WHERE order_id=o.id;
 RETURN jsonb_build_object('version',1,'mode','test','document_type','payment_evidence','order_id',o.id,'project_id',o.project_id,'reference','BMW-TEST-P-'||o.id::text,
 'plan_label',o.plan_label,'duration_days',o.duration_days,'currency',c.currency,'regular_minor',o.regular_minor,'paid_minor',c.amount_minor,
 'provider_payment_reference',c.provider_payment_id,'provider_created_at',c.provider_created_at,'recorded_at',c.recorded_at,'billing',b,
 'refunds',r,'refunded_minor',refunded,'net_paid_minor',c.amount_minor-refunded);
END $f$;
REVOKE ALL ON FUNCTION public.finance_v2_my_payment_documents(uuid) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.finance_v2_my_payment_documents(uuid) TO authenticated;

DO $t$
DECLARE o private.finance_v2_orders%rowtype; u private.finance_v2_orders%rowtype; c private.finance_v2_captures%rowtype; a uuid; v jsonb; r jsonb; n integer:=0; rid text:='rfnd_doc_rehearsal_'||replace(gen_random_uuid()::text,'-',''); old_count bigint;
BEGIN
 SELECT count(*) INTO old_count FROM private.finance_v2_refunds;
 SELECT x.* INTO STRICT o FROM private.finance_v2_orders x JOIN private.finance_v2_captures y ON y.order_id=x.id JOIN auth.users au ON au.id=x.account_id WHERE (au.banned_until IS NULL OR au.banned_until<=now()) AND coalesce(au.raw_app_meta_data->>'account_suspended','false')<>'true' AND NOT EXISTS(SELECT 1 FROM private.account_deletion_jobs j WHERE j.user_id=au.id) AND NOT EXISTS(SELECT 1 FROM private.finance_v2_refunds z WHERE z.order_id=x.id) ORDER BY x.created_at LIMIT 1;
 SELECT * INTO STRICT c FROM private.finance_v2_captures WHERE order_id=o.id;
 PERFORM set_config('request.jwt.claim.sub',o.account_id::text,true);PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',o.account_id,'role','authenticated','aal','aal1')::text,true);
 v:=public.finance_v2_my_payment_documents(o.id);
 IF v->>'reference'<>'BMW-TEST-P-'||o.id::text OR (v->>'paid_minor')::int<>c.amount_minor OR v->>'mode'<>'test' OR v->>'document_type'<>'payment_evidence' THEN RAISE EXCEPTION 'capture_evidence_mismatch';END IF;n:=n+1;
 IF v->'billing' IS DISTINCT FROM 'null'::jsonb THEN RAISE EXCEPTION 'historical_billing_fabricated';END IF;n:=n+1;
 IF v IS DISTINCT FROM public.finance_v2_my_payment_documents(o.id) THEN RAISE EXCEPTION 'read_not_repeatable';END IF;n:=n+1;
 INSERT INTO private.finance_v2_refunds(refund_id,order_id,provider_payment_id,amount_minor,currency,provider_created_at,evidence_sha256,recorded_at) VALUES(rid,o.id,c.provider_payment_id,100,'INR',clock_timestamp(),repeat('a',64),clock_timestamp());
 r:=public.finance_v2_my_payment_documents(o.id);
 IF (r->>'refunded_minor')::int<>100 OR (r->>'net_paid_minor')::int<>c.amount_minor-100 OR r->'refunds'->0->>'reference'<>'BMW-TEST-R-'||rid OR r->>'reference'<>v->>'reference' OR r->>'paid_minor'<>v->>'paid_minor' THEN RAISE EXCEPTION 'refund_document_mismatch';END IF;n:=n+1;
 -- Invalid aggregate evidence must not produce a misleading document.
 BEGIN
  INSERT INTO private.finance_v2_refunds(refund_id,order_id,provider_payment_id,amount_minor,currency,provider_created_at,evidence_sha256,recorded_at) VALUES(rid||'_excess',o.id,c.provider_payment_id,c.amount_minor,'INR',clock_timestamp(),repeat('b',64),clock_timestamp());
  PERFORM public.finance_v2_my_payment_documents(o.id);RAISE EXCEPTION 'excess_refund_document_allowed';
 EXCEPTION WHEN object_not_in_prerequisite_state THEN IF SQLERRM<>'payment_document_refunds_need_review' THEN RAISE;END IF;END;n:=n+1;
 SELECT x.* INTO STRICT u FROM private.finance_v2_orders x JOIN auth.users au ON au.id=x.account_id WHERE NOT EXISTS(SELECT 1 FROM private.finance_v2_captures y WHERE y.order_id=x.id) AND (au.banned_until IS NULL OR au.banned_until<=now()) AND coalesce(au.raw_app_meta_data->>'account_suspended','false')<>'true' AND NOT EXISTS(SELECT 1 FROM private.account_deletion_jobs j WHERE j.user_id=au.id) LIMIT 1;
 PERFORM set_config('request.jwt.claim.sub',u.account_id::text,true);PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',u.account_id,'role','authenticated','aal','aal1')::text,true);
 IF public.finance_v2_my_payment_documents(u.id) IS NOT NULL THEN RAISE EXCEPTION 'unpaid_receipt_generated';END IF;n:=n+1;
 SELECT id INTO STRICT a FROM auth.users WHERE id<>o.account_id AND (banned_until IS NULL OR banned_until<=now()) AND coalesce(raw_app_meta_data->>'account_suspended','false')<>'true' AND NOT EXISTS(SELECT 1 FROM private.account_deletion_jobs j WHERE j.user_id=auth.users.id) LIMIT 1;
 PERFORM set_config('request.jwt.claim.sub',a::text,true);PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',a,'role','authenticated','aal','aal1')::text,true);
 BEGIN PERFORM public.finance_v2_my_payment_documents(o.id);RAISE EXCEPTION 'foreign_document_leaked';EXCEPTION WHEN insufficient_privilege THEN NULL;END;n:=n+1;
 UPDATE auth.users SET banned_until=now()+interval '1 day' WHERE id=a;
 BEGIN PERFORM public.finance_v2_my_payment_documents(o.id);RAISE EXCEPTION 'suspended_account_allowed';EXCEPTION WHEN insufficient_privilege THEN IF SQLERRM<>'payment_documents_unavailable' THEN RAISE;END IF;END;n:=n+1;
 IF has_function_privilege('anon','public.finance_v2_my_payment_documents(uuid)','execute') OR has_function_privilege('service_role','public.finance_v2_my_payment_documents(uuid)','execute') OR NOT has_function_privilege('authenticated','public.finance_v2_my_payment_documents(uuid)','execute') OR (SELECT count(*) FROM private.finance_v2_refunds)<>old_count+1 OR n<>8 THEN RAISE EXCEPTION 'acceptance_failed';END IF;
END $t$;
ROLLBACK;
SELECT '8_payment_document_checks_passed' result;