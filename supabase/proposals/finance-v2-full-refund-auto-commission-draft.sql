-- Testing001 closed release candidate. Full refund means zero commission,
-- not proof that the tax or gateway cost was returned. Record unknown costs as NULL.
BEGIN;
DO $guard$
BEGIN
 IF private.finance_v2_refund_release_ready() THEN RAISE EXCEPTION 'refund_release_must_remain_closed'; END IF;
 IF md5(pg_get_functiondef('private.finance_v2_reconcile_refund_commission(uuid,integer,integer,bigint,integer,integer,text,text)'::regprocedure)) <> '73a6d0353584e229c41318d8d11973d6' OR
 md5(pg_get_functiondef('private.finance_v2_finalize_refund(uuid,timestamptz,integer,integer,text,text)'::regprocedure)) <> 'f8847d5f88c118b6297a1b0f3ae8deb2'
 THEN RAISE EXCEPTION 'refund_commission_baseline_changed'; END IF;
END $guard$;
ALTER TABLE private.finance_v2_refund_commission_adjustments
 ALTER COLUMN retained_tax_minor DROP NOT NULL,
 ALTER COLUMN retained_gateway_minor DROP NOT NULL,
 ADD CONSTRAINT finance_v2_refund_cost_basis CHECK (
  (retained_tax_minor IS NOT NULL AND retained_gateway_minor IS NOT NULL)
  OR (retained_tax_minor IS NULL AND retained_gateway_minor IS NULL AND refunded_minor=captured_minor AND corrected_commission_minor=0 AND evidence_reference='verified-full-refund-costs-not-assessed')
 );
DO $patch$
DECLARE original text; revised text;
BEGIN
 original:=pg_get_functiondef('private.finance_v2_reconcile_refund_commission(uuid,integer,integer,bigint,integer,integer,text,text)'::regprocedure);
 revised:=replace(original,'p_retained_tax is null or p_retained_tax<0 or p_retained_gateway is null or p_retained_gateway<0','(p_retained_tax is null) is distinct from (p_retained_gateway is null) or p_retained_tax<0 or p_retained_gateway<0');
 revised:=replace(revised,' if p_retained_tax::bigint+p_retained_gateway>o.amount_minor',' if p_retained_tax is null and (total<>o.amount_minor or ref<>''verified-full-refund-costs-not-assessed'') then raise exception ''refund_partial_cost_evidence_required'';end if;'||chr(10)||' if p_retained_tax::bigint+p_retained_gateway>o.amount_minor');
 revised:=replace(revised,'corrected:=least(c.commission_minor,greatest(0::bigint,o.amount_minor::bigint-total-p_retained_tax-p_retained_gateway)*a.rate_bps/10000);','corrected:=case when total=o.amount_minor then 0 else least(c.commission_minor,greatest(0::bigint,o.amount_minor::bigint-total-p_retained_tax-p_retained_gateway)*a.rate_bps/10000) end;');
 IF revised=original OR strpos(revised,'refund_partial_cost_evidence_required')=0 OR strpos(revised,'corrected:=case when total=o.amount_minor then 0')=0 OR strpos(revised,'(p_retained_tax is null) is distinct from (p_retained_gateway is null)')=0 THEN RAISE EXCEPTION 'refund_commission_patch_incomplete'; END IF;
 EXECUTE revised;
END $patch$;
-- No retained-period or cost data from the browser. The original finalizer
-- independently validates the exact refund inventory and records adjustments atomically.
CREATE FUNCTION public.finance_v2_owner_finalize_full_refund(p_request uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $f$
DECLARE actor uuid; ctx jsonb; done private.finance_v2_refund_completions%rowtype;
BEGIN
 PERFORM private.finance_v2_require_refund_release();
 actor:=private.finance_v2_require_owner();
 -- Repeated completion lookup: only an existing full completion is accepted.
 SELECT x.* INTO done FROM private.finance_v2_refund_completions x
 JOIN private.finance_v2_refund_execution_intents i ON i.request_id=x.request_id AND i.order_id=x.order_id
 JOIN private.finance_v2_refund_requests r ON r.id=x.request_id AND r.order_id=x.order_id AND r.status='processed'
 WHERE x.request_id=p_request AND x.cumulative_minor=i.captured_minor;
 IF FOUND THEN RETURN jsonb_build_object('request_id',p_request,'status','processed','refunded_minor',done.refunded_minor,'duplicate',true);END IF;
 ctx:=public.finance_v2_owner_refund_finalization_context(p_request);
 IF ctx->>'request_id' IS DISTINCT FROM p_request::text OR ctx->>'full_refund' IS DISTINCT FROM 'true' THEN
  RAISE EXCEPTION 'refund_full_evidence_required';
 END IF;
 RETURN private.finance_v2_finalize_refund(p_request,NULL,NULL,NULL,'verified-full-refund-costs-not-assessed','Verified full refund; commission zero and exact paid interval removed. Retained costs not assessed.');
END $f$;
REVOKE ALL ON FUNCTION public.finance_v2_owner_finalize_full_refund(uuid) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.finance_v2_owner_finalize_full_refund(uuid) TO authenticated;
DO $verify$
BEGIN
 IF private.finance_v2_refund_release_ready() OR has_function_privilege('anon','public.finance_v2_owner_finalize_full_refund(uuid)','execute') OR has_function_privilege('service_role','public.finance_v2_owner_finalize_full_refund(uuid)','execute') OR NOT has_function_privilege('authenticated','public.finance_v2_owner_finalize_full_refund(uuid)','execute') OR has_table_privilege('authenticated','private.finance_v2_refund_commission_adjustments','insert') THEN RAISE EXCEPTION 'refund_full_finalize_acl_invalid'; END IF;
END $verify$;
COMMIT;
