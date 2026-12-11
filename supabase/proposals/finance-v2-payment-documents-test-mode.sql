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
