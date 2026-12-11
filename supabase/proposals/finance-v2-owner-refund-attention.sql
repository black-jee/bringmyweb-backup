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
