-- Testing001 proposal: no scope row, no activation, no provider call.
BEGIN;
DO $g$ BEGIN IF private.finance_v2_refund_release_ready() OR NOT EXISTS(SELECT 1 FROM private.finance_v2_refund_release WHERE singleton AND target='Testing001') THEN RAISE EXCEPTION 'acceptance_target_invalid';END IF;END $g$;
CREATE TABLE private.finance_v2_single_refund_acceptance (
 singleton boolean PRIMARY KEY DEFAULT true CHECK(singleton),
 request_id uuid UNIQUE NOT NULL REFERENCES private.finance_v2_refund_requests(id),
 order_id uuid UNIQUE NOT NULL REFERENCES private.finance_v2_orders(id),
 account_id uuid NOT NULL, project_id uuid NOT NULL, owner_id uuid NOT NULL,
 amount_minor integer NOT NULL CHECK(amount_minor=24900),
 opened_at timestamptz NOT NULL,
 expires_at timestamptz NOT NULL CHECK(expires_at>opened_at AND expires_at<=opened_at+interval '24 hours'),
 closed_at timestamptz CHECK(closed_at IS NULL OR closed_at>=opened_at)
);
ALTER TABLE private.finance_v2_single_refund_acceptance ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON private.finance_v2_single_refund_acceptance FROM PUBLIC,anon,authenticated,service_role;
CREATE FUNCTION private.finance_v2_require_single_refund_acceptance(p_request uuid,p_phase text) RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $f$
DECLARE v_actor uuid:=private.finance_v2_require_owner(); s private.finance_v2_single_refund_acceptance%rowtype; r private.finance_v2_refund_requests%rowtype; o private.finance_v2_orders%rowtype; c private.finance_v2_captures%rowtype;
BEGIN
 IF p_phase IS NULL OR p_phase NOT IN ('decision','prepare','claim','recover','finalize') OR NOT coalesce(private.is_active_account_for_write(),false) THEN RAISE EXCEPTION 'single_refund_scope_denied' USING ERRCODE='42501';END IF;
 SELECT * INTO s FROM private.finance_v2_single_refund_acceptance WHERE singleton AND request_id=p_request AND owner_id=v_actor;
 IF NOT FOUND THEN RAISE EXCEPTION 'single_refund_scope_denied' USING ERRCODE='42501';END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(s.account_id::text,0));
 PERFORM pg_advisory_xact_lock(hashtextextended(s.project_id::text,0));
 SELECT * INTO s FROM private.finance_v2_single_refund_acceptance WHERE singleton AND request_id=p_request AND owner_id=v_actor FOR SHARE;
 IF NOT FOUND OR NOT EXISTS(SELECT 1 FROM private.finance_v2_refund_release WHERE singleton AND target='Testing001' AND NOT enabled FOR SHARE) THEN RAISE EXCEPTION 'single_refund_scope_denied' USING ERRCODE='42501';END IF;
 SELECT * INTO STRICT r FROM private.finance_v2_refund_requests WHERE id=s.request_id AND order_id=s.order_id AND account_id=s.account_id FOR UPDATE;
 SELECT * INTO STRICT o FROM private.finance_v2_orders WHERE id=s.order_id AND account_id=s.account_id AND project_id=s.project_id AND payment_mode='test' AND currency='INR' AND status='fulfilled' AND package_id='tpl_biostudio_v1';
 SELECT * INTO STRICT c FROM private.finance_v2_captures WHERE order_id=o.id FOR UPDATE;
 IF c.amount_minor IS DISTINCT FROM s.amount_minor OR o.amount_minor IS DISTINCT FROM s.amount_minor OR r.captured_minor IS DISTINCT FROM s.amount_minor OR c.currency IS DISTINCT FROM 'INR' OR EXISTS(SELECT 1 FROM private.finance_v2_first_acquisitions WHERE order_id=o.id AND eligibility='referred') THEN RAISE EXCEPTION 'single_refund_identity_changed';END IF;
 IF p_phase IN ('decision','prepare','claim') THEN
  IF s.closed_at IS NOT NULL OR clock_timestamp()<s.opened_at OR clock_timestamp()>=s.expires_at OR EXISTS(SELECT 1 FROM private.finance_v2_refunds WHERE order_id=o.id) THEN RAISE EXCEPTION 'single_refund_scope_closed' USING ERRCODE='55000';END IF;
  IF p_phase<>'decision' AND NOT EXISTS(SELECT 1 FROM private.finance_v2_refund_decisions d WHERE d.request_id=r.id AND d.actor=v_actor AND d.decision='approved' AND d.approved_minor=s.amount_minor) THEN RAISE EXCEPTION 'single_refund_approval_required';END IF;
 ELSE
  IF NOT EXISTS(SELECT 1 FROM private.finance_v2_refund_submission_permits p JOIN private.finance_v2_refund_execution_intents i ON i.request_id=p.request_id WHERE p.request_id=r.id AND p.actor=v_actor AND i.order_id=o.id AND i.amount_minor=s.amount_minor AND i.captured_minor=s.amount_minor AND i.baseline_refunded_minor=0 AND i.provider_order=c.provider_order_id AND i.provider_payment=c.provider_payment_id) THEN RAISE EXCEPTION 'single_refund_permit_required';END IF;
 END IF;
 RETURN s.amount_minor;
END $f$;
REVOKE ALL ON FUNCTION private.finance_v2_require_single_refund_acceptance(uuid,text) FROM PUBLIC,anon,authenticated,service_role;
CREATE FUNCTION public.finance_v2_single_refund_decide(p_request uuid,p_decision text,p_amount integer,p_reason text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $f$
DECLARE cap integer:=private.finance_v2_require_single_refund_acceptance(p_request,'decision');
BEGIN IF NOT ((p_decision='approved' AND p_amount=cap) OR (p_decision='rejected' AND p_amount=0)) OR p_decision IS NULL OR p_amount IS NULL THEN RAISE EXCEPTION 'single_refund_exact_full_amount_required';END IF;RETURN private.finance_v2_decide_refund(p_request,p_decision,p_amount,p_reason); END $f$;
REVOKE ALL ON FUNCTION public.finance_v2_single_refund_decide(uuid,text,integer,text) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.finance_v2_single_refund_decide(uuid,text,integer,text) TO authenticated;
CREATE FUNCTION public.finance_v2_single_refund_prepare(p_request uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $f$
DECLARE cap integer:=private.finance_v2_require_single_refund_acceptance(p_request,'prepare');
BEGIN RETURN private.finance_v2_prepare_refund_execution(p_request); END $f$;
REVOKE ALL ON FUNCTION public.finance_v2_single_refund_prepare(uuid) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.finance_v2_single_refund_prepare(uuid) TO authenticated;
CREATE FUNCTION public.finance_v2_single_refund_claim(p_request uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $f$
DECLARE cap integer:=private.finance_v2_require_single_refund_acceptance(p_request,'claim');
BEGIN RETURN private.finance_v2_claim_refund_submission(p_request); END $f$;
REVOKE ALL ON FUNCTION public.finance_v2_single_refund_claim(uuid) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.finance_v2_single_refund_claim(uuid) TO authenticated;
CREATE FUNCTION public.finance_v2_single_refund_recovery_target(p_request uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $f$
DECLARE cap integer:=private.finance_v2_require_single_refund_acceptance(p_request,'recover');
BEGIN RETURN public.finance_v2_refund_recovery_target(p_request); END $f$;
REVOKE ALL ON FUNCTION public.finance_v2_single_refund_recovery_target(uuid) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.finance_v2_single_refund_recovery_target(uuid) TO authenticated;
CREATE FUNCTION public.finance_v2_single_refund_finalize(p_request uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $f$
DECLARE cap integer:=private.finance_v2_require_single_refund_acceptance(p_request,'finalize');ctx jsonb;done private.finance_v2_refund_completions%rowtype;
BEGIN SELECT x.* INTO done FROM private.finance_v2_refund_completions x JOIN private.finance_v2_refund_requests r ON r.id=x.request_id AND r.order_id=x.order_id AND r.status='processed' WHERE x.request_id=p_request AND x.cumulative_minor=cap;
IF FOUND THEN RETURN jsonb_build_object('request_id',p_request,'status','processed','refunded_minor',done.refunded_minor,'duplicate',true);END IF;
ctx:=public.finance_v2_owner_refund_finalization_context(p_request);
IF ctx->>'request_id' IS DISTINCT FROM p_request::text OR ctx->>'full_refund' IS DISTINCT FROM 'true' OR ctx->>'referred' IS DISTINCT FROM 'false' THEN RAISE EXCEPTION 'single_refund_full_evidence_required';END IF;
RETURN private.finance_v2_finalize_refund(p_request,NULL,NULL,NULL,'verified-full-refund-costs-not-assessed','Verified isolated full Test Mode refund; exact paid interval removed.'); END $f$;
REVOKE ALL ON FUNCTION public.finance_v2_single_refund_finalize(uuid) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.finance_v2_single_refund_finalize(uuid) TO authenticated;
DO $t$
DECLARE o private.finance_v2_orders%rowtype; own uuid; r uuid; v jsonb; n int:=0; ts timestamptz:=clock_timestamp();
BEGIN
 SELECT x.* INTO STRICT o FROM private.finance_v2_orders x JOIN private.finance_v2_captures c ON c.order_id=x.id WHERE x.payment_mode='test' AND x.amount_minor=24900 AND x.package_id='tpl_biostudio_v1' AND x.status='fulfilled' ORDER BY x.created_at DESC LIMIT 1;
 SELECT p.id INTO STRICT own FROM public.profiles p JOIN auth.users u ON u.id=p.id WHERE p.platform_role='owner' AND (u.banned_until IS NULL OR u.banned_until<=now()) LIMIT 1;
 PERFORM set_config('request.jwt.claim.sub',o.account_id::text,true);PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',o.account_id,'role','authenticated','aal','aal1')::text,true);
 v:=public.finance_v2_submit_support_refund_request(o.id,gen_random_uuid(),'technical_failure','Synthetic isolated acceptance check','+910000000000');r:=(v->>'request_id')::uuid;
 PERFORM set_config('request.jwt.claim.sub',own::text,true);PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',own,'role','authenticated','aal','aal2')::text,true);
 BEGIN PERFORM public.finance_v2_single_refund_decide(r,'approved',24900,'Synthetic approval');RAISE EXCEPTION 'scope_absence_bypassed';EXCEPTION WHEN insufficient_privilege THEN IF SQLERRM<>'single_refund_scope_denied' THEN RAISE;END IF;END;n:=n+1;
 INSERT INTO private.finance_v2_single_refund_acceptance(request_id,order_id,account_id,project_id,owner_id,amount_minor,opened_at,expires_at) VALUES(r,o.id,o.account_id,o.project_id,own,24900,ts,ts+interval '1 hour');
 PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',own,'role','authenticated','aal','aal1')::text,true);
 BEGIN PERFORM public.finance_v2_single_refund_decide(r,'approved',24900,'Synthetic approval');RAISE EXCEPTION 'aal1_bypassed';EXCEPTION WHEN insufficient_privilege THEN IF SQLERRM<>'finance_v2_owner_mfa_required' THEN RAISE;END IF;END;n:=n+1;
 PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',own,'role','authenticated','aal','aal2')::text,true);
 BEGIN PERFORM public.finance_v2_single_refund_decide(gen_random_uuid(),'approved',24900,'Synthetic approval');RAISE EXCEPTION 'wrong_request_bypassed';EXCEPTION WHEN insufficient_privilege THEN IF SQLERRM<>'single_refund_scope_denied' THEN RAISE;END IF;END;n:=n+1;
 BEGIN PERFORM public.finance_v2_single_refund_decide(r,'approved',10000,'Synthetic approval');RAISE EXCEPTION 'partial_bypassed';EXCEPTION WHEN OTHERS THEN IF SQLERRM<>'single_refund_exact_full_amount_required' THEN RAISE;END IF;END;n:=n+1;
 BEGIN PERFORM public.finance_v2_single_refund_prepare(r);RAISE EXCEPTION 'unapproved_prepare';EXCEPTION WHEN OTHERS THEN IF SQLERRM<>'single_refund_approval_required' THEN RAISE;END IF;END;n:=n+1;
 v:=public.finance_v2_single_refund_decide(r,'approved',24900,'Synthetic approval');IF v->>'money_moved'<>'false' OR v->>'status'<>'approved' THEN RAISE EXCEPTION 'decision_invalid';END IF;n:=n+1;
 v:=public.finance_v2_single_refund_prepare(r);IF (v->>'amount_minor')::integer<>24900 OR v->>'order_id'<>o.id::text THEN RAISE EXCEPTION 'intent_invalid';END IF;n:=n+1;
 BEGIN PERFORM public.finance_v2_single_refund_recovery_target(r);RAISE EXCEPTION 'recover_without_permit';EXCEPTION WHEN OTHERS THEN IF SQLERRM<>'single_refund_permit_required' THEN RAISE;END IF;END;n:=n+1;
 v:=public.finance_v2_single_refund_claim(r);IF v->>'claimed'<>'true' THEN RAISE EXCEPTION 'first_claim_failed';END IF;n:=n+1;
 v:=public.finance_v2_single_refund_claim(r);IF v->>'claimed'<>'false' THEN RAISE EXCEPTION 'duplicate_claim';END IF;n:=n+1;
 UPDATE private.finance_v2_single_refund_acceptance SET opened_at=ts-interval '2 hours',expires_at=ts-interval '1 hour';
 BEGIN PERFORM public.finance_v2_single_refund_claim(r);RAISE EXCEPTION 'expired_claim';EXCEPTION WHEN object_not_in_prerequisite_state THEN IF SQLERRM<>'single_refund_scope_closed' THEN RAISE;END IF;END;n:=n+1;
 v:=public.finance_v2_single_refund_recovery_target(r);IF v->>'request_id'<>r::text THEN RAISE EXCEPTION 'recovery_after_expiry_failed';END IF;n:=n+1;
 BEGIN PERFORM public.finance_v2_single_refund_finalize(r);RAISE EXCEPTION 'finalized_without_evidence';EXCEPTION WHEN no_data_found THEN NULL;END;n:=n+1;
 IF private.finance_v2_refund_release_ready() OR has_function_privilege('anon','public.finance_v2_single_refund_claim(uuid)','execute') OR has_table_privilege('authenticated','private.finance_v2_single_refund_acceptance','UPDATE') OR n<>13 THEN RAISE EXCEPTION 'scope_acl_failed';END IF;n:=n+1;
END $t$;
ROLLBACK;
SELECT 'fourteen_scoped_checks_passed' result,private.finance_v2_refund_release_ready() execution_ready,(SELECT count(*) FROM private.finance_v2_refund_requests) requests,(SELECT count(*) FROM private.finance_v2_refunds) refunds;