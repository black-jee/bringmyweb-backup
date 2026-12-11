-- Install after single-refund foundation; no row is created or scope activated.
CREATE FUNCTION public.finance_v2_single_refund_status() RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $f$
DECLARE v_actor uuid:=private.finance_v2_require_owner(); s private.finance_v2_single_refund_acceptance%rowtype; v_permit boolean; v_open boolean;
BEGIN
 IF NOT coalesce(private.is_active_account_for_write(),false) THEN RAISE EXCEPTION 'single_refund_scope_denied' USING ERRCODE='42501';END IF;
 SELECT * INTO s FROM private.finance_v2_single_refund_acceptance WHERE singleton AND owner_id=v_actor;
 IF NOT FOUND OR NOT EXISTS(SELECT 1 FROM private.finance_v2_refund_release WHERE singleton AND target='Testing001' AND NOT enabled) THEN RETURN NULL;END IF;
 SELECT EXISTS(SELECT 1 FROM private.finance_v2_refund_submission_permits p WHERE p.request_id=s.request_id AND p.actor=v_actor) INTO v_permit;
 v_open:=s.closed_at IS NULL AND clock_timestamp()>=s.opened_at AND clock_timestamp()<s.expires_at AND NOT EXISTS(SELECT 1 FROM private.finance_v2_refunds WHERE order_id=s.order_id);
 IF NOT v_open AND NOT v_permit THEN RETURN NULL;END IF;
 RETURN jsonb_build_object('request_id',s.request_id,'amount_minor',s.amount_minor,'may_decide',v_open AND NOT v_permit,'may_submit',v_open AND NOT v_permit,'may_recover',v_permit);
END $f$;
REVOKE ALL ON FUNCTION public.finance_v2_single_refund_status() FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.finance_v2_single_refund_status() TO authenticated;
